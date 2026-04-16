import express from "express";
import {
    createGoodsReceipt,
    getAllGoodsReceipts,
    getGoodsReceiptById,
    getThreeWayMatch,
    markAsInspected,
} from "../../controllers/inventory/goodsReceiptController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Goods Receipt CRUD routes
router.post("/", requirePermission('goodsReceipt', 'create'), createGoodsReceipt);
router.get("/", requireAnyPermission('goodsReceipt'), getAllGoodsReceipts);

// Detail routes
router.get("/:id", requirePermission('goodsReceipt', 'view'), getGoodsReceiptById);
router.post("/:id/inspect", requirePermission('goodsReceipt', 'edit'), markAsInspected);

// 3-Way Matching
router.get("/match/:purchaseOrderId", requirePermission('goodsReceipt', 'view'), getThreeWayMatch);

export default router;
