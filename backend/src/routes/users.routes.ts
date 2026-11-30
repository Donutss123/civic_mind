import { Router } from "express";

import {
  getPetugas,
  updateMyProfile
} from "../controllers/users.controller";

import {
  getAdminUserDirectory
} from "../controllers/adminUsers.controller";

import {
  authenticateToken,
  authorizeRole
} from "../middleware/auth.middleware";

const router = Router();

// Daftar warga dan petugas, khusus admin.
router.get(
  "/directory",
  authenticateToken,
  authorizeRole("admin"),
  getAdminUserDirectory
);

// Mengambil daftar petugas untuk proses penugasan.
router.get(
  "/petugas",
  authenticateToken,
  authorizeRole("admin"),
  getPetugas
);

// Memperbarui profil warga yang sedang login.
router.patch(
  "/me",
  authenticateToken,
  authorizeRole("warga"),
  updateMyProfile
);

export default router;