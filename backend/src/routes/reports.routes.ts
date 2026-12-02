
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
  getAdminMonthlyStats
} from "../controllers/adminMonthlyStats.controller";

import {
  getMyAssignments,
  getAdminAssignments,
  respondToAssignment,
  reassignRejectedAssignment
} from "../controllers/assignment.controller";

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

// ======================================================
// PENUGASAN PETUGAS
// ======================================================

router.get(
  "/my-assignments",
  authenticateToken,
  authorizeRole("petugas"),
  getMyAssignments
);

router.get(
  "/admin/assignments",
  authenticateToken,
  authorizeRole("admin"),
  getAdminAssignments
);

// ======================================================
// STATISTIK
// ======================================================

router.get(
  "/stats",
  authenticateToken,
  getReportStats
);

router.get(
  "/admin/monthly-stats",
  authenticateToken,
  authorizeRole("admin"),
  getAdminMonthlyStats
);

// ======================================================
// DAFTAR LAPORAN
// ======================================================

router.get(
  "/",
  authenticateToken,
  getReports
);

router.get(
  "/admin",
  authenticateToken,
  authorizeRole("admin"),
  getAdminReports
);

// ======================================================
// BUAT LAPORAN WARGA
// ======================================================

router.post(
  "/",
  authenticateToken,
  authorizeRole("warga"),
  uploadPhoto,
  createReport
);

// ======================================================
// FOTO PROGRES DAN PENYELESAIAN
// ======================================================

router.post(
  "/:id/photos",
  authenticateToken,
  authorizeRole("petugas"),
  uploadPhoto,
  uploadReportProgressPhoto
);

router.get(
  "/:id/photos",
  authenticateToken,
  getReportProgressPhotos
);

// ======================================================
// RESPONS PENUGASAN OLEH PETUGAS
// ======================================================

router.patch(
  "/:id/assignment-response",
  authenticateToken,
  authorizeRole("petugas"),
  respondToAssignment
);

// ======================================================
// PENUGASAN ULANG OLEH ADMIN
// ======================================================

router.patch(
  "/:id/reassign",
  authenticateToken,
  authorizeRole("admin"),
  reassignRejectedAssignment
);

// ======================================================
// DETAIL DAN STATUS LAPORAN
// ======================================================

router.get(
  "/:id",
  authenticateToken,
  getReportById
);

router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRole("petugas", "admin"),
  updateReportStatus
);

// Penugasan pertama setelah laporan diverifikasi.
router.patch(
  "/:id/assign",
  authenticateToken,
  authorizeRole("admin"),
  assignReport
);

export default router;
