
import { Request, Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { pool } from "../config/database";

// ==================== VALIDATION ====================

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid")
});

// ==================== GET DAFTAR PETUGAS ====================

export async function getPetugas(req: Request, res: Response) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user || authenticatedReq.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Akses hanya untuk admin"
      });
    }

    const result = await pool.query(
      `SELECT id, name
       FROM public.users
       WHERE role = 'petugas'
       ORDER BY name ASC`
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
      message: "Terjadi kesalahan server"
    });
  }
}

// ==================== UPDATE PROFIL WARGA ====================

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

    const parsed = updateProfileSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data profil tidak valid",
        errors: parsed.error.issues.map((issue) => ({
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
         AND role = 'warga'
       RETURNING id, name, email, role`,
      [name, email, authenticatedUser.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Data warga tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profil berhasil diperbarui",
      data: result.rows[0]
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
      message: "Terjadi kesalahan server"
    });
  }
}
