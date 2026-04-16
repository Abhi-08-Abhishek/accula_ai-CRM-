import { successResponse, errorResponse } from "../../utils/response.js";
import {
    getDeliveryMetrics,
    getDriverScorecards,
    getCostAnalytics,
    getVolumeTrends,
} from "../../services/analytics/index.js";

/**
 * Analytics Controller
 * API endpoints for logistics analytics and reporting
 */

// Get delivery performance metrics
export const deliveryMetrics = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { startDate, endDate } = req.query;

        const metrics = await getDeliveryMetrics(companyId, { startDate, endDate });

        return successResponse(res, metrics, "Delivery metrics fetched");
    } catch (error) {
        console.error("Get delivery metrics error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get driver performance scorecards
export const driverScorecards = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { startDate, endDate, limit } = req.query;

        const scorecards = await getDriverScorecards(companyId, {
            startDate,
            endDate,
            limit: parseInt(limit) || 20,
        });

        return successResponse(res, scorecards, "Driver scorecards fetched");
    } catch (error) {
        console.error("Get driver scorecards error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get cost analytics
export const costAnalytics = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { startDate, endDate, groupBy } = req.query;

        const costs = await getCostAnalytics(companyId, { startDate, endDate, groupBy });

        return successResponse(res, costs, "Cost analytics fetched");
    } catch (error) {
        console.error("Get cost analytics error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get volume trends
export const volumeTrends = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { startDate, endDate, groupBy } = req.query;

        const trends = await getVolumeTrends(companyId, {
            startDate,
            endDate,
            groupBy: groupBy || "day"
        });

        return successResponse(res, trends, "Volume trends fetched");
    } catch (error) {
        console.error("Get volume trends error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get comprehensive dashboard data
export const dashboardOverview = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { startDate, endDate } = req.query;

        // Fetch all metrics in parallel
        const [metrics, scorecards, costs, trends] = await Promise.all([
            getDeliveryMetrics(companyId, { startDate, endDate }),
            getDriverScorecards(companyId, { startDate, endDate, limit: 5 }),
            getCostAnalytics(companyId, { startDate, endDate }),
            getVolumeTrends(companyId, { startDate, endDate, groupBy: "day" }),
        ]);

        return successResponse(res, {
            deliveryMetrics: metrics,
            topDrivers: scorecards.drivers.slice(0, 5),
            driverSummary: scorecards.summary,
            costSummary: costs.summary,
            costByCarrier: costs.byCarrier.slice(0, 5),
            volumeTrends: trends.data.slice(0, 14),
        }, "Dashboard overview fetched");
    } catch (error) {
        console.error("Get dashboard overview error:", error);
        return errorResponse(res, error.message, 500);
    }
};

export default {
    deliveryMetrics,
    driverScorecards,
    costAnalytics,
    volumeTrends,
    dashboardOverview,
};
