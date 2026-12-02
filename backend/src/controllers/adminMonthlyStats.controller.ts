
import { Request, Response } from "express";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";

export async function getAdminMonthlyStats(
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

    const monthValue = req.query.month;

    if (
      typeof monthValue !== "string" ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(monthValue)
    ) {
      return res.status(400).json({
        success: false,
        message: "Format bulan harus YYYY-MM"
      });
    }

    const [year, month] = monthValue.split("-").map(Number);

    if (year < 1900 || year > 9999 || month < 1 || month > 12) {
      return res.status(400).json({
        success: false,
        message: "Periode bulan tidak valid"
      });
    }

    const monthStart = `${monthValue}-01`;

    // Batas periode menggunakan zona waktu Indonesia/Jakarta.
    const periodCondition = `
      r.created_at >= (
        $1::date::timestamp AT TIME ZONE 'Asia/Jakarta'
      )
      AND r.created_at < (
        ($1::date + INTERVAL '1 month')::timestamp
        AT TIME ZONE 'Asia/Jakarta'
      )
    `;

    const [
      summaryResult,
      dailyResult,
      categoryResult
    ] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE r.status = 'BARU')::int AS baru,
           COUNT(*) FILTER (WHERE r.status = 'DITOLAK')::int AS ditolak,
           COUNT(*) FILTER (WHERE r.status = 'TERVERIFIKASI')::int AS terverifikasi,
           COUNT(*) FILTER (WHERE r.status = 'DITUGASKAN')::int AS ditugaskan,
           COUNT(*) FILTER (WHERE r.status = 'DITANGANI')::int AS ditangani,
           COUNT(*) FILTER (WHERE r.status = 'SELESAI')::int AS selesai
         FROM public.reports r
         WHERE ${periodCondition}`,
        [monthStart]
      ),

      pool.query(
        `SELECT
           EXTRACT(
             DAY FROM (r.created_at AT TIME ZONE 'Asia/Jakarta')
           )::int AS day,
           COUNT(*)::int AS total
         FROM public.reports r
         WHERE ${periodCondition}
         GROUP BY day
         ORDER BY day ASC`,
        [monthStart]
      ),

      pool.query(
        `SELECT
           c.id,
           COALESCE(c.name, 'Tanpa kategori') AS name,
           COUNT(r.id)::int AS total
         FROM public.reports r
         LEFT JOIN public.categories c
           ON c.id = r.category_id
         WHERE ${periodCondition}
         GROUP BY c.id, c.name
         ORDER BY total DESC, name ASC`,
        [monthStart]
      )
    ]);

    return res.status(200).json({
      success: true,
      message: "Statistik bulanan berhasil diambil",
      data: {
        month: monthValue,
        summary: summaryResult.rows[0],
        byDay: dailyResult.rows,
        byCategory: categoryResult.rows
      }
    });
  } catch (error) {
    console.error("GET ADMIN MONTHLY STATS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil statistik bulanan"
    });
  }
}
