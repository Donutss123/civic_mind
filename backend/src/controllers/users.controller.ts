
import { Request, Response } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { pool } from "../config/database";
import {
  uploadProfilePhoto,
  deleteProfilePhoto
} from "../services/profilePhoto.service";
import {
  getProfileTable,
  getUserProfileById
} from "../services/userProfile.service";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().trim().toLowerCase().email("Format email tidak valid")
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1, "Password lama wajib diisi"),
  new_password: z.string()
    .min(8, "Password baru minimal 8 karakter")
    .max(72, "Password baru maksimal 72 karakter")
});

// =====================================================
// GET DAFTAR PETUGAS
// =====================================================

export async function getPetugas(req: Request, res: Response) {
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
         pp.avatar_url
       FROM public.users u
       LEFT JOIN public.petugas_profiles pp
         ON pp.user_id = u.id
       WHERE u.role = 'petugas'
       ORDER BY u.name ASC`
    );

    return res.status(200).json({
      success: true,
      message: "Daftar petugas berhasil diambil",
      data: result.rows
    });
  } catch (error) {
    console.error("GET PETUGAS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil daftar petugas"
    });
  }
}

// =====================================================
// UPDATE PROFIL WARGA / PETUGAS
// =====================================================

export async function updateMyProfile(req: Request, res: Response) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;
    const authenticatedUser = authenticatedReq.user;

    if (!authenticatedUser) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    if (!["warga", "petugas"].includes(authenticatedUser.role)) {
      return res.status(403).json({
        success: false,
        message: "Role ini tidak dapat mengubah profil melalui endpoint ini"
      });
    }

    const parsed = updateProfileSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data profil tidak valid",
        errors: parsed.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const { name, email } = parsed.data;

    const result = await pool.query(
      `UPDATE public.users
       SET name = $1,
           email = $2
       WHERE id = $3
         AND role = $4
       RETURNING id`,
      [
        name,
        email,
        authenticatedUser.id,
        authenticatedUser.role
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Data pengguna tidak ditemukan"
      });
    }

    const updatedUser = await getUserProfileById(
      authenticatedUser.id
    );

    return res.status(200).json({
      success: true,
      message: "Profil berhasil diperbarui",
      data: updatedUser
    });
  } catch (error: any) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email sudah digunakan oleh akun lain"
      });
    }

    console.error("UPDATE PROFILE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui profil"
    });
  }
}

// =====================================================
// UPLOAD FOTO PROFIL WARGA / PETUGAS
// =====================================================

export async function uploadMyAvatar(req: Request, res: Response) {
  let uploadedPath: string | null = null;

  try {
    const authenticatedReq = req as AuthenticatedRequest;
    const authenticatedUser = authenticatedReq.user;

    if (!authenticatedUser) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    if (!["warga", "petugas"].includes(authenticatedUser.role)) {
      return res.status(403).json({
        success: false,
        message: "Role ini tidak dapat mengubah foto profil"
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Pilih foto profil terlebih dahulu"
      });
    }

    const profileTable = getProfileTable(
      authenticatedUser.role
    );

    const existingResult = await pool.query(
      `SELECT avatar_url
       FROM public.${profileTable}
       WHERE user_id = $1`,
      [authenticatedUser.id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Data profil tidak ditemukan"
      });
    }

    const oldAvatarPath: string | null =
      existingResult.rows[0].avatar_url;

    // Upload foto baru ke Supabase Storage.
    uploadedPath = await uploadProfilePhoto(
      String(authenticatedUser.id),
      req.file
    );

    // Update lokasi foto pada tabel sesuai role.
    await pool.query(
      `UPDATE public.${profileTable}
       SET avatar_url = $1,
           updated_at = NOW()
       WHERE user_id = $2`,
      [uploadedPath, authenticatedUser.id]
    );

    // Database berhasil diperbarui.
    const savedPath = uploadedPath;
    uploadedPath = null;

    // Hapus foto sebelumnya setelah foto baru tersimpan.
    if (oldAvatarPath) {
      await deleteProfilePhoto(oldAvatarPath);
    }

    const updatedUser = await getUserProfileById(
      authenticatedUser.id
    );

    if (!updatedUser) {
      throw new Error("Gagal mengambil profil setelah foto diperbarui");
    }

    return res.status(200).json({
      success: true,
      message: "Foto profil berhasil diperbarui",
      data: updatedUser
    });
  } catch (error) {
    if (uploadedPath) {
      await deleteProfilePhoto(uploadedPath);
    }

    console.error("UPLOAD PROFILE PHOTO ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengunggah foto profil"
    });
  }
}

// =====================================================
// UBAH PASSWORD KHUSUS WARGA
// Petugas tidak memiliki akses ke endpoint ini.
// =====================================================

export async function updateMyPassword(req: Request, res: Response) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;
    const authenticatedUser = authenticatedReq.user;

    if (!authenticatedUser) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    if (authenticatedUser.role !== "warga") {
      return res.status(403).json({
        success: false,
        message: "Fitur ubah password hanya tersedia untuk warga"
      });
    }

    const parsed = changePasswordSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data password tidak valid",
        errors: parsed.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const { current_password, new_password } = parsed.data;

    const userResult = await pool.query(
      `SELECT password_hash
       FROM public.users
       WHERE id = $1
         AND role = 'warga'`,
      [authenticatedUser.id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Data warga tidak ditemukan"
      });
    }

    const passwordHash = userResult.rows[0].password_hash;

    if (!passwordHash) {
      return res.status(400).json({
        success: false,
        message: "Akun ini tidak menggunakan login password"
      });
    }

    const validPassword = await bcrypt.compare(
      current_password,
      passwordHash
    );

    if (!validPassword) {
      return res.status(400).json({
        success: false,
        message: "Password lama yang kamu masukkan salah"
      });
    }

    const newPasswordHash = await bcrypt.hash(new_password, 12);

    await pool.query(
      `UPDATE public.users
       SET password_hash = $1
       WHERE id = $2
         AND role = 'warga'`,
      [newPasswordHash, authenticatedUser.id]
    );

    return res.status(200).json({
      success: true,
      message: "Password berhasil diperbarui",
      data: {
        changed: true
      }
    });
  } catch (error) {
    console.error("UPDATE PASSWORD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui password"
    });
  }
}
