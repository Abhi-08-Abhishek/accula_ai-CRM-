import prisma from "../../utils/prisma.js";
import { aiInsightsService } from "../../services/gst-ai/aiInsightsService.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[CustomerInsight Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// --------------------------------------
// Insight Calculation & Retrieval
// --------------------------------------

/**
 * Calculate and update customer insights
 */
export const calculateCustomerInsights = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { customerId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const insight = await ReportingEngine.calculateCustomerInsight(companyId, customerId);

        res.json({
            success: true,
            message: "Customer insights calculated",
            data: insight,
        });
    } catch (err) {
        handleError(res, err, "Failed to calculate customer insights");
    }
};

/**
 * Get customer insights
 */
export const getCustomerInsights = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { customerId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const insight = await prisma.customerInsight.findFirst({
            where: { companyId, customerId },
            include: {
                customer: true,
            },
        });

        if (!insight) {
            return res.status(404).json({
                success: false,
                message: "Customer insights not found. Calculate insights first.",
            });
        }

        res.json({ success: true, data: insight });
    } catch (err) {
        handleError(res, err, "Failed to get customer insights");
    }
};

/**
 * Get all customer insights with filters
 */
export const getAllCustomerInsights = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { segment, minLifetimeValue, maxChurnRisk, page = 1, limit = 50 } = req.query;

        const where = { companyId };
        if (segment) where.segment = segment;
        if (minLifetimeValue) where.lifetimeValue = { gte: parseFloat(minLifetimeValue) };
        if (maxChurnRisk) where.churnRisk = { lte: parseFloat(maxChurnRisk) };

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [insights, total] = await Promise.all([
            prisma.customerInsight.findMany({
                where,
                include: {
                    customer: { select: { id: true, name: true, email: true } },
                },
                orderBy: { lifetimeValue: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.customerInsight.count({ where }),
        ]);

        res.json({
            success: true,
            data: insights,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get customer insights");
    }
};

/**
 * Get segment summary
 */
export const getSegmentSummary = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const segments = await prisma.customerInsight.groupBy({
            by: ['segment'],
            where: { companyId },
            _count: true,
            _sum: { lifetimeValue: true },
            _avg: { paymentScore: true, averageOrderValue: true },
        });

        const summary = segments.map(s => ({
            segment: s.segment,
            customerCount: s._count,
            totalLifetimeValue: s._sum.lifetimeValue || 0,
            avgPaymentScore: Math.round(s._avg.paymentScore || 0),
            avgOrderValue: Math.round((s._avg.averageOrderValue || 0) * 100) / 100,
        }));

        res.json({
            success: true,
            data: summary,
        });
    } catch (err) {
        handleError(res, err, "Failed to get segment summary");
    }
};

/**
 * Get at-risk customers (high churn risk)
 */
export const getAtRiskCustomers = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { threshold = 0.5 } = req.query;

        const atRisk = await prisma.customerInsight.findMany({
            where: {
                companyId,
                churnRisk: { gte: parseFloat(threshold) },
            },
            include: {
                customer: { select: { id: true, name: true, email: true, phone: true } },
            },
            orderBy: { churnRisk: "desc" },
            take: 50,
        });

        res.json({
            success: true,
            data: atRisk,
            total: atRisk.length,
        });
    } catch (err) {
        handleError(res, err, "Failed to get at-risk customers");
    }
};

/**
 * Batch calculate insights for all customers
 */
export const batchCalculateInsights = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Get all customers
        const customers = await prisma.customer.findMany({
            where: { companyId },
            select: { id: true },
        });

        // Batch calculate insights
        let updated = 0;
        for (const customer of customers) {
            try {
                await ReportingEngine.calculateCustomerInsight(companyId, customer.id);
                updated++;
            } catch (e) {
                console.error(`Failed to update insights for customer ${customer.id}:`, e);
            }
        }

        res.json({
            success: true,
            message: `Updated insights for ${updated} of ${customers.length} customers`,
            updated,
            total: customers.length,
        });
    } catch (err) {
        handleError(res, err, "Failed to batch calculate insights");
    }
};

export default {
    calculateCustomerInsights,
    getCustomerInsights,
    getAllCustomerInsights,
    getSegmentSummary,
    getAtRiskCustomers,
    batchCalculateInsights,
};
