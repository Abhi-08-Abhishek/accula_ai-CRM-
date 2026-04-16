// controllers/company/vendorDocumentAdminController.js
// Admin controller for managing vendor-uploaded documents
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import documentService from "../../utils/document/documentUploadService.js";
import { createAuditEntry } from "../admin/auditLogController.js";

const logger = createLogger("VendorDocumentAdminController");

// ============================================
// VENDOR DOCUMENT ADMIN CONTROLLER
// Company admins review vendor-uploaded documents
// ============================================

/**
 * Get all vendor documents for a company (with filters)
 */
export const getVendorDocuments = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const {
            vendorId,
            status,
            fileType,
            page = 1,
            limit = 20,
            sortBy = 'uploadedAt',
            sortOrder = 'desc'
        } = req.query;

        const where = { companyId };
        if (vendorId) where.vendorId = vendorId;
        if (status) where.status = status;
        if (fileType) where.fileType = fileType;

        const [documents, total] = await Promise.all([
            prisma.vendorUploadedDocument.findMany({
                where,
                orderBy: { [sortBy]: sortOrder },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    vendor: {
                        select: { id: true, name: true, email: true },
                    },
                    purchaseOrder: {
                        select: { id: true, poNumber: true },
                    },
                },
            }),
            prisma.vendorUploadedDocument.count({ where }),
        ]);

        // Get summary stats
        const stats = await prisma.vendorUploadedDocument.groupBy({
            by: ['status'],
            where: { companyId },
            _count: true,
        });

        res.json({
            success: true,
            documents,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
            stats: stats.reduce((acc, s) => ({ ...acc, [s.status]: s._count }), {}),
        });
    } catch (error) {
        logger.error("Error fetching vendor documents:", error);
        res.status(500).json({ success: false, message: "Failed to fetch vendor documents" });
    }
};

/**
 * Get documents for a specific vendor
 */
export const getVendorDocumentsByVendor = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { vendorId } = req.params;
        const { status, page = 1, limit = 20 } = req.query;

        const where = { companyId, vendorId };
        if (status) where.status = status;

        const [documents, total, vendor] = await Promise.all([
            prisma.vendorUploadedDocument.findMany({
                where,
                orderBy: { uploadedAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    purchaseOrder: {
                        select: { id: true, poNumber: true },
                    },
                },
            }),
            prisma.vendorUploadedDocument.count({ where }),
            prisma.vendor.findFirst({
                where: { id: vendorId, companyId },
                select: { id: true, name: true, email: true, phone: true },
            }),
        ]);

        if (!vendor) {
            return res.status(404).json({ success: false, message: "Vendor not found" });
        }

        res.json({
            success: true,
            vendor,
            documents,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (error) {
        logger.error("Error fetching vendor documents:", error);
        res.status(500).json({ success: false, message: "Failed to fetch vendor documents" });
    }
};

/**
 * Get single document details with secure URL
 */
export const getDocumentDetails = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const document = await prisma.vendorUploadedDocument.findFirst({
            where: { id, companyId },
            include: {
                vendor: {
                    select: { id: true, name: true, email: true },
                },
                purchaseOrder: {
                    select: { id: true, poNumber: true, totalAmount: true },
                },
            },
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        // Generate presigned URL for secure access
        const secureUrl = await documentService.getDocumentPresignedUrl(document.fileUrl, 3600);

        res.json({
            success: true,
            document: {
                ...document,
                secureUrl,
            },
        });
    } catch (error) {
        logger.error("Error fetching document details:", error);
        res.status(500).json({ success: false, message: "Failed to fetch document details" });
    }
};

/**
 * Approve a vendor document
 */
export const approveDocument = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { reviewNotes } = req.body;

        const document = await prisma.vendorUploadedDocument.findFirst({
            where: { id, companyId, status: 'Pending' },
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found or not pending" });
        }

        const updated = await prisma.vendorUploadedDocument.update({
            where: { id },
            data: {
                status: 'Approved',
                reviewedBy: userId || employeeId,
                reviewedAt: new Date(),
                reviewNotes: reviewNotes || null,
            },
        });

        // Notify vendor
        await prisma.vendorNotification.create({
            data: {
                vendorId: document.vendorId,
                companyId,
                type: 'GENERAL',
                title: 'Document Approved',
                message: `Your document "${document.fileName}" has been approved.`,
                referenceType: 'document',
                referenceId: id,
                actionUrl: '/vendor-portal/documents',
            },
        }).catch(() => { });

        // Log activity
        await createAuditEntry({
            companyId,
            resource: "document",
            resourceId: id,
            action: "approve",
            status: "success",
            metadata: {
                entityType: 'VendorDocument',
                fileName: document.fileName,
                performedBy: userId || employeeId,
                performedByType: employeeId ? 'employee' : 'admin',
            }
        });

        res.json({ success: true, message: 'Document approved', document: updated });
    } catch (error) {
        logger.error("Error approving document:", error);
        res.status(500).json({ success: false, message: "Failed to approve document" });
    }
};

/**
 * Reject a vendor document
 */
export const rejectDocument = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { reviewNotes, reason } = req.body;

        const effectiveReason = reason || reviewNotes;

        if (!effectiveReason) {
            return res.status(400).json({ success: false, message: "Review notes or reason are required for rejection" });
        }

        const document = await prisma.vendorUploadedDocument.findFirst({
            where: { id, companyId, status: 'Pending' },
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found or not pending" });
        }

        const updated = await prisma.vendorUploadedDocument.update({
            where: { id },
            data: {
                status: 'Rejected',
                reviewedBy: userId || employeeId,
                reviewedAt: new Date(),
                reviewNotes: effectiveReason,
            },
        });

        // Notify vendor
        await prisma.vendorNotification.create({
            data: {
                vendorId: document.vendorId,
                companyId,
                type: 'GENERAL',
                title: 'Document Rejected',
                message: `Your document "${document.fileName}" has been rejected. Reason: ${effectiveReason}`,
                referenceType: 'document',
                referenceId: id,
                actionUrl: '/vendor-portal/documents',
            },
        }).catch(() => { });

        // Log activity
        await createAuditEntry({
            companyId,
            resource: "document",
            resourceId: id,
            action: "reject",
            status: "success",
            metadata: {
                entityType: 'VendorDocument',
                fileName: document.fileName,
                reason: effectiveReason,
                performedBy: userId || employeeId,
                performedByType: employeeId ? 'employee' : 'admin',
            }
        });

        res.json({ success: true, message: 'Document rejected', document: updated });
    } catch (error) {
        logger.error("Error rejecting document:", error);
        res.status(500).json({ success: false, message: "Failed to reject document" });
    }
};

/**
 * Request a document from vendor
 */
export const requestDocument = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { vendorId, documentType, description, dueDate } = req.body;

        if (!vendorId || !documentType || !description) {
            return res.status(400).json({
                success: false,
                message: "vendorId, documentType, and description are required"
            });
        }

        // Verify vendor exists
        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId },
        });

        if (!vendor) {
            return res.status(404).json({ success: false, message: "Vendor not found" });
        }

        // Create notification for vendor to upload document
        await prisma.vendorNotification.create({
            data: {
                vendorId,
                companyId,
                type: 'GENERAL',
                title: 'Document Request',
                message: `Please upload: ${documentType}. ${description}${dueDate ? ` (Due: ${new Date(dueDate).toLocaleDateString()})` : ''}`,
                referenceType: 'document_request',
                actionUrl: '/vendor-portal/documents',
            },
        });

        res.json({
            success: true,
            message: 'Document request sent to vendor',
        });
    } catch (error) {
        logger.error("Error requesting document:", error);
        res.status(500).json({ success: false, message: "Failed to request document" });
    }
};

/**
 * Get document download URL
 */
export const getDocumentDownloadUrl = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const document = await prisma.vendorUploadedDocument.findFirst({
            where: { id, companyId },
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        // Generate presigned URL (15 minutes for download)
        const downloadUrl = await documentService.getDocumentPresignedUrl(document.fileUrl, 900);

        res.json({
            success: true,
            documentId: id,
            fileName: document.fileName,
            downloadUrl,
            expiresIn: 900,
        });
    } catch (error) {
        logger.error("Error generating download URL:", error);
        res.status(500).json({ success: false, message: "Failed to generate download URL" });
    }
};

/**
 * Get pending documents summary for dashboard
 */
export const getPendingDocumentsSummary = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const [pending, recentDocuments] = await Promise.all([
            prisma.vendorUploadedDocument.count({
                where: { companyId, status: 'Pending' },
            }),
            prisma.vendorUploadedDocument.findMany({
                where: { companyId, status: 'Pending' },
                orderBy: { uploadedAt: 'desc' },
                take: 5,
                include: {
                    vendor: {
                        select: { name: true },
                    },
                },
            }),
        ]);

        res.json({
            success: true,
            pendingCount: pending,
            recentPending: recentDocuments,
        });
    } catch (error) {
        logger.error("Error fetching pending summary:", error);
        res.status(500).json({ success: false, message: "Failed to fetch pending summary" });
    }
};
