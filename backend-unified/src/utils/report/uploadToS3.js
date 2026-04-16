// utils/uploadToS3.js - Consistently use centralized s3Service for Report PDFs
import s3Service from "../../common/services/s3Service.js";

export const isS3Configured = () => s3Service.isS3Configured();

/**
 * Upload PDF buffer to S3 - Redirects to centralized s3Service
 */
export const uploadPDFToS3 = async (buffer, fileName, folder = "reports") => {
    return s3Service.uploadToS3(buffer, fileName, folder, "application/pdf");
};

/**
 * Delete file from S3 - Redirects to centralized s3Service
 */
export const deleteFileFromS3 = async (fileUrl) => {
    return s3Service.deleteFromS3(fileUrl);
};

/**
 * Generate a pre-signed download URL - Redirects to centralized s3Service
 */
export const generateDownloadUrl = async (fileUrl, expiresIn = 3600) => {
    return s3Service.getPresignedUrl(fileUrl, expiresIn);
};

// Aliases for backward compatibility
export const extractKey = s3Service.extractKey;

export default s3Service;
