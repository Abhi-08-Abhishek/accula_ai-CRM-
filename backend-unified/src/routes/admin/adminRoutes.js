// src/routes/adminRoutes.js
import express from "express";
import adminController from "../../controllers/admin/adminController.js";
import { adminServiceAuth, requireSuperAdmin } from "../../middleware/admin/adminAuth.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { loginRateLimiter } from "../../common/middleware/rateLimiter.js";

const router = express.Router();

// ---------------------------
// PUBLIC ROUTE → No Auth Needed (with rate limiting)
// ---------------------------
router.post("/login", loginRateLimiter, adminController.login);

// ---------------------------
// PROTECTED ROUTES → Admin Required
// ---------------------------
router.use(unifiedAuth);       // First: decode JWT and populate req.auth
router.use(adminServiceAuth);  // Then: verify it's an admin token

router.get("/profile", adminController.getProfile);
router.post("/refresh", adminController.refreshToken);
router.post("/logout", adminController.logout);

// Only SuperAdmin can view admins
router.get("/admins", requireSuperAdmin, adminController.getAllAdmins);

router.get("/stats", adminController.getStats);

export default router;
