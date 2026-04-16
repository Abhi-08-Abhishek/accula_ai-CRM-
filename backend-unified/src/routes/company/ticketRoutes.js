import express from "express";
import {
    getAllTickets,
    getTicketById,
    addStaffReply,
    updateTicketStatus,
    getTicketStats
} from "../../controllers/company/ticketAdminController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

// Auth first
router.use(tenantAuth);

// Get ticket stats
router.get("/stats", requirePermission("ticket", "view"), getTicketStats);

// Get all tickets
router.get("/", requirePermission("ticket", "view"), getAllTickets);

// Get ticket by ID
router.get("/:id", requirePermission("ticket", "view"), getTicketById);

// Add staff reply
router.post("/:id/reply", requirePermission("ticket", "edit"), addStaffReply);

// Update ticket status
router.patch("/:id/status", requirePermission("ticket", "edit"), updateTicketStatus);

export default router;
