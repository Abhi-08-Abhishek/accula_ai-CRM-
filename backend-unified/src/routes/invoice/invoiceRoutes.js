import express from "express";
import {
  createInvoice,
  deleteInvoice,
  downloadInvoice,
  getAllInvoices,
  getInvoiceById,
  recordPayment,
  sendInvoiceToCustomer,
  updateInvoice
} from "../../controllers/invoice/invoiceController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";
import { checkInvoiceLimit } from "../../common/middleware/subscriptionMiddleware.js";

import {
  invoiceCreationLimiter,
  pdfDownloadLimiter,
  emailSendingLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Invoice CRUD routes with production middleware
router.post(
  "/create",
  requirePermission('invoice', 'create'),
  checkInvoiceLimit,
  invoiceCreationLimiter,
  createInvoice
);

router.get("/", requireAnyPermission('invoice'), getAllInvoices);

// Invoice detail routes with permission checks
router.get("/:id", requirePermission('invoice', 'view'), getInvoiceById);

router.put(
  "/:id",
  requirePermission('invoice', 'edit'),
  updateInvoice
);

router.delete("/:id", requirePermission('invoice', 'delete'), deleteInvoice);

router.post(
  "/:id/send",
  requirePermission('invoice', 'send'),
  emailSendingLimiter,
  sendInvoiceToCustomer
);

router.get(
  "/:id/download",
  requirePermission('invoice', 'download'),
  pdfDownloadLimiter,
  downloadInvoice
);

router.post(
  "/:id/payments",
  requirePermission('invoice', 'edit'),
  recordPayment
);

export default router;
