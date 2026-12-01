
import { Router } from "express";

import {
  getPetugas,
  updateMyProfile,
  uploadMyAvatar,
  updateMyPassword
} from "../controllers/users.controller";

import {
  getAdminUserDirectory
} from "../controllers/adminUsers.controller";

import {
  authenticateToken,
  authorizeRole
} from "../middleware/auth.middleware";

import { uploadPhoto } from "../middleware/upload.middleware";

const router = Router();

router.get(
  "/directory",
  authenticateToken,
  authorizeRole("admin"),
  getAdminUserDirectory
);

router.get(
  "/petugas",
  authenticateToken,
  authorizeRole("admin"),
  getPetugas
);

router.patch(
  "/me",
  authenticateToken,
  authorizeRole("warga"),
  updateMyProfile
);

router.post(
  "/me/avatar",
  authenticateToken,
  authorizeRole("warga"),
  uploadPhoto,
  uploadMyAvatar
);

router.patch(
  "/me/password",
  authenticateToken,
  authorizeRole("warga"),
  updateMyPassword
);

export default router;
