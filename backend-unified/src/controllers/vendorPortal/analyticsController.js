import prisma from "../../utils/prisma.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";

/**
 * Get PO trend data for the last 6 months
 */
const getPOTrendData = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;
        const metrics = await ReportingEngine.getVendorDashboardMetrics(companyId, vendorId);

        res.json({
            success: true,
            data: { trendData: metrics.charts.trendData }
        });
    } catch (error) {
        console.error('Get PO trend error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch PO trend data',
            error: error.message
        });
    }
};

/**
 * Get PO status distribution
 */
const getPOStatusDistribution = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;
        const metrics = await ReportingEngine.getVendorDashboardMetrics(companyId, vendorId);

        res.json({
            success: true,
            data: {
                statusData: metrics.charts.statusData,
                totalPOs: metrics.summary.totalPOs,
                totalAmount: metrics.summary.totalPOValue
            }
        });
    } catch (error) {
        console.error('Get PO status distribution error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch PO status distribution',
            error: error.message
        });
    }
};

/**
 * Get comprehensive dashboard analytics
 */
const getDashboardAnalytics = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;
        const metrics = await ReportingEngine.getVendorDashboardMetrics(companyId, vendorId);

        res.json({
            success: true,
            data: metrics
        });
    } catch (error) {
        console.error('Get dashboard analytics error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch dashboard analytics',
            error: error.message
        });
    }
};

export {
    getPOTrendData,
    getPOStatusDistribution,
    getDashboardAnalytics
};
