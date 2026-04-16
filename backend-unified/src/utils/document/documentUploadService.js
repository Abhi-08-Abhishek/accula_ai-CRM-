// utils/document/documentUploadService.js - Enterprise Document Upload Service for Multi-Tenant SaaS
import {
    S3Client,
    PutObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createLogger } from "../../common/middleware/logger.js";
import crypto from "crypto";

const logger = createLogger("DocumentUploadService");

/**
 * Safely decode URI components
 */
function safeDecode(str) {
    if (!str) return str;
    try {
        return decodeURIComponent(str);
    } catch (e) {
        return str;
    }
}

/**
 * Extract S3 key from URL or return the key if already a key
 */
export function extractS3Key(input) {
    if (!input) return null;

    if (input.startsWith("http")) {
        try {
            const url = new URL(input);
            const pathname = url.pathname;

            let key;
            // If the bucket name is in the path
            if (pathname.includes(`/${process.env.S3_BUCKET_NAME}/`)) {
                key = pathname.split(`/${process.env.S3_BUCKET_NAME}/`)[1];
            } else {
                key = pathname.substring(1);
            }
            return safeDecode(key);
        } catch (e) {
            return safeDecode(input);
        }
    }

    return safeDecode(input);
}

// Initialize S3 Client
const s3 = new S3Client({
    region: process.env.AWS_REGION || "ap-south-1",
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME;

// Document Configuration
const CONFIG = {
    maxFileSize: 10 * 1024 * 1024, // 10MB for documents
    allowedMimeTypes: {
        documents: [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ],
        images: ['image/jpeg', 'image/png', 'image/webp'],
    },
    documentTypes: [
        'invoice', 'receipt', 'contract', 'certificate',
        'gst_certificate', 'pan_card', 'bank_statement',
        'msme_certificate', 'insurance', 'license', 'other'
    ],
};

/**
 * Generate unique document reference ID
 */
export const generateDocumentRef = () => {
    const timestamp = Date.now().toString(36);
    const random = crypto.randomBytes(4).toString('hex');
    return `DOC-${timestamp}-${random}`.toUpperCase();
};

/**
 * Validate document file
 */
export const validateDocument = (file, options = {}) => {
    const errors = [];
    const { maxSize = CONFIG.maxFileSize, allowedTypes = null } = options;

    if (!file) {
        errors.push("No file provided");
        return { valid: false, errors };
    }

    if (file.size > maxSize) {
        errors.push(`File size exceeds ${maxSize / (1024 * 1024)}MB limit`);
    }

    const allAllowed = allowedTypes || [...CONFIG.allowedMimeTypes.documents, ...CONFIG.allowedMimeTypes.images];
    if (!allAllowed.includes(file.mimetype)) {
        errors.push(`Invalid file type. Allowed: PDF, Word, Excel, Images`);
    }

    return { valid: errors.length === 0, errors };
};

/**
 * Generate S3 key for documents with multi-tenant structure
 * Structure: documents/{companyId}/{entityType}/{entityId}/{year}/{month}/{filename}
 */
export const generateDocumentKey = (companyId, entityType, entityId, originalFilename) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const timestamp = now.getTime();
    const ext = originalFilename.split('.').pop() || 'file';
    const sanitizedName = originalFilename.replace(/[^a-zA-Z0-9.-]/g, '_').slice(0, 50);

    return `documents/${companyId}/${entityType}/${entityId}/${year}/${month}/${timestamp}-${sanitizedName}`;
};

/**
 * Calculate file hash for integrity verification
 */
export const calculateFileHash = (buffer) => {
    return crypto.createHash('sha256').update(buffer).digest('hex');
};

/**
 * Upload document to S3 with full metadata for audit
 */
export const uploadDocument = async (buffer, options = {}) => {
    const {
        companyId,
        entityType, // 'vendor', 'customer', 'employee'
        entityId,
        uploadedBy, // user/vendor/customer ID
        uploadedByType, // 'vendor', 'employee', 'customer'
        originalFilename = 'document.pdf',
        contentType = 'application/pdf',
        documentType = 'other', // invoice, receipt, contract, etc.
        description = null,
        purchaseOrderId = null,
        invoiceId = null,
        tags = [],
        expiryDate = null,
    } = options;

    try {
        if (!companyId || !entityType || !entityId) {
            throw new Error("Missing required fields: companyId, entityType, entityId");
        }

        const documentRef = generateDocumentRef();
        const key = generateDocumentKey(companyId, entityType, entityId, originalFilename);
        const fileHash = calculateFileHash(buffer);
        const uploadedAt = new Date().toISOString();

        // S3 metadata for audit trail
        const metadata = {
            'x-amz-meta-company-id': companyId,
            'x-amz-meta-entity-type': entityType,
            'x-amz-meta-entity-id': entityId,
            'x-amz-meta-document-ref': documentRef,
            'x-amz-meta-document-type': documentType,
            'x-amz-meta-uploaded-by': uploadedBy,
            'x-amz-meta-uploaded-by-type': uploadedByType,
            'x-amz-meta-uploaded-at': uploadedAt,
            'x-amz-meta-file-hash': fileHash,
            'x-amz-meta-original-filename': encodeURIComponent(originalFilename),
        };

        // Add optional metadata
        if (purchaseOrderId) metadata['x-amz-meta-purchase-order-id'] = purchaseOrderId;
        if (invoiceId) metadata['x-amz-meta-invoice-id'] = invoiceId;
        if (expiryDate) metadata['x-amz-meta-expiry-date'] = expiryDate;
        if (tags.length > 0) metadata['x-amz-meta-tags'] = tags.join(',');

        const command = new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: buffer,
            ContentType: contentType,
            ContentLength: buffer.length,
            CacheControl: 'private, max-age=86400', // 1 day, private
            Metadata: metadata,
            // Server-side encryption
            ServerSideEncryption: 'AES256',
        });

        await s3.send(command);

        logger.info(`Document uploaded: ${documentRef} | ${entityType}/${entityId} | ${documentType}`);

        return {
            success: true,
            documentRef,
            url: key, // Return the key as 'url' for database storage
            key,
            fileHash,
            size: buffer.length,
            contentType,
            uploadedAt,
            metadata: {
                companyId,
                entityType,
                entityId,
                documentType,
                uploadedBy,
                uploadedByType,
                originalFilename,
            },
        };
    } catch (error) {
        logger.error("Document upload failed:", error);
        throw new Error(`Document upload failed: ${error.message}`);
    }
};

/**
 * Delete document from S3
 */
export const deleteDocument = async (fileUrl) => {
    try {
        if (!fileUrl) {
            return { success: false, message: "No file URL provided" };
        }

        const key = extractS3Key(fileUrl);
        if (!key) {
            logger.warn("Invalid S3 URL/Key format:", fileUrl);
            return { success: false, message: "Invalid S3 identifier" };
        }

        const command = new DeleteObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
        });

        await s3.send(command);
        logger.info(`Document deleted: ${key}`);

        return { success: true, message: "Document deleted successfully" };
    } catch (error) {
        logger.warn("Failed to delete document:", error.message);
        return { success: false, message: error.message };
    }
};

/**
 * Generate pre-signed URL for secure document access
 * Used for private/sensitive documents
 * @param {string} fileUrl - S3 key or full URL
 * @param {number} expiresIn - Expiration in seconds
 * @param {object} options - Options: { download: boolean, filename: string }
 */
export const getDocumentPresignedUrl = async (fileUrl, expiresIn = 3600, options = {}) => {
    try {
        const key = extractS3Key(fileUrl);
        if (!key) return fileUrl;

        const getObjectParams = {
            Bucket: BUCKET_NAME,
            Key: key,
        };

        // Add ResponseContentDisposition for forced downloads
        if (options.download) {
            const filename = options.filename || key.split('/').pop().split('-').slice(1).join('-');
            getObjectParams.ResponseContentDisposition = `attachment; filename="${encodeURIComponent(filename)}"`;
        }

        const command = new GetObjectCommand(getObjectParams);

        return await getSignedUrl(s3, command, { expiresIn });
    } catch (error) {
        logger.error("Error generating pre-signed URL:", error);
        return fileUrl;
    }
};

/**
 * Check if document exists in S3
 */
export const documentExists = async (fileUrl) => {
    try {
        const key = extractS3Key(fileUrl);
        if (!key) return false;

        const command = new HeadObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
        });

        await s3.send(command);
        return true;
    } catch (error) {
        return false;
    }
};

/**
 * Get document metadata from S3
 */
export const getDocumentMetadata = async (fileUrl) => {
    try {
        const key = extractS3Key(fileUrl);
        if (!key) return null;

        const command = new HeadObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
        });

        const response = await s3.send(command);
        return {
            contentType: response.ContentType,
            contentLength: response.ContentLength,
            lastModified: response.LastModified,
            metadata: response.Metadata,
        };
    } catch (error) {
        logger.error("Error getting document metadata:", error);
        return null;
    }
};

/**
 * Bulk delete documents
 */
export const bulkDeleteDocuments = async (fileUrls) => {
    const results = [];
    for (const url of fileUrls) {
        const result = await deleteDocument(url);
        results.push({ url, ...result });
    }
    return results;
};

export default {
    uploadDocument,
    deleteDocument,
    getDocumentPresignedUrl,
    validateDocument,
    generateDocumentRef,
    calculateFileHash,
    documentExists,
    getDocumentMetadata,
    bulkDeleteDocuments,
    CONFIG,
};
