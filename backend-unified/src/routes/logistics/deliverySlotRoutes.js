import express from "express";
import {
    createDeliverySlot,
    getAllDeliverySlots,
    getAvailableSlots,
    getDeliverySlotById,
    updateDeliverySlot,
    toggleSlotStatus,
    deleteDeliverySlot,
    getSlotStats,
} from "../../controllers/logistics/deliverySlotController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Statistics (must come before :id route)
router.get("/stats", requirePermission("logistics", "read"), getSlotStats);

// Get available slots for a date (public for checkout)
router.get("/available", getAvailableSlots);

// CRUD routes
router.get("/", requirePermission("logistics", "read"), getAllDeliverySlots);
router.post("/", requirePermission("logistics", "create"), createDeliverySlot);
router.get("/:id", requirePermission("logistics", "read"), getDeliverySlotById);
router.put("/:id", requirePermission("logistics", "update"), updateDeliverySlot);
router.delete("/:id", requirePermission("logistics", "delete"), deleteDeliverySlot);

// Toggle active status
router.post("/:id/toggle", requirePermission("logistics", "update"), toggleSlotStatus);

export default router;
