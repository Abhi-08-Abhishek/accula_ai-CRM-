import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { uploadToS3, deleteFromS3, getPresignedUrl, isS3Configured } from "../../common/services/s3Service.js";

const logger = createLogger("customerPortalDocument");


export const getUploadUrl = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { fileName, fileType, documentType } = req.body;

        if (!fileName || !fileType) {
            return res.status(400).json({
                success: false,
                message: "fileName and fileType are required"
            });
        }

        // Validate file type
        const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (!allowedTypes.includes(fileType)) {
            return res.status(400).json({
                success: false,
                message: "Only PDF, JPG, and PNG files are allowed"
            });
        }

        if (!isS3Configured()) {
            return res.status(503).json({
                success: false,
                message: "S3 storage is not configured"
            });
        }

        // Sanitize filename to prevent encoding issues
        const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
        const key = `customer-documents/${companyId}/${customerId}/${Date.now()}-${sanitizedFileName}`;

        // Create document record with pending status
        const document = await prisma.customerUploadedDocument.create({
            data: {
                customerId,
                companyId,
                fileName,
                fileType,
                fileSize: 0, // Will be updated after upload
                filePath: key,
                documentType: documentType || 'Other',
                status: 'Pending'
            }
        });

        // Generate pre-signed URL for upload
        const { PutObjectCommand } = await import("@aws-sdk/client-s3");
        const { S3Client } = await import("@aws-sdk/client-s3");
        const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");

        const s3Client = new S3Client({
            region: process.env.AWS_REGION || "ap-south-1",
            credentials: {
                accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
            },
        });

        const command = new PutObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
            ContentType: fileType,
        });

        const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5 minutes

        res.json({
            success: true,
            documentId: document.id,
            uploadUrl,
            key,
            expiresIn: 300
        });
    } catch (error) {
        logger.error("Get upload URL error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to generate upload URL",
            error: error.message
        });
    }
};


export const confirmUpload = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;
        const { fileSize, notes } = req.body;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, customerId, companyId }
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        // Update document with file size and notes
        const updated = await prisma.customerUploadedDocument.update({
            where: { id },
            data: {
                fileSize: fileSize || 0,
                notes: notes || null
            }
        });

        res.json({
            success: true,
            message: "Upload confirmed",
            document: updated
        });
    } catch (error) {
        logger.error("Confirm upload error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to confirm upload",
            error: error.message
        });
    }
};


export const getDocuments = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { status, documentType, page = 1, limit = 20 } = req.query;

        const where = { customerId, companyId };
        if (status) where.status = status;
        if (documentType) where.documentType = documentType;

        const [documents, total] = await Promise.all([
            prisma.customerUploadedDocument.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit)
            }),
            prisma.customerUploadedDocument.count({ where })
        ]);

        // Add pre-signed download URLs
        const documentsWithUrls = await Promise.all(
            documents.map(async (doc) => {
                let downloadUrl = null;
                if (doc.filePath && isS3Configured()) {
                    downloadUrl = await getPresignedUrl(doc.filePath, 3600); // 1 hour
                }
                return { ...doc, downloadUrl };
            })
        );

        res.json({
            success: true,
            documents: documentsWithUrls,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        logger.error("Get documents error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch documents",
            error: error.message
        });
    }
};


export const getDocumentById = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, customerId, companyId }
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        // Generate pre-signed download URL
        let downloadUrl = null;
        if (document.filePath && isS3Configured()) {
            downloadUrl = await getPresignedUrl(document.filePath, 3600);
        }

        res.json({
            success: true,
            document: { ...document, downloadUrl }
        });
    } catch (error) {
        logger.error("Get document error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch document",
            error: error.message
        });
    }
};


export const deleteDocument = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, customerId, companyId }
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        if (document.status !== 'Pending') {
            return res.status(400).json({
                success: false,
                message: "Can only delete pending documents"
            });
        }

        // Delete from S3
        if (document.filePath && isS3Configured()) {
            try {
                await deleteFromS3(document.filePath);
            } catch (e) {
                logger.warn("Failed to delete from S3:", e.message);
            }
        }

        await prisma.customerUploadedDocument.delete({ where: { id } });

        res.json({
            success: true,
            message: "Document deleted successfully"
        });
    } catch (error) {
        logger.error("Delete document error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to delete document",
            error: error.message
        });
    }
};

// Legacy upload handler for backward compatibility (multer-based)
export const uploadDocument = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { documentType, notes } = req.body;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No file uploaded"
            });
        }

        const file = req.file;

        // Upload to S3
        let filePath = null;
        if (isS3Configured()) {
            filePath = await uploadToS3(
                file.buffer,
                file.originalname,
                `customer-documents/${companyId}/${customerId}`,
                file.mimetype
            );
        }

        if (!filePath) {
            return res.status(503).json({
                success: false,
                message: "S3 storage is not configured"
            });
        }

        const document = await prisma.customerUploadedDocument.create({
            data: {
                customerId,
                companyId,
                fileName: file.originalname,
                fileType: file.mimetype,
                fileSize: file.size,
                filePath,
                documentType: documentType || 'Other',
                notes: notes || null
            }
        });

        res.status(201).json({
            success: true,
            message: "Document uploaded successfully",
            document
        });
    } catch (error) {
        logger.error("Upload document error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to upload document",
            error: error.message
        });
    }
};

export const getDocumentDownloadUrl = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const document = await prisma.customerUploadedDocument.findFirst({
            where: { id, customerId, companyId }
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        // Generate pre-signed download URL with attachment disposition
        let downloadUrl = null;
        if (document.filePath && isS3Configured()) {
            downloadUrl = await getPresignedUrl(document.filePath, 900, {
                download: true,
                filename: document.fileName
            });
        }

        res.json({
            success: true,
            downloadUrl,
            expiresIn: 900
        });
    } catch (error) {
        logger.error("Get document download URL error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch download URL",
            error: error.message
        });
    }
};
