// utils/s3Service.js - Consistently use centralized common s3Service for Subscription Invoices
import s3Service from "../../common/services/s3Service.js";

/**
 * Upload invoice PDF to S3 and return pre-signed download URL - Redirects to centralized s3Service
 */
export const uploadInvoicePDF = async (buffer, invoiceNumber, companyId) => {
    const key = await s3Service.uploadToS3(buffer, `${invoiceNumber}.pdf`, `subscription-invoices/${companyId}`, "application/pdf");
    const downloadUrl = await s3Service.getPresignedUrl(key, 3600);
    return { s3Url: key, downloadUrl, key };
};

/**
 * Generate a pre-signed download URL - Redirects to centralized s3Service
 */
export const generateSignedUrl = async (key, expiresIn = 3600) => {
    return s3Service.getPresignedUrl(key, expiresIn);
};

/**
 * Get download URL from S3 URL or key - Redirects to centralized s3Service
 */
export const getDownloadUrl = async (s3UrlOrKey, expiresIn = 3600) => {
    return s3Service.getPresignedUrl(s3UrlOrKey, expiresIn);
};

// Aliases for backward compatibility
export const extractKey = s3Service.extractKey;

export default s3Service;
