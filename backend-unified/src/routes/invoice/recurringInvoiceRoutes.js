import express from "express";
import {
    getAllRecurringInvoices,
    getRecurringInvoiceById,
    createRecurringInvoice,
    updateRecurringInvoice,
    deleteRecurringInvoice,
    toggleRecurringStatus,
    generateInvoiceNow
} from "../../controllers/invoice/recurringInvoiceController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

// Auth
router.use(tenantAuth);

// Get all recurring invoices
router.get("/recurring", requireAnyPermission("recurringInvoice"), getAllRecurringInvoices);

// Create recurring invoice
router.post("/recurring/create", requirePermission("recurringInvoice", "create"), createRecurringInvoice);

// Get single recurring invoice
router.get("/recurring/:id", requirePermission("recurringInvoice", "view"), getRecurringInvoiceById);

// Update recurring invoice
router.put("/recurring/:id", requirePermission("recurringInvoice", "edit"), updateRecurringInvoice);

// Delete recurring invoice
router.delete("/recurring/:id", requirePermission("recurringInvoice", "delete"), deleteRecurringInvoice);

// Pause/Resume recurring invoice
router.post("/recurring/:id/toggle", requirePermission("recurringInvoice", "edit"), toggleRecurringStatus);

// Generate invoice now (manual trigger)
router.post("/recurring/:id/generate", requirePermission("recurringInvoice", "create"), generateInvoiceNow);

export default router;
