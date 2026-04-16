// customer-service/routes/customerRoutes.js
import express from "express";
import {
  getAllCustomers,
  createCustomer,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  getCustomerSummary,
  getCustomerInvoices,
  getCustomerPayments,
  getCustomerStatement,
  getCustomerDocuments,
  downloadCustomerStatement,
  emailCustomerStatement
} from "../../controllers/company/customerController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

import {
  customerCreationLimiter,
  customerUpdateLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();

// Auth first
router.use(tenantAuth);

// Customer CRUD + permissions
router.get(
  "/customer",
  requireAnyPermission("customer"),
  getAllCustomers
);

router.post(
  "/customer/create",
  customerCreationLimiter,                    // Rate limiting: 20 req/min
  requirePermission("customer", "create"),
  createCustomer
);

router.get(
  "/customer/:id",
  requirePermission("customer", "view"),
  getCustomerById
);

router.put(
  "/customer/:id",
  customerUpdateLimiter,                      // Rate limiting: 30 req/min
  requirePermission("customer", "edit"),
  updateCustomer
);

router.delete(
  "/customer/:id",
  requirePermission("customer", "delete"),
  deleteCustomer
);

// Customer detail endpoints (Zoho-style)
router.get(
  "/customer/:id/summary",
  requirePermission("customer", "view"),
  getCustomerSummary
);

router.get(
  "/customer/:id/invoices",
  requirePermission("customer", "view"),
  getCustomerInvoices
);

router.get(
  "/customer/:id/payments",
  requirePermission("customer", "view"),
  getCustomerPayments
);

router.get(
  "/customer/:id/statement",
  requirePermission("customer", "view"),
  getCustomerStatement
);

router.get(
  "/customer/:id/documents",
  requirePermission("customer", "view"),
  getCustomerDocuments
);

router.get(
  "/customer/:id/statement/download",
  requirePermission("customer", "view"),
  downloadCustomerStatement
);

router.post(
  "/customer/:id/statement/email",
  requirePermission("customer", "view"),
  emailCustomerStatement
);

export default router;

