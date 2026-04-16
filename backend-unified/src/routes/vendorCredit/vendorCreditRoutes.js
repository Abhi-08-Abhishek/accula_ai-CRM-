import express from "express";
import {
    createVendorCredit,
    getAllVendorCredits,
    getVendorCreditById,
    applyToVendorBill,
    voidVendorCredit,
    getVendorCreditSummary,
    downloadVendorCredit,
} from "../../controllers/vendorCredit/vendorCreditController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

import {
    vendorCreditCreationLimiter,
    vendorCreditApplyLimiter,
    vendorCreditVoidLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Vendor Credit CRUD routes
router.post("/",
    vendorCreditCreationLimiter,                // Rate limiting: 10 req/min (stricter for financial docs)
    requirePermission('vendorCredit', 'create'),
    createVendorCredit
);

router.get("/",
    requireAnyPermission('vendorCredit'),
    getAllVendorCredits
);

router.get("/summary", requireAnyPermission('vendorCredit'), getVendorCreditSummary);

// Detail routes
router.get("/:id", requirePermission('vendorCredit', 'view'), getVendorCreditById);

router.post("/:id/apply",
    vendorCreditApplyLimiter,                   // Rate limiting: 5 req/min (very strict for financial accuracy)
    requirePermission('vendorCredit', 'edit'),
    applyToVendorBill
);

router.post("/:id/void",
    vendorCreditVoidLimiter,                    // Rate limiting: 10 req/min
    requirePermission('vendorCredit', 'delete'),
    voidVendorCredit
);

// Download vendor credit PDF
router.get("/download/:id", requirePermission('vendorCredit', 'view'), downloadVendorCredit);

export default router;

