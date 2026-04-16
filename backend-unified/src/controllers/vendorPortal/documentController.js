import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import documentService from "../../utils/document/documentUploadService.js";
import { notifyDocumentUploaded } from "../../services/notification/notificationEventEmitter.js";
import { createAuditEntry } from "../admin/auditLogController.js";

const logger = createLogger("VendorDocumentController");

// ============================================
// DOCUMENT UPLOAD CONTROLLER (S3 ENABLED)
// ============================================

/**
 * Upload a document to S3 with multi-tenant isolation
 */
export const uploadDocument = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { description, notes, fileType, purchaseOrderId, tags, expiryDate } = req.body;

        // Check if file was uploaded (using memory storage for S3)
        if (!req.file) {
            return res.status(400).json({ message: "No file uploaded" });
        }

        const file = req.file;

        // Validate document
        const validation = documentService.validateDocument(file, { maxSize: 10 * 1024 * 1024 });
        if (!validation.valid) {
            return res.status(400).json({ message: validation.errors.join(', ') });
        }

        // If purchaseOrderId provided, verify it belongs to this vendor
        if (purchaseOrderId) {
            const po = await prisma.purchaseOrder.findFirst({
                where: {
                    id: purchaseOrderId,
                    vendorId: vendorPortalAccess.vendorId,
                    companyId: vendorPortalAccess.companyId,
                },
            });

            if (!po) {
                return res.status(404).json({ message: "Purchase order not found" });
            }
        }

        // Parse tags if string
        let parsedTags = [];
        if (tags) {
            parsedTags = typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : tags;
        }

        // Upload to S3 with multi-tenant structure
        const uploadResult = await documentService.uploadDocument(file.buffer, {
            companyId: vendorPortalAccess.companyId,
            entityType: 'vendor',
            entityId: vendorPortalAccess.vendorId,
            uploadedBy: vendorPortalAccess.vendorId,
            uploadedByType: 'vendor',
            originalFilename: file.originalname,
            contentType: file.mimetype,
            documentType: fileType || 'invoice',
            description,
            purchaseOrderId,
            tags: parsedTags,
            expiryDate,
        });

        // Create document record with S3 URL and metadata
        const document = await prisma.vendorUploadedDocument.create({
            data: {
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
                fileName: file.originalname,
                fileUrl: uploadResult.url,
                fileType: fileType || "invoice",
                fileMimeType: file.mimetype,
                fileSize: file.size,
                description: description || null,
                notes: notes || null,
                purchaseOrderId: purchaseOrderId || null,
                status: "Pending",
                // Store S3 metadata for audit
                s3Key: uploadResult.key,
                documentRef: uploadResult.documentRef,
                fileHash: uploadResult.fileHash,
            },
        });

        // Create notification for vendor
        await prisma.vendorNotification.create({
            data: {
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
                type: "GENERAL",
                title: "Document Uploaded",
                message: `Your document "${file.originalname}" has been uploaded and is pending review.`,
                referenceType: "document",
                referenceId: document.id,
                actionUrl: "/vendor-portal/documents",
            },
        });

        // Trigger Internal Notification (Async)
        notifyDocumentUploaded({
            companyId: vendorPortalAccess.companyId,
            document: document,
            vendorName: vendorPortalAccess.vendorName || "Active Vendor"
        }).catch(err => logger.error("Document upload notification failed:", err));

        // Log audit entry
        await createAuditEntry({
            companyId: vendorPortalAccess.companyId,
            resource: "document",
            resourceId: document.id,
            action: "create",
            status: "success",
            metadata: {
                entityType: "VendorDocument",
                documentRef: uploadResult.documentRef,
                fileType,
                fileSize: file.size,
                purchaseOrderId,
                performedBy: vendorPortalAccess.vendorId,
                performedByType: "vendor",
            },
        });

        logger.info(`Document uploaded to S3: ${uploadResult.documentRef} by vendor ${vendorPortalAccess.vendorId}`);

        res.json({
            success: true,
            message: "Document uploaded successfully",
            document: {
                ...document,
                documentRef: uploadResult.documentRef,
            },
        });
    } catch (error) {
        logger.error("Error uploading document:", error);
        res.status(500).json({ message: "Failed to upload document" });
    }
};

/**
 * Get all documents uploaded by vendor with pagination
 */
export const getVendorDocuments = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { status, fileType, page = 1, limit = 20, sortBy = 'uploadedAt', sortOrder = 'desc' } = req.query;

        const where = {
            vendorId: vendorPortalAccess.vendorId,
            companyId: vendorPortalAccess.companyId,
        };

        if (status) where.status = status;
        if (fileType) where.fileType = fileType;

        const orderBy = { [sortBy]: sortOrder };

        const [documents, total] = await Promise.all([
            prisma.vendorUploadedDocument.findMany({
                where,
                orderBy,
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    purchaseOrder: {
                        select: { id: true, poNumber: true },
                    },
                },
            }),
            prisma.vendorUploadedDocument.count({ where }),
        ]);

        // Get document summary stats
        const stats = await prisma.vendorUploadedDocument.groupBy({
            by: ['status'],
            where: {
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
            },
            _count: true,
        });

        // Generate presigned URLs for all documents
        const documentsWithUrls = await Promise.all(
            documents.map(async (doc) => {
                const downloadUrl = await documentService.getDocumentPresignedUrl(doc.fileUrl, 3600);
                return { ...doc, downloadUrl };
            })
        );

        res.json({
            documents: documentsWithUrls,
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
        res.status(500).json({ message: "Failed to fetch documents" });
    }
};

/**
 * Get single document details with secure presigned URL
 */
export const getDocumentDetails = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { id } = req.params;

        const document = await prisma.vendorUploadedDocument.findFirst({
            where: {
                id,
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
            },
            include: {
                purchaseOrder: {
                    select: { id: true, poNumber: true, totalAmount: true },
                },
            },
        });

        if (!document) {
            return res.status(404).json({ message: "Document not found" });
        }

        // Generate presigned URL for secure access (1 hour)
        const secureUrl = await documentService.getDocumentPresignedUrl(document.fileUrl, 3600);

        res.json({
            document: {
                ...document,
                secureUrl, // Use this for download/view
            },
        });
    } catch (error) {
        logger.error("Error fetching document details:", error);
        res.status(500).json({ message: "Failed to fetch document details" });
    }
};

/**
 * Delete an uploaded document (only if pending)
 */
export const deleteDocument = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { id } = req.params;

        const document = await prisma.vendorUploadedDocument.findFirst({
            where: {
                id,
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
            },
        });

        if (!document) {
            return res.status(404).json({ message: "Document not found" });
        }

        // Only allow deletion of pending documents
        if (document.status !== "Pending") {
            return res.status(400).json({
                message: "Only pending documents can be deleted"
            });
        }

        // Delete from S3
        await documentService.deleteDocument(document.fileUrl);

        // Delete the record
        await prisma.vendorUploadedDocument.delete({ where: { id } });

        // Log audit entry
        await createAuditEntry({
            companyId: vendorPortalAccess.companyId,
            resource: "document",
            resourceId: id,
            action: "delete",
            status: "success",
            metadata: {
                entityType: "VendorDocument",
                fileName: document.fileName,
                performedBy: vendorPortalAccess.vendorId,
                performedByType: "vendor",
            }
        });

        logger.info(`Document deleted from S3 by vendor ${vendorPortalAccess.vendorId}: ${document.fileName}`);

        res.json({
            success: true,
            message: "Document deleted successfully",
        });
    } catch (error) {
        logger.error("Error deleting document:", error);
        res.status(500).json({ message: "Failed to delete document" });
    }
};

/**
 * Get presigned download URL for a document
 */
export const getDocumentDownloadUrl = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { id } = req.params;

        const document = await prisma.vendorUploadedDocument.findFirst({
            where: {
                id,
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
            },
        });

        if (!document) {
            return res.status(404).json({ message: "Document not found" });
        }

        // Generate presigned URL (15 minutes for download) with attachment disposition
        const downloadUrl = await documentService.getDocumentPresignedUrl(document.fileUrl, 900, {
            download: true,
            filename: document.fileName
        });

        res.json({
            documentId: id,
            fileName: document.fileName,
            downloadUrl,
            expiresIn: 900, // seconds
        });
    } catch (error) {
        logger.error("Error generating download URL:", error);
        res.status(500).json({ message: "Failed to generate download URL" });
    }
};
