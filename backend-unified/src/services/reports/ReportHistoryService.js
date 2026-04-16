import prisma from "../../utils/prisma.js";
import s3Service from "../../common/services/s3Service.js";
import { generateDownloadUrl, isS3Configured } from "../../utils/report/uploadToS3.js";

/**
 * ReportHistoryService - Centralized management of report tracking and S3 storage
 * Ensures SaaS production readiness by enforcing multi-tenancy and consistent S3 flows.
 */
class ReportHistoryServiceImpl {
    /**
     * Record a generated report in history and upload to S3 if configured.
     * @param {Object} params 
     * @param {string} params.companyId - Tenant ID (Mandatory)
     * @param {Buffer} params.buffer - File content
     * @param {string} params.fileName - Suggested filename (used for S3 and Download)
     * @param {string} params.reportType - Type identifier (e.g. 'full-financial-report')
     * @param {string} params.period - Reporting period (e.g. 'January 2026')
     * @param {string} params.sentTo - Recipient (e.g. 'Direct Download' or email address)
     * @param {Object} params.metadata - Additional context
     * @param {string} params.folder - S3 subfolder
     * @returns {Promise<{success: boolean, downloadUrl?: string, historyId: string, fileUrl?: string}>}
     */
    async recordReport({
        companyId,
        buffer,
        fileName,
        reportType,
        period,
        sentTo = "Direct Download",
        metadata = {},
        folder = "reports/exports"
    }) {
        if (!companyId) throw new Error("companyId is required for multi-tenant isolation");

        let s3Url = null;
        let presignedUrl = null;

        // 1. Attempt S3 Upload
        if (isS3Configured()) {
            try {
                // Determine content type based on extension
                const ext = fileName.split('.').pop().toLowerCase();
                let contentType = 'application/pdf';
                if (ext === 'xlsx') contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
                else if (ext === 'csv') contentType = 'text/csv';

                const safeFileName = `${Date.now()}-${fileName.replace(/[^\w\-_.]+/g, '')}`;
                s3Url = await s3Service.uploadToS3(buffer, safeFileName, folder, contentType);

                if (s3Url) {
                    presignedUrl = await generateDownloadUrl(s3Url, 3600, {
                        download: true,
                        filename: fileName
                    });
                }
            } catch (err) {
                console.error(`[ReportHistoryService] S3 Upload Failed: ${err.message}`);
                // In production SaaS, we throw if storage fails to ensure data integrity
                if (process.env.NODE_ENV === 'production') {
                    throw new Error("Cloud storage upload failed. Report generation halted for consistency.");
                }
            }
        } else {
            if (process.env.NODE_ENV === 'production') {
                throw new Error("Cloud storage (S3) is not configured. Historical reporting is disabled.");
            }
            console.warn("[ReportHistoryService] S3 not configured. Operating in local-only fallback mode.");
        }

        // 2. Track in Database
        const historyItem = await prisma.reportHistory.create({
            data: {
                companyId,
                reportType,
                period: period || new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' }),
                sentTo,
                fileUrl: s3Url,
                metadata: {
                    ...metadata,
                    fileName,
                    storage: s3Url ? 's3' : 'direct-stream'
                }
            }
        });

        return {
            success: true,
            historyId: historyItem.id,
            downloadUrl: presignedUrl,
            fileUrl: s3Url
        };
    }

    /**
     * Get pre-signed URL for an existing history item
     */
    async getDownloadUrl(historyItem, expiresIn = 3600) {
        if (!historyItem.fileUrl) return null;

        const format = historyItem.metadata?.format || (historyItem.fileUrl.endsWith('.xlsx') ? 'excel' : 'pdf');
        const ext = format === 'excel' || historyItem.fileUrl.endsWith('.xlsx') ? '.xlsx' : '.pdf';
        const filename = historyItem.metadata?.fileName || `Report_${historyItem.id}${ext}`;

        return await generateDownloadUrl(historyItem.fileUrl, expiresIn, {
            download: true,
            filename
        });
    }
}

export const ReportHistoryService = new ReportHistoryServiceImpl();
