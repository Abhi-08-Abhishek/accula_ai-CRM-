import express from "express";
import {
    bulkSendInvoices,
    bulkDeleteInvoices,
    bulkSendReminders,
    exportInvoicesToExcel,
    exportCustomersToExcel,
    exportTransactionsToExcel,
} from "../../controllers/export/bulkActionController.js";
import { buildContext, requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware
router.use(buildContext);

// ============================================
// BULK ACTIONS
// ============================================
router.post("/invoices/bulk/send", requirePermission("invoice", "edit"), bulkSendInvoices);
router.post("/invoices/bulk/delete", requirePermission("invoice", "delete"), bulkDeleteInvoices);
router.post("/invoices/bulk/remind", requirePermission("invoice", "edit"), bulkSendReminders);

// ============================================
// EXCEL EXPORT
// ============================================
router.get("/invoices", requirePermission("invoice", "view"), exportInvoicesToExcel);
router.get("/customers", requirePermission("customer", "view"), exportCustomersToExcel);
router.get("/transactions", requirePermission("transaction", "view"), exportTransactionsToExcel);

export default router;
