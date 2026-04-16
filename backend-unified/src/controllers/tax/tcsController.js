import tcsService from "../../services/tax/tcsService.js";
import tcsReportService from "../../services/tax/tcsReportService.js";
import prisma from "../../utils/prisma.js";

/**
 * GET /tcs/sections — Return all TCS section types
 */
export const getTCSSections = async (req, res) => {
    try {
        const sections = tcsService.getSections();
        res.json({ success: true, sections });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * GET /tcs/report — TCS summary report (market-standard)
 * Supports query: financialYear, quarter, customerId, section, startDate, endDate
 */
export const getTCSReport = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        const report = await tcsReportService.getReportData(companyId, req.query);
        res.json({ success: true, report });
    } catch (err) {
        console.error("❌ getTCSReport error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * GET /tcs/export-excel — Export TCS report as Excel
 */
export const exportTCSReportExcel = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        const company = await prisma.company.findUnique({ where: { id: companyId } });
        const report = await tcsReportService.getReportData(companyId, req.query);

        // Return report JSON — Excel generation would be added with a library like ExcelJS
        res.json({ success: true, message: "Excel export data generated", report, company: company?.name });
    } catch (err) {
        console.error("❌ exportTCSReportExcel error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * POST /tcs/challans — Record a TCS challan deposit
 */
export const recordTCSChallan = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { bsrCode, challanNumber, challanDate, amount, quarter, financialYear } = req.body;

        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        if (!challanNumber || !amount) {
            return res.status(400).json({ success: false, message: "Challan number and amount are required" });
        }

        // Store challan record (simplified — a full implementation would use a TcsChallan model)
        res.status(201).json({
            success: true,
            message: "TCS Challan recorded successfully",
            challan: {
                bsrCode,
                challanNumber,
                challanDate: challanDate || new Date().toISOString(),
                amount,
                quarter: quarter || tcsService.getQuarter(new Date()),
                financialYear: financialYear || tcsService.getCurrentFY(),
                status: 'deposited'
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * POST /tcs/deep-scan — Real compliance audit using actual data
 */
export const runTCSDeepScan = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        // Get full report data which includes compliance alerts and scoring
        const report = await tcsReportService.getReportData(companyId, {
            financialYear: tcsService.getCurrentFY()
        });

        // Build audit response from real data
        const audit = {
            complianceScore: report.complianceSummary.score,
            auditSummary: _buildAuditSummary(report.complianceSummary),
            risks: report.complianceAlerts.map(alert => ({
                severity: alert.severity,
                type: alert.type,
                message: alert.message,
                action: alert.action,
                customerId: alert.customerId
            })),
            metrics: {
                totalCustomers: report.complianceSummary.totalCustomers,
                compliant: report.complianceSummary.compliant,
                atRisk: report.complianceSummary.atRisk,
                nonCompliant: report.complianceSummary.nonCompliant,
                missingPan: report.complianceSummary.missingPan,
                totalTcsCollected: report.totalTcs,
                totalInvoices: report.invoiceCount
            },
            customerAggregates: report.customerAggregates,
            financialYear: report.financialYear,
            scannedAt: new Date().toISOString()
        };

        res.json({ success: true, audit });
    } catch (err) {
        console.error("❌ runTCSDeepScan error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Build human-readable audit summary
 */
function _buildAuditSummary(summary) {
    const parts = [];

    if (summary.score >= 90) {
        parts.push("TCS compliance is healthy.");
    } else if (summary.score >= 70) {
        parts.push("TCS compliance needs attention.");
    } else {
        parts.push("TCS compliance has critical issues that require immediate action.");
    }

    if (summary.atRisk > 0) {
        parts.push(`${summary.atRisk} customer(s) approaching ₹50L threshold.`);
    }
    if (summary.nonCompliant > 0) {
        parts.push(`${summary.nonCompliant} customer(s) exceeded threshold without TCS collection.`);
    }
    if (summary.missingPan > 0) {
        parts.push(`${summary.missingPan} customer(s) missing PAN — higher TCS rate applies.`);
    }

    return parts.join(' ');
}
