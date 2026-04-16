import express from "express";
import {
    getAllDocuments,
    getDocumentById,
    approveDocument,
    rejectDocument,
    getDocumentStats,
    getDocumentDownloadUrl
} from "../../controllers/company/documentAdminController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

// Auth first
router.use(tenantAuth);

// Get document stats
router.get("/stats", requirePermission("document", "view"), getDocumentStats);

// Get all documents
router.get("/", requirePermission("document", "view"), getAllDocuments);

// Get document by ID
router.get("/:id", requirePermission("document", "view"), getDocumentById);

// Approve document
router.post("/:id/approve", requirePermission("document", "edit"), approveDocument);

// Reject document
router.post("/:id/reject", requirePermission("document", "edit"), rejectDocument);

// Get document download URL
router.get("/:id/download", requirePermission("document", "view"), getDocumentDownloadUrl);

export default router;
