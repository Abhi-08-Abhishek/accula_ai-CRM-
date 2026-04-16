// utils/media/mediaUploadService.js - Unified S3 Media Upload Service for Multi-Tenant SaaS
import {
    S3Client,
    PutObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createLogger } from "../../common/middleware/logger.js";
import sharp from "sharp";

const logger = createLogger("mediaUploadService");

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
            const host = url.hostname;
            const path = url.pathname.substring(1); // Remove leading slash

            let key;
            // Handle Virtual Hosted Style (bucket-name.s3.region.amazonaws.com/key)
            const virtualHostedMatch = host.match(/^(.+)\.s3[.-]/);
            if (virtualHostedMatch && !host.startsWith('s3.')) {
                key = path;
            } else {
                // Handle Path Style (s3.region.amazonaws.com/bucket-name/key)
                const bucketName = process.env.S3_BUCKET_NAME;
                if (path.startsWith(`${bucketName}/`)) {
                    key = path.substring(bucketName.length + 1);
                } else {
                    key = path;
                }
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


// Configuration
const CONFIG = {
    maxFileSize: 5 * 1024 * 1024, // 5MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    imageQuality: 80,
    thumbnailSize: { width: 150, height: 150 },
    profileSize: { width: 400, height: 400 },
};

/**
 * Validate image file
 */
export const validateImage = (file) => {
    const errors = [];

    if (!file) {
        errors.push("No file provided");
        return { valid: false, errors };
    }

    if (file.size > CONFIG.maxFileSize) {
        errors.push(`File size exceeds ${CONFIG.maxFileSize / (1024 * 1024)}MB limit`);
    }

    if (!CONFIG.allowedMimeTypes.includes(file.mimetype)) {
        errors.push(`Invalid file type. Allowed: ${CONFIG.allowedMimeTypes.join(', ')}`);
    }

    return { valid: errors.length === 0, errors };
};

/**
 * Process and optimize image
 */
export const processImage = async (buffer, options = {}) => {
    try {
        const { width = CONFIG.profileSize.width, height = CONFIG.profileSize.height, quality = CONFIG.imageQuality } = options;

        const processed = await sharp(buffer)
            .resize(width, height, { fit: 'cover', position: 'center' })
            .jpeg({ quality })
            .toBuffer();

        return processed;
    } catch (error) {
        logger.warn("Image processing failed, using original:", error.message);
        return buffer;
    }
};

/**
 * Generate S3 key for multi-tenant structure
 * Structure: media/{companyId}/{entityType}/{entityId}/{filename}
 */
export const generateS3Key = (companyId, entityType, entityId, filename) => {
    const timestamp = Date.now();
    const sanitizedFilename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
    return `media/${companyId}/${entityType}/${entityId}/${timestamp}-${sanitizedFilename}`;
};

/**
 * Upload media to S3
 */
export const uploadMedia = async (buffer, options = {}) => {
    const {
        companyId,
        entityType, // 'company', 'vendor', 'customer', 'employee'
        entityId,
        filename = 'image.jpg',
        contentType = 'image/jpeg',
        processOptions = {},
    } = options;

    try {
        if (!companyId || !entityType || !entityId) {
            throw new Error("Missing required fields: companyId, entityType, entityId");
        }

        // Process image if needed
        let processedBuffer = buffer;
        if (processOptions.resize !== false) {
            processedBuffer = await processImage(buffer, processOptions);
        }

        const key = generateS3Key(companyId, entityType, entityId, filename);

        const command = new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: processedBuffer,
            ContentType: contentType,
            ContentLength: processedBuffer.length,
            // Cache control for images
            CacheControl: 'max-age=31536000', // 1 year
            // Metadata for auditing
            Metadata: {
                companyId,
                entityType,
                entityId,
                uploadedAt: new Date().toISOString(),
            },
        });

        await s3.send(command);

        logger.info(`Media uploaded: ${key} for ${entityType}/${entityId}`);

        return {
            success: true,
            url: key, // Return key as url
            key,
            size: processedBuffer.length,
        };
    } catch (error) {
        logger.error("Media upload failed:", error);
        throw new Error(`Media upload failed: ${error.message}`);
    }
};

/**
 * Delete media from S3
 */
export const deleteMedia = async (fileUrl) => {
    try {
        if (!fileUrl) {
            logger.warn("No file URL provided for deletion");
            return { success: false, message: "No file URL provided" };
        }

        const key = extractS3Key(fileUrl);
        if (!key) {
            logger.warn("Invalid S3 identifier format:", fileUrl);
            return { success: false, message: "Invalid S3 identifier" };
        }

        const command = new DeleteObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
        });

        await s3.send(command);
        logger.info(`Media deleted: ${key}`);

        return { success: true, message: "Media deleted successfully" };
    } catch (error) {
        logger.warn("Failed to delete media:", error.message);
        return { success: false, message: error.message };
    }
};

/**
 * Generate pre-signed URL for private access
 * @param {string} fileUrl - S3 key or full URL
 * @param {number} expiresIn - Expiration in seconds
 * @param {object} options - Options: { download: boolean, filename: string }
 */
export const getPresignedUrl = async (fileUrl, expiresIn = 3600, options = {}) => {
    try {
        if (!fileUrl) return null;

        const key = extractS3Key(fileUrl);
        if (!key) {
            logger.warn(`[getPresignedUrl] Could not extract key from: ${fileUrl}`);
            return fileUrl;
        }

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

        const signedUrl = await getSignedUrl(s3, command, { expiresIn });
        return signedUrl;

    } catch (error) {
        logger.error("Error generating pre-signed URL:", error);
        return fileUrl;
    }
};

/**
 * Generate thumbnail
 */
export const generateThumbnail = async (buffer) => {
    try {
        return await sharp(buffer)
            .resize(CONFIG.thumbnailSize.width, CONFIG.thumbnailSize.height, {
                fit: 'cover',
                position: 'center'
            })
            .jpeg({ quality: 70 })
            .toBuffer();
    } catch (error) {
        logger.warn("Thumbnail generation failed:", error.message);
        return null;
    }
};

/**
 * Upload profile image with automatic processing
 */
export const uploadProfileImage = async (file, companyId, entityType, entityId) => {
    // Validate
    const validation = validateImage(file);
    if (!validation.valid) {
        throw new Error(validation.errors.join(', '));
    }

    // Upload main image
    const result = await uploadMedia(file.buffer, {
        companyId,
        entityType,
        entityId,
        filename: `profile-${entityId}.jpg`,
        contentType: 'image/jpeg',
        processOptions: {
            width: CONFIG.profileSize.width,
            height: CONFIG.profileSize.height,
            quality: CONFIG.imageQuality,
        },
    });

    return result;
};

/**
 * Upload company logo with automatic processing
 */
export const uploadCompanyLogo = async (file, companyId) => {
    // Validate
    const validation = validateImage(file);
    if (!validation.valid) {
        throw new Error(validation.errors.join(', '));
    }

    // Upload logo
    const result = await uploadMedia(file.buffer, {
        companyId,
        entityType: 'company',
        entityId: companyId,
        filename: `logo-${companyId}.png`,
        contentType: 'image/png',
        processOptions: {
            width: 500,
            height: 500,
            quality: 90,
        },
    });

    return result;
};

/**
 * Upload company banner with automatic processing
 */
export const uploadCompanyBanner = async (file, companyId) => {
    // Validate
    const validation = validateImage(file);
    if (!validation.valid) {
        throw new Error(validation.errors.join(', '));
    }

    // Upload banner
    const result = await uploadMedia(file.buffer, {
        companyId,
        entityType: 'company',
        entityId: companyId,
        filename: `banner-${companyId}.jpg`,
        contentType: 'image/jpeg',
        processOptions: {
            width: 1200,
            height: 300,
            quality: 90,
            fit: 'cover'
        },
    });

    return result;
};

export default {
    uploadMedia,
    deleteMedia,
    getPresignedUrl,
    uploadProfileImage,
    uploadCompanyLogo,
    uploadCompanyBanner,
    validateImage,
    processImage,
    generateThumbnail,
};
