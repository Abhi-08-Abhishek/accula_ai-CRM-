

import express from "express";
import {
    apiLimiter,
    reportGenerationLimiter,
    downloadLimiter,
} from "../../middleware/gst-ai/rateLimiter.js";

import {
    sanitizeBody,
} from "../../middleware/gst-ai/validation.js";

import { asyncHandler } from "../../utils/admin/helpers.js";
import { GSTR1Generator } from "../../services/gst-ai/GSTR1Generator.js";
import { GSTR3BGenerator } from "../../services/gst-ai/GSTR3BGenerator.js";
import { GSTR1PDFGenerator } from "../../services/gst-ai/GSTR1PDFGenerator.js";
import prisma from "../../utils/prisma.js";
import retry from "../../utils/gst-ai/retry.js";
import { requirePermission } from "../../middleware/gst-ai/permissionMiddleware.js";

const { retryDatabaseOperation } = retry;

const router = express.Router();

// Apply global middleware - ORDER MATTERS

router.use(apiLimiter);
router.use(sanitizeBody);

// Generate GSTR-1
router.post(
    "/generate/gstr1",
    reportGenerationLimiter,
    asyncHandler(async (req, res) => {
        const { companyId, period } = req.body;
        const generator = new GSTR1Generator(companyId, period);

        try {
            const result = await retryDatabaseOperation(() =>
                generator.generate()
            );
            res.json({ success: true, data: result });
        } catch (error) {
            // Check if it's a "no invoices" error
            if (error.message && error.message.includes("No invoices found")) {
                return res.status(400).json({
                    success: false,
                    message: error.message,
                    code: "NO_INVOICES_FOUND"
                });
            }
            // Re-throw other errors
            throw error;
        }
    })
);

// Generate GSTR-3B
router.post(
    "/generate/gstr3b",
    reportGenerationLimiter,
    asyncHandler(async (req, res) => {
        const { companyId, period } = req.body;
        const generator = new GSTR3BGenerator(companyId, period);

        try {
            const result = await retryDatabaseOperation(() =>
                generator.generate()
            );
            res.json({ success: true, data: result });
        } catch (error) {
            if (error.message && error.message.includes("is required")) {
                return res.status(400).json({
                    success: false,
                    message: error.message
                });
            }
            throw error;
        }
    })
);

// Get reports
router.get(
    "/reports",
    asyncHandler(async (req, res) => {
        const { companyId } = req.query;

        const reports = await prisma.gSTReport.findMany({
            where: { companyId },
            orderBy: { generatedAt: "desc" },
        });

        res.json({ success: true, data: reports });
    })
);

// Download PDF Report
router.get(
    "/download/:reportId",
    downloadLimiter,
    requirePermission('gst', 'view'),
    asyncHandler(async (req, res) => {
        const { reportId } = req.params;

        // Get report details for filename
        const report = await prisma.gSTReport.findUnique({
            where: { id: reportId },
            select: { period: true, reportType: true, companyId: true }
        });

        if (!report) {
            return res.status(404).json({
                success: false,
                error: 'Report not found'
            });
        }

        try {
            // Generate PDF based on report type
            let pdfGenerator;
            let fileName;

            if (report.reportType === 'GSTR3B') {
                const { GSTR3BPDFGenerator } = await import('../../services/gst-ai/GSTR3BPDFGenerator.js');
                pdfGenerator = new GSTR3BPDFGenerator(reportId);
                fileName = `GSTR3B_${report.period.replace('-', '')}.pdf`;
            } else {
                pdfGenerator = new GSTR1PDFGenerator(reportId);
                fileName = `GSTR1_${report.period.replace('-', '')}.pdf`;
            }

            const pdfBuffer = await pdfGenerator.generate();

            // Upload to S3
            const { uploadPDFToS3, generateDownloadUrl } = await import("../../utils/report/uploadToS3.js");
            const s3Url = await uploadPDFToS3(pdfBuffer, fileName, 'gst-reports');

            // Generate signed URL
            const downloadUrl = await generateDownloadUrl(s3Url);

            // Return JSON with download URL (same pattern as invoices)
            res.json({
                success: true,
                data: {
                    downloadUrl,
                    fileName,
                    size: pdfBuffer.length
                }
            });
        } catch (error) {
            console.error('❌ GST Report PDF generation failed:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to generate PDF report'
            });
        }
    })
);

// Analytics
router.get(
    "/analytics",
    requirePermission('gst', 'view'),
    asyncHandler(async (req, res) => {
        const { companyId } = req.query;

        const reports = await prisma.gSTReport.findMany({
            where: { companyId },
        });

        // Calculate analytics
        const analytics = {
            totalReports: reports.length,
            totalSales: reports.reduce((sum, r) => sum + (r.totalSales || 0), 0),
            totalGST: reports.reduce((sum, r) => sum + (r.totalGST || 0), 0),
            totalCGST: reports.reduce((sum, r) => sum + (r.cgst || 0), 0),
            totalSGST: reports.reduce((sum, r) => sum + (r.sgst || 0), 0),
            totalIGST: reports.reduce((sum, r) => sum + (r.igst || 0), 0),
        };

        res.json({ success: true, data: analytics });
    })
);

// Delete Report
router.delete(
    "/reports/:reportId",
    requirePermission('gst', 'delete'),
    asyncHandler(async (req, res) => {
        const { reportId } = req.params;

        const report = await prisma.gSTReport.findUnique({
            where: { id: reportId }
        });

        if (!report) {
            return res.status(404).json({
                success: false,
                error: 'Report not found'
            });
        }

        await prisma.gSTReport.delete({
            where: { id: reportId }
        });

        res.json({
            success: true,
            message: 'Report deleted successfully'
        });
    })
);

export default router;
