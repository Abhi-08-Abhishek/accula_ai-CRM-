// utils/s3Upload.js - Consistently use centralized s3Service
import s3Service from "../../common/services/s3Service.js";

/**
 * Upload PDF buffer to S3 - Redirects to centralized s3Service
 */
export const uploadBufferToS3 = async (buffer, fileName, folder = "invoices") => {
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
export const generateDownloadUrl = async (fileUrl, expiresIn = 300) => {
  return s3Service.getPresignedUrl(fileUrl, expiresIn);
};

// Aliases for backward compatibility
export const extractKey = s3Service.extractKey;
export const uploadBufferToCloudinary = uploadBufferToS3;
export const deleteFileFromCloudinary = deleteFileFromS3;

export default s3Service;
