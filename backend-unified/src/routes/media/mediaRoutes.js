// routes/media/mediaRoutes.js - Media Upload Routes
import express from "express";
import multer from "multer";
import {
    uploadCompanyLogoHandler,
    uploadCompanyBannerHandler,
    uploadVendorImage,
    uploadCustomerImage,
    uploadEmployeeImage,
    deleteMediaHandler,
    uploadVendorPortalImage,
    uploadCustomerPortalImage,
} from "../../controllers/media/mediaController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";
import { vendorPortalAuth } from "../../middleware/vendorPortal/vendorPortalAuthMiddleware.js";
import { portalAuth } from "../../middleware/portal/portalAuthMiddleware.js";

const router = express.Router();

// Multer configuration for memory storage
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.'), false);
        }
    },
});

// ============================================
// COMPANY ENDPOINTS (Requires auth)
// ============================================

// Company Logo
router.post(
    "/company/logo",
    unifiedAuth,
    tenantAuth,
    requirePermission("company", "edit"),
    upload.single("logo"),
    uploadCompanyLogoHandler
);

// Company Banner
router.post(
    "/company/banner",
    unifiedAuth,
    tenantAuth,
    requirePermission("company", "edit"),
    upload.single("banner"),
    uploadCompanyBannerHandler
);

// Vendor Image
router.post(
    "/vendor/:id/image",
    unifiedAuth,
    tenantAuth,
    requirePermission("vendor", "edit"),
    upload.single("image"),
    uploadVendorImage
);

// Customer Image
router.post(
    "/customer/:id/image",
    unifiedAuth,
    tenantAuth,
    requirePermission("customer", "edit"),
    upload.single("image"),
    uploadCustomerImage
);

// Employee Image
router.post(
    "/employee/:id/image",
    unifiedAuth,
    tenantAuth,
    requirePermission("employee", "edit"),
    upload.single("image"),
    uploadEmployeeImage
);

// Delete Media
router.delete(
    "/delete",
    unifiedAuth,
    tenantAuth,
    deleteMediaHandler
);

// ============================================
// VENDOR PORTAL ENDPOINTS
// ============================================

router.post(
    "/vendor-portal/profile-image",
    vendorPortalAuth,
    upload.single("image"),
    uploadVendorPortalImage
);

// ============================================
// CUSTOMER PORTAL ENDPOINTS
// ============================================

router.post(
    "/customer-portal/profile-image",
    portalAuth,
    upload.single("image"),
    uploadCustomerPortalImage
);

export default router;
