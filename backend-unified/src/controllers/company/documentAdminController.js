import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";

const logger = createLogger("documentAdmin");

/**
 * Get all customer documents (admin view)
 */
export const getAllDocuments = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { status, customerId, documentType, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (customerId) where.customerId = customerId;
        if (documentType) where.documentType = documentType;

        const [documents, total] = await Promise.all([
            prisma.customerUploadedDocument.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    customer: { select: { id: true, name: true, email: true } }
                }
            }),
            prisma.customerUploadedDocument.count({ where })
        ]);

        res.json({
            success: true,
            documents,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        logger.error("Get all documents error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch documents", error: error.message });
    }
};

/**
 * Get document by ID with download URL
 */
export const getDocumentById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, companyId },
            include: {
                customer: { select: { id: true, name: true, email: true, phone: true } }
            }
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        // Generate presigned URL for download
        if (document.filePath) {
            document.downloadUrl = await getPresignedUrl(document.filePath);
        }

        res.json({ success: true, document });
    } catch (error) {
        logger.error("Get document error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch document", error: error.message });
    }
};

/**
 * Approve document
 */
export const approveDocument = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, companyId }
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        const updated = await prisma.customerUploadedDocument.update({
            where: { id },
            data: {
                status: 'Approved',
                reviewedBy: userId || employeeId,
                reviewedAt: new Date()
            }
        });

        res.json({ success: true, message: "Document approved", document: updated });
    } catch (error) {
        logger.error("Approve document error:", error);
        res.status(500).json({ success: false, message: "Failed to approve document", error: error.message });
    }
};

/**
 * Reject document with reason
 */
export const rejectDocument = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { reason } = req.body;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, companyId }
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        const updated = await prisma.customerUploadedDocument.update({
            where: { id },
            data: {
                status: 'Rejected',
                rejectionReason: reason || 'Document rejected by admin',
                reviewedBy: userId || employeeId,
                reviewedAt: new Date()
            }
        });

        res.json({ success: true, message: "Document rejected", document: updated });
    } catch (error) {
        logger.error("Reject document error:", error);
        res.status(500).json({ success: false, message: "Failed to reject document", error: error.message });
    }
};

/**
 * Get document download URL for admin
 */
export const getDocumentDownloadUrl = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, companyId }
        });

        if (!document) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        // Generate presigned URL for download with attachment disposition
        let downloadUrl = null;
        if (document.filePath) {
            downloadUrl = await getPresignedUrl(document.filePath, 3600, {
                download: true,
                filename: document.fileName
            });
        }

        res.json({ success: true, downloadUrl });
    } catch (error) {
        logger.error("Get document download url error:", error);
        res.status(500).json({ success: false, message: "Failed to generate download url", error: error.message });
    }
};

/**
 * Get document statistics by status
 */
export const getDocumentStats = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const stats = await prisma.customerUploadedDocument.groupBy({
            by: ['status'],
            where: { companyId },
            _count: true
        });

        // Convert to object { Status: count }
        const formattedStats = stats.reduce((acc, s) => {
            acc[s.status] = s._count;
            return acc;
        }, {});

        res.json({
            success: true,
            stats: formattedStats
        });
    } catch (error) {
        logger.error("Get document stats error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch document stats", error: error.message });
    }
};

export default {
    getAllDocuments,
    getDocumentById,
    approveDocument,
    rejectDocument,
    getDocumentStats,
    getDocumentDownloadUrl
};
