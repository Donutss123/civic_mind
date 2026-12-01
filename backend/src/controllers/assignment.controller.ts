
import { Request, Response } from "express";
import { z } from "zod";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { getReportPhotoUrl } from "../services/photo.service";

const responseSchema = z.object({
  decision: z.enum(["DITERIMA", "DITOLAK"]),
  rejection_reason: z.string().trim().min(5).max(2000).optional()
});

const reassignSchema = z.object({
  assigned_to: z.coerce.number().int().positive()
});

const adminBuckets = [
  "all",
  "pending",
  "active",
  "rejected"
] as const;

const officerBuckets = [
  "all",
  "pending",
  "active",
  "rejected",
  "completed"
] as const;

type AdminAssignmentBucket = typeof adminBuckets[number];
type OfficerAssignmentBucket = typeof officerBuckets[number];

function getPagination(req: Request) {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return null;
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit
  };
}

// ======================================================
// FILTER KHUSUS ADMIN
// Laporan SELESAI TIDAK BOLEH MASUK DAFTAR PENANGANAN.
// ======================================================

function getAdminBucketCondition(
  bucket: AdminAssignmentBucket
) {
  switch (bucket) {
    case "pending":
      return `r.status::text = 'DITUGASKAN'
        AND r.assignment_status = 'MENUNGGU'`;

    case "active":
      return `r.status::text = 'DITANGANI'
        AND r.assignment_status = 'DITERIMA'`;

    case "rejected":
      return `r.status::text = 'DITUGASKAN'
        AND r.assignment_status = 'DITOLAK'`;

    case "all":
    default:
      return `r.status::text IN (
        'DITUGASKAN',
        'DITANGANI'
      )`;
  }
}

// ======================================================
// FILTER KHUSUS PETUGAS
// Tab Tugas Selesai tetap tersedia bagi petugas.
// ======================================================

function getOfficerBucketCondition(
  bucket: OfficerAssignmentBucket
) {
  switch (bucket) {
    case "pending":
      return `r.status::text = 'DITUGASKAN'
        AND r.assignment_status = 'MENUNGGU'`;

    case "active":
      return `r.status::text IN ('DITUGASKAN', 'DITANGANI')
        AND r.assignment_status = 'DITERIMA'`;

    case "rejected":
      return `r.status::text = 'DITUGASKAN'
        AND r.assignment_status = 'DITOLAK'`;

    case "completed":
      return `r.status::text = 'SELESAI'
        AND r.assignment_status = 'DITERIMA'`;

    case "all":
    default:
      return `r.status::text IN (
        'DITUGASKAN',
        'DITANGANI',
        'SELESAI'
      )`;
  }
}

async function addPhotoUrls(rows: any[]) {
  return Promise.all(
    rows.map(async (report) => ({
      ...report,
      photo_url: report.photo_url
        ? await getReportPhotoUrl(report.photo_url)
        : null
    }))
  );
}

// ======================================================
// PETUGAS: MELIHAT DAFTAR PENUGASAN MILIKNYA
// ======================================================

export async function getMyAssignments(
  req: Request,
  res: Response
) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    if (authenticatedReq.user.role !== "petugas") {
      return res.status(403).json({
        success: false,
        message: "Fitur ini hanya untuk petugas"
      });
    }

    const pagination = getPagination(req);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Parameter page atau limit tidak valid"
      });
    }

    const bucketValue = String(req.query.bucket ?? "active");

    if (!officerBuckets.includes(
      bucketValue as OfficerAssignmentBucket
    )) {
      return res.status(400).json({
        success: false,
        message: "Filter penugasan tidak valid"
      });
    }

    const bucket = bucketValue as OfficerAssignmentBucket;
    const condition = getOfficerBucketCondition(bucket);

    const whereClause = `
      WHERE r.assigned_to = $1
        AND ${condition}
    `;

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM public.reports r
       ${whereClause}`,
      [authenticatedReq.user.id]
    );

    const total = Number(countResult.rows[0]?.total ?? 0);

    const totalPages = Math.max(
      1,
      Math.ceil(total / pagination.limit)
    );

    const safePage = Math.min(pagination.page, totalPages);
    const offset = (safePage - 1) * pagination.limit;

    const result = await pool.query(
      `SELECT
         r.*,
         c.name AS category_name
       FROM public.reports r
       LEFT JOIN public.categories c
         ON c.id = r.category_id
       ${whereClause}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT $2 OFFSET $3`,
      [
        authenticatedReq.user.id,
        pagination.limit,
        offset
      ]
    );

    const reports = await addPhotoUrls(result.rows);

    return res.status(200).json({
      success: true,
      message: "Daftar penugasan berhasil diambil",
      data: reports,
      pagination: {
        page: safePage,
        limit: pagination.limit,
        total,
        totalPages
      }
    });
  } catch (error) {
    console.error("GET MY ASSIGNMENTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil daftar penugasan"
    });
  }
}

// ======================================================
// ADMIN: MELIHAT DAFTAR PENANGANAN
// LAPORAN SELESAI SUDAH DIKELUARKAN DARI QUERY.
// ======================================================

export async function getAdminAssignments(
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

    const pagination = getPagination(req);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Parameter page atau limit tidak valid"
      });
    }

    const bucketValue = String(req.query.bucket ?? "all");

    // Admin tidak memiliki filter completed pada Daftar Penanganan.
    if (!adminBuckets.includes(
      bucketValue as AdminAssignmentBucket
    )) {
      return res.status(400).json({
        success: false,
        message: "Filter penanganan tidak valid"
      });
    }

    const bucket = bucketValue as AdminAssignmentBucket;
    const condition = getAdminBucketCondition(bucket);

    const whereClause = `
      WHERE r.assigned_to IS NOT NULL
        AND ${condition}
    `;

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM public.reports r
       ${whereClause}`
    );

    const total = Number(countResult.rows[0]?.total ?? 0);

    const totalPages = Math.max(
      1,
      Math.ceil(total / pagination.limit)
    );

    const safePage = Math.min(pagination.page, totalPages);
    const offset = (safePage - 1) * pagination.limit;

    const result = await pool.query(
      `SELECT
         r.*,
         c.name AS category_name,
         u.name AS assigned_to_name,
         u.email AS assigned_to_email
       FROM public.reports r
       LEFT JOIN public.categories c
         ON c.id = r.category_id
       LEFT JOIN public.users u
         ON u.id = r.assigned_to
       ${whereClause}
       ORDER BY
         CASE
           WHEN r.assignment_status = 'DITOLAK' THEN 1
           WHEN r.assignment_status = 'MENUNGGU' THEN 2
           WHEN r.status::text = 'DITANGANI' THEN 3
           ELSE 4
         END,
         r.updated_at DESC,
         r.id DESC
       LIMIT $1 OFFSET $2`,
      [
        pagination.limit,
        offset
      ]
    );

    const reports = await addPhotoUrls(result.rows);

    return res.status(200).json({
      success: true,
      message: "Daftar penanganan berhasil diambil",
      data: reports,
      pagination: {
        page: safePage,
        limit: pagination.limit,
        total,
        totalPages
      }
    });
  } catch (error) {
    console.error("GET ADMIN ASSIGNMENTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil daftar penanganan"
    });
  }
}

// ======================================================
// PETUGAS: MENERIMA ATAU MENOLAK PENUGASAN
// ======================================================

export async function respondToAssignment(
  req: Request,
  res: Response
) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi"
      });
    }

    if (authenticatedReq.user.role !== "petugas") {
      return res.status(403).json({
        success: false,
        message: "Hanya petugas yang dapat merespons penugasan"
      });
    }

    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID laporan tidak valid"
      });
    }

    const parsed = responseSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data respons penugasan tidak valid",
        errors: parsed.error.flatten()
      });
    }

    const { decision, rejection_reason } = parsed.data;

    if (
      decision === "DITOLAK" &&
      (!rejection_reason || rejection_reason.trim().length < 5)
    ) {
      return res.status(400).json({
        success: false,
        message: "Alasan penolakan minimal 5 karakter"
      });
    }

    if (decision === "DITERIMA" && rejection_reason) {
      return res.status(400).json({
        success: false,
        message: "Alasan penolakan tidak diperlukan saat menerima tugas"
      });
    }

    const result = await pool.query(
      `UPDATE public.reports
       SET assignment_status = $1,
           assignment_response_note = $2,
           assignment_responded_at = NOW(),
           updated_at = NOW()
       WHERE id = $3
         AND assigned_to = $4
         AND status::text = 'DITUGASKAN'
         AND assignment_status = 'MENUNGGU'
       RETURNING *`,
      [
        decision,
        decision === "DITOLAK"
          ? rejection_reason?.trim() ?? null
          : null,
        reportId,
        authenticatedReq.user.id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        success: false,
        message: "Penugasan sudah direspons, bukan milik Anda, atau tidak lagi menunggu konfirmasi"
      });
    }

    return res.status(200).json({
      success: true,
      message:
        decision === "DITERIMA"
          ? "Penugasan berhasil diterima"
          : "Penugasan berhasil ditolak dan dikirim ke admin untuk penugasan ulang",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("RESPOND TO ASSIGNMENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menyimpan respons penugasan"
    });
  }
}

// ======================================================
// ADMIN: MENUGASKAN ULANG PENUGASAN YANG DITOLAK
// ======================================================

export async function reassignRejectedAssignment(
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

    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID laporan tidak valid"
      });
    }

    const parsed = reassignSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Petugas tujuan tidak valid",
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
        message: "Petugas yang dipilih tidak ditemukan"
      });
    }

    const result = await pool.query(
      `UPDATE public.reports
       SET assigned_to = $1,
           status = 'DITUGASKAN',
           assignment_status = 'MENUNGGU',
           assignment_response_note = NULL,
           assignment_responded_at = NULL,
           cancellation_reason = NULL,
           updated_at = NOW()
       WHERE id = $2
         AND status::text = 'DITUGASKAN'
         AND assignment_status = 'DITOLAK'
       RETURNING *`,
      [assigned_to, reportId]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        success: false,
        message: "Laporan tidak ditemukan atau penugasannya tidak sedang ditolak"
      });
    }

    return res.status(200).json({
      success: true,
      message: `Laporan berhasil ditugaskan ulang kepada ${officerResult.rows[0].name}`,
      data: result.rows[0]
    });
  } catch (error) {
    console.error("REASSIGN REPORT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal melakukan penugasan ulang"
    });
  }
}
