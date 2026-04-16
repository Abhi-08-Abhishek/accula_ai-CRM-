import express from 'express';
import bulkOpsController from '../../controllers/invoice/bulkOperationsController.js';
import { buildContext } from '../../middleware/invoice/permissionMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(buildContext);

// ============================================
// BULK OPERATIONS ROUTES
// ============================================

// Get summary of what operations can be performed
router.post('/summary', bulkOpsController.getBulkOperationSummary);

// Bulk export as ZIP
router.post('/export', bulkOpsController.bulkExportInvoices);

// Bulk update status
router.post('/update-status', bulkOpsController.bulkUpdateStatus);

// Bulk delete
router.post('/delete', bulkOpsController.bulkDeleteInvoices);

// Bulk send via email
router.post('/send', bulkOpsController.bulkSendInvoices);

export default router;
