// routes/purchaseOrder/purchaseOrderRoutes.js
import express from "express";
import {
    createPurchaseOrder,
    getAllPurchaseOrders,
    getPayablePurchaseOrders,
    getPurchaseOrderById,
    updatePurchaseOrder,
    deletePurchaseOrder,
    sendToVendor,
    getPOComments,
    addPOComment,
    convertToBill
} from "../../controllers/purchaseOrder/purchaseOrderController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

import {
    purchaseOrderCreationLimiter,
    purchaseOrderSendLimiter,
    purchaseOrderConversionLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();
router.use(tenantAuth);

// CRUD
router.get("/purchase-order", requireAnyPermission("purchaseOrder"), getAllPurchaseOrders);
router.get("/purchase-order/payable", requireAnyPermission("purchaseOrder"), getPayablePurchaseOrders);

router.post("/purchase-order/create",
    purchaseOrderCreationLimiter,           // Rate limiting: 10 req/min
    requirePermission("purchaseOrder", "create"),
    createPurchaseOrder
);

router.get("/purchase-order/:id", requirePermission("purchaseOrder", "view"), getPurchaseOrderById);

router.put("/purchase-order/:id",
    requirePermission("purchaseOrder", "edit"),
    updatePurchaseOrder
);

router.delete("/purchase-order/:id", requirePermission("purchaseOrder", "delete"), deletePurchaseOrder);

// Enterprise P2P: Send PO to Vendor (with email notification)
router.post("/purchase-order/:id/send",
    purchaseOrderSendLimiter,                // Rate limiting: 20 req/min
    requirePermission("purchaseOrder", "edit"),
    sendToVendor
);

// Comments
router.get("/purchase-order/:id/comments", requirePermission("purchaseOrder", "view"), getPOComments);
router.post("/purchase-order/:id/comments", requirePermission("purchaseOrder", "edit"), addPOComment);

// Enterprise P2P: Convert PO to Bill (one-click conversion)
router.post("/purchase-order/:id/convert-to-bill",
    purchaseOrderConversionLimiter,          // Rate limiting: 30 req/min
    requirePermission("purchaseOrder", "edit"),
    convertToBill
);

export default router;
