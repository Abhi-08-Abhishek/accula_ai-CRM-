// routes/vendorRoutes.js - Simplified
import express from "express";
import {
    getAllVendors,
    createVendor,
    getVendorById,
    updateVendor,
    deleteVendor,
    getVendorSummary,
    getVendorTransactions,
    getVendorPayments,
    getVendorStatement,
    downloadVendorStatement,
    emailVendorStatement
} from "../../controllers/company/vendorController.js";

import {
    getVendorDocuments,
    getVendorDocumentsByVendor,
    getDocumentDetails,
    approveDocument,
    rejectDocument,
    requestDocument,
    getDocumentDownloadUrl,
    getPendingDocumentsSummary
} from "../../controllers/company/vendorDocumentAdminController.js";

import {
    getContracts
} from "../../controllers/company/contractAdminController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

import {
    vendorCreationLimiter,
    vendorUpdateLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();

router.use(tenantAuth);

// ============================================
// VENDOR CRUD
// ============================================
router.get("/vendor", requireAnyPermission("vendor"), getAllVendors);

router.post("/vendor/create",
    vendorCreationLimiter,                    // Rate limiting: 20 req/min
    requirePermission("vendor", "create"),
    createVendor
);

router.get("/vendor/:id", requirePermission("vendor", "view"), getVendorById);

router.put("/vendor/:id",
    vendorUpdateLimiter,                      // Rate limiting: 30 req/min
    requirePermission("vendor", "edit"),
    updateVendor
);

router.delete("/vendor/:id", requirePermission("vendor", "delete"), deleteVendor);

// Detail endpoints
router.get("/vendor/:id/summary", requirePermission("vendor", "view"), getVendorSummary);
router.get("/vendor/:id/transactions", requirePermission("vendor", "view"), getVendorTransactions);
router.get("/vendor/:id/payments", requirePermission("vendor", "view"), getVendorPayments);
router.get("/vendor/:id/statement", requirePermission("vendor", "view"), getVendorStatement);
router.get("/vendor/:id/statement/download", requirePermission("vendor", "view"), downloadVendorStatement);
router.post("/vendor/:id/statement/email", requirePermission("vendor", "view"), emailVendorStatement);

// ============================================
// VENDOR DOCUMENTS
// ============================================
router.get("/vendor-documents", requirePermission("vendor", "view"), getVendorDocuments);
router.get("/vendor-documents/pending-summary", requirePermission("vendor", "view"), getPendingDocumentsSummary);
router.get("/vendor-documents/:id", requirePermission("vendor", "view"), getDocumentDetails);
router.get("/vendor-documents/:id/download", requirePermission("vendor", "view"), getDocumentDownloadUrl);
router.post("/vendor-documents/:id/approve", requirePermission("vendor", "edit"), approveDocument);
router.post("/vendor-documents/:id/reject", requirePermission("vendor", "edit"), rejectDocument);
router.post("/vendor-documents/request", requirePermission("vendor", "edit"), requestDocument);
router.get("/vendor/:id/documents", requirePermission("vendor", "view"), getVendorDocumentsByVendor);
router.get("/vendor/:id/contracts", requirePermission("vendor", "view"), getContracts);

// ============================================
// VENDOR PAYMENTS (Simplified - No Approval)
// ============================================
import {
    getAllVendorPayments,
    getVendorPaymentStats,
    getVendorPaymentDetails,
    createVendorPayment,
    cancelVendorPayment
} from "../../controllers/company/vendorPaymentAdminController.js";

router.get("/vendor-payments", requirePermission("vendor", "view"), getAllVendorPayments);
router.get("/vendor-payments/stats", requirePermission("vendor", "view"), getVendorPaymentStats);
router.get("/vendor-payments/:id", requirePermission("vendor", "view"), getVendorPaymentDetails);
router.post("/vendor-payments", requirePermission("vendor", "create"), createVendorPayment);
router.post("/vendor-payments/:id/cancel", requirePermission("vendor", "edit"), cancelVendorPayment);

// ============================================
// VENDOR BILL SUBMISSIONS
// ============================================
import {
    getBillSubmissions,
    getBillSubmissionStats,
    approveBillSubmission,
    rejectBillSubmission
} from "../../controllers/company/vendorBillAdminController.js";

router.get("/vendor-bill-submissions", requirePermission("vendor", "view"), getBillSubmissions);
router.get("/vendor-bill-submissions/stats", requirePermission("vendor", "view"), getBillSubmissionStats);
router.post("/vendor-bill-submissions/:id/approve", requirePermission("vendor", "edit"), approveBillSubmission);
router.post("/vendor-bill-submissions/:id/reject", requirePermission("vendor", "edit"), rejectBillSubmission);

export default router;
