import express from "express";
import {
  registerUser,
  loginUser,
  getProfile,
  logoutUser,
  checkAuth,
  requestPasswordReset,
  verifyResetToken,
  resetPassword,
} from "../../controllers/user/userController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { loginRateLimiter, registerRateLimiter, passwordResetRateLimiter } from "../../common/middleware/rateLimiter.js";

const router = express.Router();

// Public routes with rate limiting
router.post("/register", registerRateLimiter, registerUser);
router.post("/login", loginRateLimiter, loginUser);

// Password reset routes (public with rate limiting)
router.post("/forgot-password", passwordResetRateLimiter, requestPasswordReset);
router.get("/reset-password/:token", verifyResetToken);
router.post("/reset-password", passwordResetRateLimiter, resetPassword);

// Protected routes
router.get("/profile", unifiedAuth, getProfile);
router.get("/check", unifiedAuth, checkAuth);
router.post("/logout", unifiedAuth, logoutUser);

export default router;

