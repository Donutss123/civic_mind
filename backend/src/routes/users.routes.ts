
import { Router } from "express";
import {
  getPetugas,
  updateMyProfile
} from "../controllers/users.controller";
import {
  authenticateToken,
  authorizeRole
} from "../middleware/auth.middleware";

const router = Router();

// Mengambil daftar petugas (khusus admin)
router.get(
  "/petugas",
  authenticateToken,
  authorizeRole("admin"),
  getPetugas
);

// Memperbarui profil warga yang sedang login
router.patch(
  "/me",
  authenticateToken,
  authorizeRole("warga"),
  updateMyProfile
);

export default router;
