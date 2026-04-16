// routes/billRoutes.js
import express from "express";
import {
    getAllBills,
    createBill,
    getBillById,
    updateBill,
    deleteBill,
    recordBillPayment,
    generatePaymentLink
} from "../../controllers/company/billController.js";

import billApprovalController from "../../controllers/company/billApprovalController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

import {
    billCreationLimiter,
    billPaymentLimiter,
    billApprovalLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();
router.use(tenantAuth);

// CRUD
router.get("/bill", requireAnyPermission("bill"), getAllBills);

router.post("/bill/create",
    billCreationLimiter,                     // Rate limiting: 5 req/min (stricter for financial compliance)
    requirePermission("bill", "create"),
    createBill
);

router.get("/bill/:id", requirePermission("bill", "view"), getBillById);

router.put("/bill/:id",
    requirePermission("bill", "edit"),
    updateBill
);

router.delete("/bill/:id", requirePermission("bill", "delete"), deleteBill);

// Payment
router.post("/bill/:id/payment",
    billPaymentLimiter,                       // Rate limiting: 10 req/min
    requirePermission("bill", "edit"),
    recordBillPayment
);

router.post("/bill/:id/generate-payment-link", requirePermission("bill", "edit"), generatePaymentLink);

// Bill Approval (Enterprise P2P - 3-Way Match)
router.get("/bills/pending", requirePermission("bill", "view"), billApprovalController.getPendingBills);

router.post("/bills/:id/process",
    billApprovalLimiter,                      // Rate limiting: 20 req/min
    requirePermission("bill", "edit"),
    billApprovalController.processVendorBill
);

router.post("/bills/:id/approve",
    billApprovalLimiter,                      // Rate limiting: 20 req/min
    requirePermission("bill", "edit"),
    billApprovalController.approveBillManually
);

router.post("/bills/:id/reject",
    billApprovalLimiter,                      // Rate limiting: 20 req/min
    requirePermission("bill", "edit"),
    billApprovalController.rejectBill
);

export default router;

