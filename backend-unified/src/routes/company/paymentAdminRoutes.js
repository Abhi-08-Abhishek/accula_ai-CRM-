import express from "express";
import {
    getAllPayments,
    getPaymentStats,
    approvePayment,
    rejectPayment
} from "../../controllers/company/paymentAdminController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

// Auth first
router.use(tenantAuth);

// Get payment stats
router.get("/stats", requirePermission("payment", "view"), getPaymentStats);

// Get all payments
router.get("/", requirePermission("payment", "view"), getAllPayments);

// Approve payment
router.post("/:id/approve", requirePermission("payment", "edit"), approvePayment);

// Reject payment
router.post("/:id/reject", requirePermission("payment", "edit"), rejectPayment);

export default router;
