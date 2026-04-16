import prisma from "../../utils/prisma.js";
import { aiInsightsService } from "../../services/gst-ai/aiInsightsService.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[VendorInsight Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

export const calculateVendorInsights = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { vendorId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const insight = await ReportingEngine.calculateVendorInsight(companyId, vendorId);

        res.json({ success: true, data: insight });
    } catch (err) {
        handleError(res, err, "Failed to calculate vendor insights");
    }
};

export const getVendorInsight = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { vendorId } = req.params;

        const insight = await prisma.vendorInsight.findUnique({
            where: { companyId_vendorId: { companyId, vendorId } }
        });

        if (!insight) {
            return res.status(404).json({ success: false, message: "Insight not found" });
        }

        res.json({ success: true, data: insight });
    } catch (err) {
        handleError(res, err, "Failed to retrieve vendor insight");
    }
};
