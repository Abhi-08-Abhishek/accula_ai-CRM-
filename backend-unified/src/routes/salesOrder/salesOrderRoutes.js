import express from "express";
import {
    createSalesOrder,
    getAllSalesOrders,
    getSalesOrderById,
    updateSalesOrder,
    deleteSalesOrder,
    confirmSalesOrder,
    convertToInvoice,
    getSalesOrderSummary,
    downloadSalesOrderPDF
} from "../../controllers/salesOrder/salesOrderController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

import {
    salesOrderCreationLimiter,
    salesOrderConversionLimiter,
    salesOrderConfirmationLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Sales Order CRUD routes with permission checks
router.post("/",
    salesOrderCreationLimiter,              // Rate limiting: 10 req/min
    requirePermission('salesOrder', 'create'),
    createSalesOrder
);

router.get("/", requireAnyPermission('salesOrder'), getAllSalesOrders);
router.get("/summary", requireAnyPermission('salesOrder'), getSalesOrderSummary);

// Sales Order detail routes
router.get("/:id", requirePermission('salesOrder', 'view'), getSalesOrderById);

router.put("/:id",
    requirePermission('salesOrder', 'edit'),
    updateSalesOrder
);

router.delete("/:id", requirePermission('salesOrder', 'delete'), deleteSalesOrder);

// Workflow routes
router.post("/:id/confirm",
    salesOrderConfirmationLimiter,           // Rate limiting: 20 req/min
    requirePermission('salesOrder', 'edit'),
    confirmSalesOrder
);

router.post("/:id/convert-to-invoice",
    salesOrderConversionLimiter,             // Rate limiting: 30 req/min
    requirePermission('invoice', 'create'),
    convertToInvoice
);

router.get("/:id/pdf",
    requirePermission('salesOrder', 'view'),
    downloadSalesOrderPDF
);

export default router;

