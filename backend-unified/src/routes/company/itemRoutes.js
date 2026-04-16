// item-service/routes/itemRoutes.js
import express from "express";
import {
  createItem,
  getAllItems,
  getItemById,
  updateItem,
  deleteItem,
  adjustStock,
  getLowStockItems,
  getInventorySummary
} from "../../controllers/company/itemController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

import {
  itemCreationLimiter,
  itemUpdateLimiter,
  stockAdjustmentLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();

// Auth
router.use(tenantAuth);

// Inventory Summary & Low Stock (before :id routes)
router.get("/inventory/summary", requireAnyPermission("product"), getInventorySummary);
router.get("/inventory/low-stock",
  requireAnyPermission("product"),
  getLowStockItems
);

// Product CRUD
router.post("/product/create",
  itemCreationLimiter,                      // Rate limiting: 30 req/min
  requirePermission("product", "create"),
  createItem
);

router.get("/product",
  requireAnyPermission("product"),
  getAllItems
);

router.get("/product/:id", requirePermission("product", "view"), getItemById);

router.put("/product/:id",
  itemUpdateLimiter,                        // Rate limiting: 50 req/min
  requirePermission("product", "edit"),
  updateItem
);

router.delete("/product/:id", requirePermission("product", "delete"), deleteItem);

// Stock Adjustments
router.post("/product/:id/adjust-stock",
  stockAdjustmentLimiter,                   // Rate limiting: 20 req/min (stricter for accuracy)
  requirePermission("product", "edit"),
  adjustStock
);

export default router;

