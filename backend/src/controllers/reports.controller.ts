
import { Request, Response } from "express";
import { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  uploadReportPhoto,
  deleteReportPhoto,
  getReportPhotoUrl
} from "../services/photo.service";

const createReportSchema = z.object({
  category_id: z.coerce.number().int().positive(),
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10),
  location: z.string().trim().min(3),
  latitude: z.coerce.number().finite().min(-90).max(90),
  longitude: z.coerce.number().finite().min(-180).max(180)
});

const reportStatusSchema = z.object({
  status: z.enum([
    "TERVERIFIKASI",
    "DITOLAK",
    "DITUGASKAN",
    "DITANGANI",
    "SELESAI"
  ]),
  rejection_reason: z.string().trim().min(5).optional(),
  cancellation_reason: z.string().trim().min(10).max(2000).optional()
});

const assignReportSchema = z.object({
  assigned_to: z.number().int().positive()
});

export async function createReport(req: Request, res: Response) {
  let uploadedPhotoPath: string | null = null;

  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    if (authenticatedReq.user.role !== "warga") {
      return res.status(403).json({
        success: false,
        message: "Hanya warga yang dapat membuat laporan"
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Foto bukti laporan wajib diunggah"
      });
    }

    const validation = createReportSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Data laporan tidak valid",
        errors: validation.error.flatten()
      });
    }

    const {
      category_id,
      title,
      description,
      location,
      latitude,
      longitude
    } = validation.data;

    uploadedPhotoPath = await uploadReportPhoto(req.file);

    const result = await pool.query(
      `INSERT INTO public.reports
        (
          user_id,
          category_id,
          title,
          description,
          location,
          latitude,
          longitude,
          photo_url,
          status
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'BARU')
       RETURNING *`,
      [
        authenticatedReq.user.id,
        category_id,
        title,
        description,
        location,
        latitude,
        longitude,
        uploadedPhotoPath
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Laporan berhasil dibuat",
      data: result.rows[0]
    });

  } catch (error: any) {
    if (uploadedPhotoPath) {
      try {
        await deleteReportPhoto(uploadedPhotoPath);
      } catch (cleanupError) {
        console.error("PHOTO CLEANUP ERROR:", cleanupError);
      }
    }

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "User atau kategori tidak ditemukan"
      });
    }

    console.error("CREATE REPORT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
}

export async function getReports(req: Request, res: Response) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    const pageValue = Number(req.query.page ?? 1);
    const limitValue = Number(req.query.limit ?? 5);

    if (
      !Number.isInteger(pageValue) ||
      pageValue < 1 ||
      !Number.isInteger(limitValue) ||
      limitValue < 1 ||
      limitValue > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Parameter page atau limit tidak valid"
      });
    }

    const page = pageValue;
    const limit = limitValue;
    const offset = (page - 1) * limit;

    const whereConditions: string[] = [];
    const queryParams: Array<string | number> = [];

    if (authenticatedReq.user.role === "warga") {
      queryParams.push(authenticatedReq.user.id);
      whereConditions.push("r.user_id = $" + queryParams.length);

    } else if (authenticatedReq.user.role === "petugas") {
      queryParams.push(authenticatedReq.user.id);
      whereConditions.push("r.assigned_to = $" + queryParams.length);

      if (req.query.statuses !== undefined) {
        const allowedStatuses = [
          "DITUGASKAN",
          "DITANGANI",
          "SELESAI"
        ];

        const statuses = String(req.query.statuses)
          .split(",")
          .map(status => status.trim())
          .filter(Boolean);

        if (
          statuses.length === 0 ||
          statuses.some(status => !allowedStatuses.includes(status))
        ) {
          return res.status(400).json({
            success: false,
            message: "Filter status tidak valid"
          });
        }

        const statusPlaceholders = statuses.map(status => {
          queryParams.push(status);
          return "$" + queryParams.length;
        });

        whereConditions.push(
          "r.status IN (" + statusPlaceholders.join(", ") + ")"
        );
      }

    } else if (authenticatedReq.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Tidak memiliki akses"
      });
    }

    const whereClause = whereConditions.length > 0
      ? "WHERE " + whereConditions.join(" AND ")
      : "";

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM public.reports r
       ${whereClause}`,
      queryParams
    );

    const total = Number(countResult.rows[0]?.total ?? 0);
    const totalPages = Math.ceil(total / limit);
    const dataParams = [...queryParams, limit, offset];

    const completionDescriptionField =
      authenticatedReq.user.role === "warga"
        ? `CASE
             WHEN r.status = 'SELESAI' THEN r.completion_description
             ELSE NULL
           END AS completion_description`
        : "r.completion_description";

    const result = await pool.query(
      `SELECT
         r.*,
         ${completionDescriptionField},
         c.name AS category_name
       FROM public.reports r
       LEFT JOIN public.categories c ON c.id = r.category_id
       ${whereClause}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT $${queryParams.length + 1}
       OFFSET $${queryParams.length + 2}`,
      dataParams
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
      message: "Data laporan berhasil diambil",
      data: reportsWithPhotoUrls,
      pagination: {
        page,
        limit,
        total,
        totalPages
      }
    });

  } catch (error) {
    console.error("GET REPORTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
}

export async function getReportStats(req: Request, res: Response) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    let whereClause = "";
    let queryParams: Array<string | number> = [];

    if (authenticatedReq.user.role === "warga") {
      whereClause = "WHERE r.user_id = $1";
      queryParams = [authenticatedReq.user.id];

    } else if (authenticatedReq.user.role === "petugas") {
      whereClause = "WHERE r.assigned_to = $1";
      queryParams = [authenticatedReq.user.id];

    } else if (authenticatedReq.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Tidak memiliki akses"
      });
    }

    const monthlyWhereClause = whereClause
      ? `${whereClause} AND r.created_at >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months'`
      : `WHERE r.created_at >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months'`;

    const [
      summaryResult,
      categoryResult,
      monthlyResult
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
         ${whereClause}`,
        queryParams
      ),

      pool.query(
        `SELECT
           c.id,
           c.name,
           COUNT(r.id)::int AS total
         FROM public.reports r
         LEFT JOIN public.categories c ON c.id = r.category_id
         ${whereClause}
         GROUP BY c.id, c.name
         ORDER BY total DESC`,
        queryParams
      ),

      pool.query(
        `SELECT
           EXTRACT(YEAR FROM r.created_at)::int AS year,
           EXTRACT(MONTH FROM r.created_at)::int AS month,
           COUNT(*)::int AS total
         FROM public.reports r
         ${monthlyWhereClause}
         GROUP BY year, month
         ORDER BY year, month`,
        queryParams
      )
    ]);

    return res.status(200).json({
      success: true,
      message: "Statistik laporan berhasil diambil",
      data: {
        summary: summaryResult.rows[0],
        byCategory: categoryResult.rows,
        byMonth: monthlyResult.rows
      }
    });

  } catch (error) {
    console.error("GET REPORT STATS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
}

export async function getReportById(req: Request, res: Response) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID laporan tidak valid"
      });
    }

    const completionDescriptionField =
      authenticatedReq.user.role === "warga"
        ? `CASE
             WHEN r.status = 'SELESAI' THEN r.completion_description
             ELSE NULL
           END AS completion_description`
        : "r.completion_description";

    let result;

    if (authenticatedReq.user.role === "warga") {
      result = await pool.query(
        `SELECT
           r.*,
           ${completionDescriptionField},
           c.name AS category_name
         FROM public.reports r
         LEFT JOIN public.categories c ON c.id = r.category_id
         WHERE r.id = $1 AND r.user_id = $2`,
        [reportId, authenticatedReq.user.id]
      );

    } else if (authenticatedReq.user.role === "petugas") {
      result = await pool.query(
        `SELECT
           r.*,
           ${completionDescriptionField},
           c.name AS category_name
         FROM public.reports r
         LEFT JOIN public.categories c ON c.id = r.category_id
         WHERE r.id = $1 AND r.assigned_to = $2`,
        [reportId, authenticatedReq.user.id]
      );

    } else if (authenticatedReq.user.role === "admin") {
      result = await pool.query(
        `SELECT
           r.*,
           ${completionDescriptionField},
           c.name AS category_name
         FROM public.reports r
         LEFT JOIN public.categories c ON c.id = r.category_id
         WHERE r.id = $1`,
        [reportId]
      );

    } else {
      return res.status(403).json({
        success: false,
        message: "Tidak memiliki akses"
      });
    }

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Laporan tidak ditemukan"
      });
    }

    const report = result.rows[0];

    const reportWithPhotoUrl = {
      ...report,
      photo_url: report.photo_url
        ? await getReportPhotoUrl(report.photo_url)
        : null
    };

    return res.status(200).json({
      success: true,
      message: "Detail laporan berhasil diambil",
      data: reportWithPhotoUrl
    });

  } catch (error) {
    console.error("GET REPORT BY ID ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
}

export async function updateReportStatus(req: Request, res: Response) {
  let client: PoolClient | null = null;

  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID laporan tidak valid"
      });
    }

    const validation = reportStatusSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Data perubahan status tidak valid",
        errors: validation.error.flatten()
      });
    }

    const {
      status,
      rejection_reason,
      cancellation_reason
    } = validation.data;

    if (authenticatedReq.user.role === "admin") {
      if (status !== "TERVERIFIKASI" && status !== "DITOLAK") {
        return res.status(403).json({
          success: false,
          message: "Admin hanya dapat memverifikasi atau menolak laporan"
        });
      }

      if (cancellation_reason) {
        return res.status(400).json({
          success: false,
          message: "Alasan pembatalan hanya dapat diisi oleh petugas"
        });
      }

      if (status === "DITOLAK" && !rejection_reason) {
        return res.status(400).json({
          success: false,
          message: "Alasan penolakan wajib diisi"
        });
      }

      if (status === "TERVERIFIKASI" && rejection_reason) {
        return res.status(400).json({
          success: false,
          message: "Alasan penolakan tidak diperlukan untuk verifikasi"
        });
      }

      let result;

      if (status === "TERVERIFIKASI") {
        result = await pool.query(
          `UPDATE public.reports
           SET status = 'TERVERIFIKASI',
               verified_by = $1,
               verified_at = NOW(),
               rejection_reason = NULL,
               updated_at = NOW()
           WHERE id = $2 AND status = 'BARU'
           RETURNING *`,
          [authenticatedReq.user.id, reportId]
        );

      } else {
        result = await pool.query(
          `UPDATE public.reports
           SET status = 'DITOLAK',
               rejection_reason = $1,
               verified_by = $2,
               verified_at = NOW(),
               updated_at = NOW()
           WHERE id = $3 AND status = 'BARU'
           RETURNING *`,
          [rejection_reason, authenticatedReq.user.id, reportId]
        );
      }

      if (result.rows.length === 0) {
        return res.status(409).json({
          success: false,
          message: "Laporan tidak ditemukan atau status sebelumnya tidak sesuai"
        });
      }

      return res.status(200).json({
        success: true,
        message: "Status laporan berhasil diperbarui",
        data: result.rows[0]
      });
    }

    if (authenticatedReq.user.role !== "petugas") {
      return res.status(403).json({
        success: false,
        message: "Tidak memiliki akses untuk mengubah status laporan"
      });
    }

    if (rejection_reason) {
      return res.status(400).json({
        success: false,
        message: "Petugas tidak dapat mengisi alasan penolakan"
      });
    }

    if (status === "TERVERIFIKASI" || status === "DITOLAK") {
      return res.status(403).json({
        success: false,
        message: "Petugas tidak dapat memverifikasi atau menolak laporan"
      });
    }

    if (status === "DITUGASKAN" && !cancellation_reason) {
      return res.status(400).json({
        success: false,
        message: "Alasan pembatalan pengerjaan wajib diisi"
      });
    }

    if (status !== "DITUGASKAN" && cancellation_reason) {
      return res.status(400).json({
        success: false,
        message: "Alasan pembatalan hanya diperlukan saat membatalkan pengerjaan"
      });
    }

    if (
      status !== "DITUGASKAN" &&
      status !== "DITANGANI" &&
      status !== "SELESAI"
    ) {
      return res.status(400).json({
        success: false,
        message: "Perubahan status tidak valid"
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const reportResult = await client.query(
      `SELECT id, status, assigned_to, completion_description
       FROM public.reports
       WHERE id = $1 AND assigned_to = $2
       FOR UPDATE`,
      [reportId, authenticatedReq.user.id]
    );

    if (reportResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Laporan tidak ditemukan atau bukan tugas Anda"
      });
    }

    const report = reportResult.rows[0];

    if (status === "DITANGANI") {
      if (report.status !== "DITUGASKAN") {
        await client.query("ROLLBACK");

        return res.status(409).json({
          success: false,
          message: "Laporan harus berstatus DITUGASKAN untuk memulai pengerjaan"
        });
      }

      const beforePhotoResult = await client.query(
        `SELECT id
         FROM public.report_photos
         WHERE report_id = $1
           AND photo_type = 'PROGRESS'
         LIMIT 1`,
        [reportId]
      );

      if (beforePhotoResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          success: false,
          message: "Unggah foto kondisi awal sebelum memulai pengerjaan"
        });
      }
    }

    if (status === "SELESAI") {
      if (report.status !== "DITANGANI") {
        await client.query("ROLLBACK");

        return res.status(409).json({
          success: false,
          message: "Laporan harus berstatus DITANGANI sebelum diselesaikan"
        });
      }

      const completionPhotoResult = await client.query(
        `SELECT id
         FROM public.report_photos
         WHERE report_id = $1
           AND photo_type = 'COMPLETION'
         LIMIT 1`,
        [reportId]
      );

      if (completionPhotoResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          success: false,
          message: "Unggah foto penyelesaian sebelum menyelesaikan laporan"
        });
      }

      if (
        typeof report.completion_description !== "string" ||
        report.completion_description.trim().length < 10
      ) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          success: false,
          message: "Deskripsi penyelesaian minimal 10 karakter dan wajib diisi"
        });
      }
    }

    if (status === "DITUGASKAN" && report.status !== "DITANGANI") {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Hanya laporan yang sedang DITANGANI yang dapat dibatalkan"
      });
    }

    let updateResult;

    if (status === "DITUGASKAN") {
      updateResult = await client.query(
        `UPDATE public.reports
         SET status = 'DITUGASKAN',
             cancellation_reason = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [cancellation_reason, reportId]
      );

    } else if (status === "DITANGANI") {
      updateResult = await client.query(
        `UPDATE public.reports
         SET status = 'DITANGANI',
             cancellation_reason = NULL,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [reportId]
      );

    } else {
      updateResult = await client.query(
        `UPDATE public.reports
         SET status = 'SELESAI',
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [reportId]
      );
    }

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message:
        status === "DITUGASKAN"
          ? "Pengerjaan dibatalkan dan laporan dikembalikan ke daftar tugas"
          : status === "DITANGANI"
            ? "Pengerjaan laporan berhasil dimulai"
            : "Laporan berhasil diselesaikan",
      data: updateResult.rows[0]
    });

  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("STATUS TRANSACTION ROLLBACK ERROR:", rollbackError);
      }
    }

    console.error("UPDATE REPORT STATUS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });

  } finally {
    client?.release();
  }
}

export const assignReport = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Hanya admin yang dapat menugaskan laporan"
      });
    }

    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID laporan tidak valid"
      });
    }

    const parsed = assignReportSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data penugasan tidak valid",
        errors: parsed.error.flatten()
      });
    }

    const { assigned_to } = parsed.data;

    const officerResult = await pool.query(
      `SELECT id, name
       FROM public.users
       WHERE id = $1 AND role = 'petugas'`,
      [assigned_to]
    );

    if (officerResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Petugas tidak ditemukan"
      });
    }

    const result = await pool.query(
      `UPDATE public.reports
       SET assigned_to = $1,
           status = 'DITUGASKAN',
           cancellation_reason = NULL,
           updated_at = NOW()
       WHERE id = $2
         AND status = 'TERVERIFIKASI'
       RETURNING *`,
      [assigned_to, reportId]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        success: false,
        message: "Laporan tidak ditemukan atau belum terverifikasi"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Petugas berhasil ditugaskan",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("ASSIGN REPORT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server"
    });
  }
};
