
import { Request, Response } from "express";
import { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  uploadReportPhoto,
  deleteReportPhoto,
  getReportPhotoUrl,
} from "../services/photo.service";

const photoTypeSchema = z.enum(["PROGRESS", "COMPLETION"]);

const completionDescriptionSchema = z
  .string()
  .trim()
  .min(10, "Catatan penyelesaian minimal 10 karakter")
  .max(2000, "Catatan penyelesaian maksimal 2000 karakter");

export async function uploadReportProgressPhoto(
  req: Request,
  res: Response
) {
  let uploadedPhotoPath: string | null = null;
  let client: PoolClient | null = null;

  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi",
      });
    }

    if (authenticatedReq.user.role !== "petugas") {
      return res.status(403).json({
        success: false,
        message: "Hanya petugas yang dapat mengunggah foto",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Foto wajib diunggah",
      });
    }

    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID laporan tidak valid",
      });
    }

    const validation = photoTypeSchema.safeParse(req.body.photo_type);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Jenis foto harus PROGRESS atau COMPLETION",
      });
    }

    const photoType = validation.data;
    let completionDescription: string | null = null;

    if (photoType === "COMPLETION") {
      const descriptionValidation =
        completionDescriptionSchema.safeParse(
          req.body.completion_description
        );

      if (!descriptionValidation.success) {
        return res.status(400).json({
          success: false,
          message: "Catatan penyelesaian tidak valid",
          errors: descriptionValidation.error.flatten(),
        });
      }

      completionDescription = descriptionValidation.data;
    }

    const expectedStatus =
      photoType === "PROGRESS" ? "DITUGASKAN" : "DITANGANI";

    const reportResult = await pool.query(
      `SELECT id, status, assigned_to
       FROM public.reports
       WHERE id = $1
         AND assigned_to = $2
         AND status = $3`,
      [reportId, authenticatedReq.user.id, expectedStatus]
    );

    if (reportResult.rows.length === 0) {
      return res.status(409).json({
        success: false,
        message:
          photoType === "PROGRESS"
            ? "Laporan bukan tugas Anda atau tidak berstatus DITUGASKAN"
            : "Laporan bukan tugas Anda atau tidak berstatus DITANGANI",
      });
    }

    const existingPhoto = await pool.query(
      `SELECT id
       FROM public.report_photos
       WHERE report_id = $1
         AND photo_type = $2
       LIMIT 1`,
      [reportId, photoType]
    );

    if (existingPhoto.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message:
          photoType === "PROGRESS"
            ? "Foto kondisi awal sudah pernah diunggah"
            : "Foto penyelesaian sudah pernah diunggah",
      });
    }

    uploadedPhotoPath = await uploadReportPhoto(req.file);

    client = await pool.connect();
    await client.query("BEGIN");

    // Periksa kembali status dan penugasan di dalam transaksi.
    const lockedReport = await client.query(
      `SELECT id
       FROM public.reports
       WHERE id = $1
         AND assigned_to = $2
         AND status = $3
       FOR UPDATE`,
      [reportId, authenticatedReq.user.id, expectedStatus]
    );

    if (lockedReport.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Status laporan berubah. Muat ulang halaman lalu coba lagi.",
      });
    }

    const duplicateCheck = await client.query(
      `SELECT id
       FROM public.report_photos
       WHERE report_id = $1
         AND photo_type = $2
       LIMIT 1`,
      [reportId, photoType]
    );

    if (duplicateCheck.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Foto dengan jenis tersebut sudah pernah diunggah.",
      });
    }

    if (photoType === "COMPLETION") {
      await client.query(
        `UPDATE public.reports
         SET completion_description = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [completionDescription, reportId]
      );
    }

    const insertResult = await client.query(
      `INSERT INTO public.report_photos
        (report_id, uploaded_by, photo_path, photo_type)
       VALUES ($1, $2, $3, $4)
       RETURNING id, report_id, uploaded_by, photo_path, photo_type, created_at`,
      [
        reportId,
        authenticatedReq.user.id,
        uploadedPhotoPath,
        photoType,
      ]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message:
        photoType === "PROGRESS"
          ? "Foto kondisi awal berhasil diunggah"
          : "Foto penyelesaian dan catatan pekerjaan berhasil disimpan",
      data: {
        ...insertResult.rows[0],
        completion_description: completionDescription,
      },
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("PHOTO TRANSACTION ROLLBACK ERROR:", rollbackError);
      }
    }

    if (uploadedPhotoPath) {
      try {
        await deleteReportPhoto(uploadedPhotoPath);
      } catch (cleanupError) {
        console.error("PHOTO CLEANUP ERROR:", cleanupError);
      }
    }

    console.error("UPLOAD REPORT PHOTO ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat mengunggah foto",
    });
  } finally {
    client?.release();
  }
}

export async function getReportProgressPhotos(
  req: Request,
  res: Response
) {
  try {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      return res.status(401).json({
        success: false,
        message: "Tidak terautentikasi",
      });
    }

    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID laporan tidak valid",
      });
    }

    let reportResult;

    if (authenticatedReq.user.role === "warga") {
      reportResult = await pool.query(
        `SELECT id, status, completion_description
         FROM public.reports
         WHERE id = $1 AND user_id = $2`,
        [reportId, authenticatedReq.user.id]
      );
    } else if (authenticatedReq.user.role === "petugas") {
      reportResult = await pool.query(
        `SELECT id, status, completion_description
         FROM public.reports
         WHERE id = $1 AND assigned_to = $2`,
        [reportId, authenticatedReq.user.id]
      );
    } else if (authenticatedReq.user.role === "admin") {
      reportResult = await pool.query(
        `SELECT id, status, completion_description
         FROM public.reports
         WHERE id = $1`,
        [reportId]
      );
    } else {
      return res.status(403).json({
        success: false,
        message: "Tidak memiliki akses",
      });
    }

    if (reportResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Laporan tidak ditemukan",
      });
    }

    const report = reportResult.rows[0];

    // Warga hanya dapat melihat foto dan catatan setelah laporan selesai.
    if (
      authenticatedReq.user.role === "warga" &&
      report.status !== "SELESAI"
    ) {
      return res.status(200).json({
        success: true,
        message: "Bukti penanganan belum tersedia",
        data: [],
      });
    }

    const photosResult = await pool.query(
      `SELECT id, report_id, uploaded_by, photo_path, photo_type, created_at
       FROM public.report_photos
       WHERE report_id = $1
       ORDER BY created_at ASC`,
      [reportId]
    );

    const photosWithUrls = await Promise.all(
      photosResult.rows.map(async (photo: any) => ({
        ...photo,
        photo_url: await getReportPhotoUrl(photo.photo_path),
      }))
    );

    return res.status(200).json({
      success: true,
      message: "Bukti foto laporan berhasil diambil",
      data: photosWithUrls,
      completion_description: report.completion_description,
    });
  } catch (error) {
    console.error("GET REPORT PHOTOS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server",
    });
  }
}
