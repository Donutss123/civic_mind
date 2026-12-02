
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  uploadProfilePhoto,
  deleteProfilePhoto
} from "../services/profilePhoto.service";
import {
  getUserProfileById
} from "../services/userProfile.service";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
  phone_number: z.string().trim().min(8).max(25),
  address: z.string().trim().min(5).max(500),
  place_of_birth: z.string().trim().min(2).max(100),
  date_of_birth: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir tidak valid")
    .refine(value => {
      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    }, "Tanggal lahir tidak valid")
    .refine(value => {
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta"
      }).format(new Date());

      return value <= today;
    }, "Tanggal lahir tidak boleh di masa depan"),
  password: z.string()
    .min(8, "Password minimal 8 karakter")
    .max(72, "Password maksimal 72 karakter")
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi")
});

// =====================================================
// REGISTER WARGA
// Profil disimpan di tabel warga_profiles.
// =====================================================

export async function register(req: Request, res: Response) {
  let createdUserId: number | null = null;
  let uploadedAvatarPath: string | null = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Foto profil wajib diunggah"
      });
    }

    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data registrasi tidak valid",
        errors: parsed.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const {
      name,
      email,
      phone_number,
      address,
      place_of_birth,
      date_of_birth,
      password
    } = parsed.data;

    const existing = await pool.query(
      "SELECT id FROM public.users WHERE email = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email sudah terdaftar"
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // 1. Buat identitas login di tabel users.
    const userResult = await pool.query(
      `INSERT INTO public.users
        (name, email, password_hash, role, auth_provider)
       VALUES ($1, $2, $3, 'warga', 'password')
       RETURNING id`,
      [name, email, passwordHash]
    );

    createdUserId = Number(userResult.rows[0].id);

    // 2. Simpan data pribadi di tabel khusus warga.
    await pool.query(
      `INSERT INTO public.warga_profiles
        (
          user_id,
          phone_number,
          address,
          place_of_birth,
          date_of_birth
        )
       VALUES ($1, $2, $3, $4, $5)`,
      [
        createdUserId,
        phone_number,
        address,
        place_of_birth,
        date_of_birth
      ]
    );

    // 3. Upload foto profil ke Supabase Storage.
    uploadedAvatarPath = await uploadProfilePhoto(
      String(createdUserId),
      req.file
    );

    // 4. Simpan path foto pada tabel profil warga.
    await pool.query(
      `UPDATE public.warga_profiles
       SET avatar_url = $1,
           updated_at = NOW()
       WHERE user_id = $2`,
      [uploadedAvatarPath, createdUserId]
    );

    const user = await getUserProfileById(createdUserId);

    if (!user) {
      throw new Error("Gagal mengambil profil setelah registrasi");
    }

    // Semua proses berhasil, file tidak perlu dibersihkan.
    uploadedAvatarPath = null;

    return res.status(201).json({
      success: true,
      message: "Akun berhasil didaftarkan",
      data: user
    });
  } catch (error: any) {
    if (uploadedAvatarPath) {
      await deleteProfilePhoto(uploadedAvatarPath);
    }

    // Hapus akun baru jika proses registrasi gagal.
    // Tabel profil ikut terhapus melalui ON DELETE CASCADE.
    if (createdUserId !== null) {
      try {
        await pool.query(
          "DELETE FROM public.users WHERE id = $1",
          [createdUserId]
        );
      } catch (cleanupError) {
        console.error("REGISTER CLEANUP ERROR:", cleanupError);
      }
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email sudah terdaftar"
      });
    }

    console.error("REGISTER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Registrasi gagal. Silakan coba kembali."
    });
  }
}

// =====================================================
// LOGIN
// =====================================================

export async function login(req: Request, res: Response) {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data login tidak valid"
      });
    }

    const { email, password } = parsed.data;

    const result = await pool.query(
      `SELECT id, name, email, password_hash, role
       FROM public.users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah"
      });
    }

    const user = result.rows[0];

    if (!user.password_hash) {
      return res.status(401).json({
        success: false,
        message: "Akun ini menggunakan metode login lain"
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah"
      });
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      console.error("JWT_SECRET belum dikonfigurasi");

      return res.status(500).json({
        success: false,
        message: "Konfigurasi server bermasalah"
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role
      },
      jwtSecret,
      { expiresIn: "1d" }
    );

    const fullUser = await getUserProfileById(user.id);

    return res.status(200).json({
      success: true,
      message: "Login berhasil",
      data: {
        token,
        user: fullUser
      }
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
}

// =====================================================
// GET CURRENT USER
// Mengambil data profil dari tabel berdasarkan role.
// =====================================================

export async function getMe(req: Request, res: Response) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    const user = await getUserProfileById(
      authenticatedReq.user.id
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Data user berhasil diambil",
      data: user
    });
  } catch (error) {
    console.error("GET ME ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data pengguna"
    });
  }
}
