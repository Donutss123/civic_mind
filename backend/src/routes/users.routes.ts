
import { Router } from "express";

import {
  getPetugas,
  updateMyProfile,
  uploadMyAvatar,
  updateMyPassword
} from "../controllers/users.controller";

import {
  getAdminUserDirectory,
  createPetugas
} from "../controllers/adminUsers.controller";

import {
  authenticateToken,
  authorizeRole
} from "../middleware/auth.middleware";

import {
  uploadPhoto
} from "../middleware/upload.middleware";

const router = Router();

// =====================================================
// DIREKTORI PENGGUNA ADMIN
// =====================================================

router.get(
  "/directory",
  authenticateToken,
  authorizeRole("admin"),
  getAdminUserDirectory
);

// =====================================================
// DAFTAR PETUGAS UNTUK PENUGASAN
// =====================================================

router.get(
  "/petugas",
  authenticateToken,
  authorizeRole("admin"),
  getPetugas
);

// =====================================================
// ADMIN MENAMBAH AKUN PETUGAS
// Foto profil wajib diunggah.
// =====================================================

router.post(
  "/petugas",
  authenticateToken,
  authorizeRole("admin"),
  uploadPhoto,
  createPetugas
);

// =====================================================
// EDIT PROFIL WARGA DAN PETUGAS
// =====================================================

router.patch(
  "/me",
  authenticateToken,
  authorizeRole("warga", "petugas"),
  updateMyProfile
);

// =====================================================
// UPLOAD FOTO PROFIL WARGA DAN PETUGAS
// =====================================================

router.post(
  "/me/avatar",
  authenticateToken,
  authorizeRole("warga", "petugas"),
  uploadPhoto,
  uploadMyAvatar
);

// =====================================================
// UBAH PASSWORD KHUSUS WARGA
// =====================================================

router.patch(
  "/me/password",
  authenticateToken,
  authorizeRole("warga"),
  updateMyPassword
);

export default router;
