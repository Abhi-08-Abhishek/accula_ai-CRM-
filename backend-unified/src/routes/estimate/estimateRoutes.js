// routes/estimate/estimateRoutes.js
import express from "express";
import {
    createEstimate,
    getAllEstimates,
    getEstimateById,
    updateEstimate,
    deleteEstimate,
    convertToInvoice,
    downloadEstimatePDF,
    verifyEstimate,
    convertToSalesOrder
} from "../../controllers/estimate/estimateController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

import {
    estimateCreationLimiter,
    estimateConversionLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();
router.use(tenantAuth);

// CRUD
router.get("/estimate", requireAnyPermission("estimate"), getAllEstimates);

router.post("/estimate/create",
    estimateCreationLimiter,              // Rate limiting: 10 req/min
    requirePermission("estimate", "create"),
    createEstimate
);

router.get("/estimate/:id", requirePermission("estimate", "view"), getEstimateById);

router.put("/estimate/:id",
    requirePermission("estimate", "edit"),
    updateEstimate
);

router.delete("/estimate/:id", requirePermission("estimate", "delete"), deleteEstimate);
// Convert to Invoice
router.post("/estimate/:id/convert",
    estimateConversionLimiter,             // Rate limiting: 30 req/min
    requirePermission("estimate", "edit"),
    convertToInvoice
);

router.get("/estimate/:id/pdf",
    requirePermission("estimate", "view"),
    downloadEstimatePDF
);

// SOP Transitions
router.put("/estimate/:id/verify",
    requirePermission("estimate", "edit"),
    verifyEstimate
);

router.post("/estimate/:id/convert-to-so",
    requirePermission("estimate", "edit"),
    convertToSalesOrder
);

export default router;
