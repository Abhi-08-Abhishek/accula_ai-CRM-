import express from "express";
import { getUnits, createUnit, updateUnit, deleteUnit } from "../../controllers/product/unitController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

// Apply tenant authentication to all unit routes
router.use(tenantAuth);

// Unit Routes
router.get("/", requirePermission("product", "view"), getUnits);
router.post("/", requirePermission("product", "create"), createUnit);
router.put("/:id", requirePermission("product", "edit"), updateUnit);
router.delete("/:id", requirePermission("product", "delete"), deleteUnit);

export default router;
