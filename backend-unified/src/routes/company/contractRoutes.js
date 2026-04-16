// routes/company/contractRoutes.js - Admin Contract Management Routes
import express from "express";
import multer from "multer";
import {
    getContracts,
    getContractStats,
    getContractById,
    createContract,
    updateContract,
    deleteContract,
    sendForAcknowledgment,
    uploadContractDocument,
    activateContract,
    terminateContract,
    getContractDownloadUrl
} from "../../controllers/company/contractAdminController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

// Multer setup for document uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files are allowed for contracts'));
        }
    }
});

// Apply auth middleware
router.use(tenantAuth);

// ============================================
// CONTRACT MANAGEMENT ROUTES
// ============================================

// Stats endpoint (before :id routes)
router.get("/stats", requireAnyPermission("contract"), getContractStats);

// List all contracts
router.get("/", requireAnyPermission("contract"), getContracts);

// Create new contract
router.post("/", requirePermission("contract", "create"), createContract);

// Get single contract
router.get("/:id", requirePermission("contract", "view"), getContractById);

// Get contract download URL
router.get("/:id/download", requirePermission("contract", "view"), getContractDownloadUrl);

// Update contract
router.put("/:id", requirePermission("contract", "edit"), updateContract);

// Delete contract (draft only)
router.delete("/:id", requirePermission("contract", "delete"), deleteContract);

// Send for customer acknowledgment
router.post("/:id/send", requirePermission("contract", "edit"), sendForAcknowledgment);

// Upload contract document (PDF)
router.post("/:id/upload", requirePermission("contract", "edit"), upload.single("document"), uploadContractDocument);

// Activate acknowledged contract
router.post("/:id/activate", requirePermission("contract", "edit"), activateContract);

// Terminate contract
router.post("/:id/terminate", requirePermission("contract", "edit"), terminateContract);

export default router;
