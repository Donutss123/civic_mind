import { Router } from "express";

import {
  createReport,
  getReports,
  getReportStats,
  getReportById,
  updateReportStatus,
  assignReport
} from "../controllers/reports.controller";

import {
  getAdminReports
} from "../controllers/adminReports.controller";

import {
  uploadReportProgressPhoto,
  getReportProgressPhotos
} from "../controllers/reportPhotos.controller";

import {
  authenticateToken,
  authorizeRole
} from "../middleware/auth.middleware";

import {
  uploadPhoto
} from "../middleware/upload.middleware";

const router = Router();

// Mengambil laporan berdasarkan role pengguna.
router.get(
  "/",
  authenticateToken,
  getReports
);

// Mengambil statistik laporan.
router.get(
  "/stats",
  authenticateToken,
  getReportStats
);

// Endpoint khusus admin.
// Harus berada sebelum route /:id.
router.get(
  "/admin",
  authenticateToken,
  authorizeRole("admin"),
  getAdminReports
);

// Membuat laporan warga.
router.post(
  "/",
  authenticateToken,
  authorizeRole("warga"),
  uploadPhoto,
  createReport
);

// Upload foto progres atau penyelesaian.
router.post(
  "/:id/photos",
  authenticateToken,
  authorizeRole("petugas"),
  uploadPhoto,
  uploadReportProgressPhoto
);

// Mengambil foto progres dan penyelesaian.
router.get(
  "/:id/photos",
  authenticateToken,
  getReportProgressPhotos
);

// Mengambil detail laporan.
router.get(
  "/:id",
  authenticateToken,
  getReportById
);

// Memperbarui status laporan.
router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRole("petugas", "admin"),
  updateReportStatus
);

// Menugaskan laporan kepada petugas.
router.patch(
  "/:id/assign",
  authenticateToken,
  authorizeRole("admin"),
  assignReport
);

export default router;