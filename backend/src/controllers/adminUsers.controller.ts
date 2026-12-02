
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";

import {
  uploadProfilePhoto,
  deleteProfilePhoto,
  getProfilePhotoUrl
} from "../services/profilePhoto.service";

import {
  getUserProfileById
} from "../services/userProfile.service";

const createPetugasSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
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

// =====================================================
// ADMIN: DIREKTORI PENGGUNA
// =====================================================

export async function getAdminUserDirectory(
  req: Request,
  res: Response
) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (
      !authenticatedReq.user ||
      authenticatedReq.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Akses hanya untuk admin"
      });
    }

    const result = await pool.query(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.role,

         COALESCE(
           wp.phone_number,
           pp.phone_number
         ) AS phone_number,

         COALESCE(
           wp.address,
           pp.address
         ) AS address,

         COALESCE(
           wp.place_of_birth,
           pp.place_of_birth
         ) AS place_of_birth,

         COALESCE(
           wp.date_of_birth,
           pp.date_of_birth
         ) AS date_of_birth,

         COALESCE(
           wp.avatar_url,
           pp.avatar_url
         ) AS avatar_url

       FROM public.users u

       LEFT JOIN public.warga_profiles wp
         ON wp.user_id = u.id
        AND u.role = 'warga'

       LEFT JOIN public.petugas_profiles pp
         ON pp.user_id = u.id
        AND u.role = 'petugas'

       WHERE u.role IN ('warga', 'petugas')
       ORDER BY u.role ASC, u.name ASC`
    );

    const users = await Promise.all(
      result.rows.map(async (user: any) => {
        let avatarUrl: string | null = null;

        if (user.avatar_url) {
          try {
            avatarUrl = await getProfilePhotoUrl(user.avatar_url);
          } catch (photoError) {
            console.error(
              `GAGAL MEMBUAT FOTO USER ${user.id}:`,
              photoError
            );
          }
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone_number: user.phone_number,
          address: user.address,
          place_of_birth: user.place_of_birth,
          date_of_birth: user.date_of_birth,
          avatar_url: avatarUrl
        };
      })
    );

    return res.status(200).json({
      success: true,
      message: "Direktori pengguna berhasil diambil",
      data: users
    });
  } catch (error) {
    console.error("GET ADMIN USER DIRECTORY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil direktori pengguna"
    });
  }
}

// =====================================================
// ADMIN: TAMBAH PETUGAS
// =====================================================

export async function createPetugas(
  req: Request,
  res: Response
) {
  let client: any = null;
  let transactionStarted = false;
  let uploadedAvatarPath: string | null = null;

  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (
      !authenticatedReq.user ||
      authenticatedReq.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Akses hanya untuk admin"
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Foto profil petugas wajib diunggah"
      });
    }

    const parsed = createPetugasSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data petugas tidak valid",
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

    const passwordHash = await bcrypt.hash(password, 12);

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // 1. Buat identitas login di tabel users.
    const userResult = await client.query(
      `INSERT INTO public.users
        (
          name,
          email,
          password_hash,
          role,
          auth_provider
        )
       VALUES ($1, $2, $3, 'petugas', 'password')
       RETURNING id`,
      [name, email, passwordHash]
    );

    const userId = Number(userResult.rows[0].id);

    // 2. Simpan data profil di tabel petugas_profiles.
    await client.query(
      `INSERT INTO public.petugas_profiles
        (
          user_id,
          phone_number,
          address,
          place_of_birth,
          date_of_birth
        )
       VALUES ($1, $2, $3, $4, $5)`,
      [
        userId,
        phone_number,
        address,
        place_of_birth,
        date_of_birth
      ]
    );

    // 3. Upload foto ke Supabase Storage.
    uploadedAvatarPath = await uploadProfilePhoto(
      String(userId),
      req.file
    );

    // 4. Simpan path foto pada profil petugas.
    await client.query(
      `UPDATE public.petugas_profiles
       SET avatar_url = $1,
           updated_at = NOW()
       WHERE user_id = $2`,
      [uploadedAvatarPath, userId]
    );

    // 5. Simpan seluruh perubahan.
    await client.query("COMMIT");
    transactionStarted = false;

    uploadedAvatarPath = null;

    // 6. Ambil profil petugas yang baru dibuat.
    const user = await getUserProfileById(userId);

    if (!user) {
      throw new Error(
        "Petugas berhasil dibuat, tetapi profil gagal diambil"
      );
    }

    return res.status(201).json({
      success: true,
      message: "Akun petugas berhasil dibuat",
      data: user
    });
  } catch (error: any) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "CREATE PETUGAS ROLLBACK ERROR:",
          rollbackError
        );
      }
    }

    if (uploadedAvatarPath) {
      await deleteProfilePhoto(uploadedAvatarPath);
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email sudah digunakan oleh akun lain"
      });
    }

    console.error("CREATE PETUGAS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal membuat akun petugas"
    });
  } finally {
    if (client) {
      client.release();
    }
  }
}
