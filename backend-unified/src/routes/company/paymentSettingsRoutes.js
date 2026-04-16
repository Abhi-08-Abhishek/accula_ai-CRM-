/**
 * Payment Settings Routes
 * Handles notification settings and vendor payment restrictions
 */

import express from "express";
import {
    getPaymentSettings,
    updatePaymentSettings,
    getAllVendorRestrictions,
    updateVendorRestrictions
} from "../../controllers/company/paymentSettingsController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

router.use(tenantAuth);

// Payment Settings
router.get("/payment-settings", requirePermission("payment", "view"), getPaymentSettings);
router.put("/payment-settings", requirePermission("payment", "edit"), updatePaymentSettings);

// Vendor Payment Restrictions
router.get("/vendor-payment-restrictions", requirePermission("vendor", "view"), getAllVendorRestrictions);
router.put("/vendor-payment-restrictions/:vendorId", requirePermission("vendor", "edit"), updateVendorRestrictions);

export default router;
