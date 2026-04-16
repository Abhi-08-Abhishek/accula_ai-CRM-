
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createLogger } from "../middleware/logger.js";

const logger = createLogger("s3Service");

// Initialize S3 client
const s3Client = new S3Client({
    region: process.env.AWS_REGION || "ap-south-1",
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME;

/**
 * Check if S3 is configured
 */
export function isS3Configured() {
    return !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && BUCKET_NAME);
}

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
export function extractKey(input) {
    if (!input) return null;

    // If it's a full URL
    if (input.startsWith("http")) {
        try {
            const url = new URL(input);
            const pathname = url.pathname;

            let key;
            if (pathname.startsWith(`/${BUCKET_NAME}/`)) {
                key = pathname.substring(BUCKET_NAME.length + 2);
            } else {
                key = pathname.substring(1);
            }
            return safeDecode(key);
        } catch (e) {
            logger.error("Failed to parse S3 URL:", e.message);
            return safeDecode(input);
        }
    }

    return safeDecode(input);
}

/**
 * Upload a buffer to S3
 * @param {Buffer} buffer - File buffer
 * @param {string} fileName - File name
 * @param {string} folder - S3 folder (invoices, reports, etc.)
 * @param {string} contentType - MIME type
 * @returns {Promise<string>} - Public URL
 */
export async function uploadToS3(buffer, fileName, folder = "uploads", contentType = "application/pdf") {
    if (!isS3Configured()) {
        logger.warn("S3 not configured, skipping upload");
        return null;
    }

    const key = `${folder}/${Date.now()}-${safeDecode(fileName)}`;

    const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: buffer,
        ContentType: contentType,
    });

    await s3Client.send(command);

    logger.info(`Uploaded to S3: ${key}`);

    return key; // Return the key instead of a full URL
}

/**
 * Delete a file from S3
 * @param {string} key - S3 key or full URL
 */
export async function deleteFromS3(inputKey) {
    if (!isS3Configured()) {
        return false;
    }

    const key = extractKey(inputKey);

    const command = new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
    });

    await s3Client.send(command);
    logger.info(`Deleted from S3: ${key}`);

    return true;
}

/**
 * Generate a pre-signed URL for an S3 object
 * @param {string} inputKey - S3 key or full URL
 * @param {number} expiresIn - Expiration in seconds
 * @param {object} options - Options: { download: boolean, filename: string }
 */
export async function getPresignedUrl(inputKey, expiresIn = 3600, options = {}) {
    if (!isS3Configured()) {
        return null;
    }

    const key = extractKey(inputKey);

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

    return await getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Upload invoice PDF
 */
export async function uploadInvoicePDF(buffer, invoiceNumber) {
    return uploadToS3(buffer, `${invoiceNumber}.pdf`, "invoices", "application/pdf");
}

/**
 * Upload report PDF
 */
export async function uploadReportPDF(buffer, reportName) {
    const safeFileName = reportName.replace(/[^\w\-_.]+/g, '');
    return uploadToS3(buffer, `${safeFileName}-${Date.now()}.pdf`, "reports", "application/pdf");
}

/**
 * Upload generic file
 */
export async function uploadFile(buffer, fileName, folder, contentType) {
    return uploadToS3(buffer, fileName, folder, contentType);
}

// Export for backward compatibility
export default {
    uploadToS3,
    deleteFromS3,
    getPresignedUrl,
    uploadInvoicePDF,
    uploadReportPDF,
    uploadFile,
    isS3Configured,
};
