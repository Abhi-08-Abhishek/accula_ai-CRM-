import express from "express";
import {
    setup2FA,
    verify2FA,
    validate2FA,
    disable2FA,
    regenerateBackupCodes,
    get2FAStatus,
} from "../../controllers/auth/twoFactorController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";

const router = express.Router();

// Validate 2FA - public route (used during login)
router.post("/validate", validate2FA);

// Protected routes (require authentication)
router.use(unifiedAuth);

// 2FA management
router.get("/status", get2FAStatus);
router.post("/setup", setup2FA);
router.post("/verify", verify2FA);
router.post("/disable", disable2FA);
router.post("/backup-codes/regenerate", regenerateBackupCodes);

export default router;
