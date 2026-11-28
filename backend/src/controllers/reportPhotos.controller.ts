
import { Request, Response } from "express";
import { pool } from "../config/database";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  uploadReportPhoto,
  deleteReportPhoto,
  getReportPhotoUrl,
} from "../services/photo.service";
import { z } from "zod";

// Validasi jenis foto yang diunggah petugas.
const photoTypeSchema = z.enum(["PROGRESS", "COMPLETION"]);

// Upload foto progres atau penyelesaian laporan oleh petugas.
export async function uploadReportProgressPhoto(
  req: Request,
  res: Response
) {
  let uploadedPhotoPath: string | null = null;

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
        message: "Hanya petugas yang dapat mengunggah foto progres",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Foto progres wajib diunggah",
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

    // Memastikan laporan memang ditugaskan kepada petugas yang login
    // dan sedang dalam status penanganan.
    const reportResult = await pool.query(
      `SELECT id, status, assigned_to
       FROM public.reports
       WHERE id = $1
         AND assigned_to = $2
         AND status = 'DITANGANI'`,
      [reportId, authenticatedReq.user.id]
    );

    if (reportResult.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message:
          "Laporan tidak ditemukan, bukan tugas Anda, atau belum dalam status DITANGANI",
      });
    }

    // Upload foto ke Supabase Storage.
    uploadedPhotoPath = await uploadReportPhoto(req.file);

    // Simpan metadata foto ke tabel report_photos.
    const result = await pool.query(
      `INSERT INTO public.report_photos
        (report_id, uploaded_by, photo_path, photo_type)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        reportId,
        authenticatedReq.user.id,
        uploadedPhotoPath,
        photoType,
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Foto progres berhasil diunggah",
      data: result.rows[0],
    });
  } catch (error: any) {
    // Cleanup Storage jika insert metadata gagal.
    if (uploadedPhotoPath) {
      await deleteReportPhoto(uploadedPhotoPath);
    }

    console.error("UPLOAD REPORT PROGRESS PHOTO ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server",
    });
  }
}

// Mengambil daftar foto progres suatu laporan.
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

    // Memastikan pengguna memiliki akses terhadap laporan.
    let reportResult;

    if (authenticatedReq.user.role === "warga") {
      reportResult = await pool.query(
        `SELECT id
         FROM public.reports
         WHERE id = $1 AND user_id = $2`,
        [reportId, authenticatedReq.user.id]
      );
    } else if (authenticatedReq.user.role === "petugas") {
      reportResult = await pool.query(
        `SELECT id
         FROM public.reports
         WHERE id = $1 AND assigned_to = $2`,
        [reportId, authenticatedReq.user.id]
      );
    } else if (authenticatedReq.user.role === "admin") {
      reportResult = await pool.query(
        `SELECT id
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

    const photosResult = await pool.query(
      `SELECT id, report_id, uploaded_by, photo_path, photo_type, created_at
       FROM public.report_photos
       WHERE report_id = $1
       ORDER BY created_at ASC`,
      [reportId]
    );

    // Membuat signed URL untuk foto-foto dari bucket privat.
    const photosWithUrls = await Promise.all(
      photosResult.rows.map(async (photo: any) => ({
        ...photo,
        photo_url: await getReportPhotoUrl(photo.photo_path),
      }))
    );

    return res.status(200).json({
      success: true,
      message: "Foto progres berhasil diambil",
      data: photosWithUrls,
    });
  } catch (error) {
    console.error("GET REPORT PROGRESS PHOTOS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server",
    });
  }
}
