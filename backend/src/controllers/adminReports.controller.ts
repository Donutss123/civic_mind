import { Request, Response } from "express";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { getReportPhotoUrl } from "../services/photo.service";

const allowedStatuses = new Set([
  "BARU",
  "DITOLAK",
  "TERVERIFIKASI",
  "DITUGASKAN",
  "DITANGANI",
  "SELESAI"
]);

// Endpoint daftar laporan khusus admin.
// Filter status dilakukan di SQL sebelum COUNT dan LIMIT/OFFSET.
export async function getAdminReports(req: Request, res: Response) {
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

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 8);
    const statusesValue = req.query.statuses;

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Parameter page atau limit tidak valid"
      });
    }

    if (
      typeof statusesValue !== "string" ||
      !statusesValue.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Filter status wajib diisi"
      });
    }

    const statuses = [
      ...new Set(
        statusesValue
          .split(",")
          .map((item) => item.trim().toUpperCase())
          .filter(Boolean)
      )
    ];

    if (
      statuses.length === 0 ||
      statuses.some((status) => !allowedStatuses.has(status))
    ) {
      return res.status(400).json({
        success: false,
        message: "Filter status laporan tidak valid"
      });
    }

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM public.reports r
       WHERE r.status::text = ANY($1::text[])`,
      [statuses]
    );

    const total = Number(countResult.rows[0]?.total ?? 0);

    // Minimal satu halaman agar data kosong tetap menampilkan
    // Halaman 1 dari 1.
    const totalPages = Math.max(
      1,
      Math.ceil(total / limit)
    );

    // Mencegah user meminta halaman di luar batas.
    const safePage = Math.min(page, totalPages);
    const safeOffset = (safePage - 1) * limit;

    const result = await pool.query(
      `SELECT
         r.*,
         c.name AS category_name
       FROM public.reports r
       LEFT JOIN public.categories c
         ON c.id = r.category_id
       WHERE r.status::text = ANY($1::text[])
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT $2 OFFSET $3`,
      [statuses, limit, safeOffset]
    );

    const reportsWithPhotoUrls = await Promise.all(
      result.rows.map(async (report: any) => ({
        ...report,
        photo_url: report.photo_url
          ? await getReportPhotoUrl(report.photo_url)
          : null
      }))
    );

    return res.status(200).json({
      success: true,
      message: "Daftar laporan admin berhasil diambil",
      data: reportsWithPhotoUrls,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages
      }
    });
  } catch (error) {
    console.error("GET ADMIN REPORTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
}