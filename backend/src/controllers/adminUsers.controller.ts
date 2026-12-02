
import { Request, Response } from "express";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";

// Direktori pengguna khusus admin.
// Data password dan password_hash tidak pernah diambil.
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
         id,
         name,
         email,
         role,
         phone_number,
         address,
         place_of_birth,
         date_of_birth
       FROM public.users
       WHERE role IN ('warga', 'petugas')
       ORDER BY role ASC, name ASC`
    );

    return res.status(200).json({
      success: true,
      message: "Direktori pengguna berhasil diambil",
      data: result.rows
    });
  } catch (error) {
    console.error("GET ADMIN USER DIRECTORY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
}
