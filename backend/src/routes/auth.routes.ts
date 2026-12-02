import { Router } from "express";

import {
  register,
  login,
  getMe
} from "../controllers/auth.controller";

import {
  googleLogin
} from "../controllers/googleAuth.controller";

import {
  authenticateToken
} from "../middleware/auth.middleware";

import {
  uploadPhoto
} from "../middleware/upload.middleware";

const router = Router();

router.post(
  "/register",
  uploadPhoto,
  register
);

router.post(
  "/login",
  login
);

router.post(
  "/google",
  googleLogin
);

router.get(
  "/me",
  authenticateToken,
  getMe
);

export default router;