
import { projectReportingService } from "../../services/reports/projectReportingService.js";
import { cashFlowForecastService } from "../../services/banking/cashFlowForecastService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('financial-insights');

/**
 * Get Profitability Report for a Project
 */
export const getProjectProfitability = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { projectId } = req.params;

        const report = await projectReportingService.getProjectProfitability(companyId, projectId);
        return res.json({ success: true, data: report });
    } catch (err) {
        logger.error(`Error fetching project profitability: ${err.message}`);
        return res.status(err.message === "Project not found" ? 404 : 500).json({
            success: false,
            message: err.message
        });
    }
};

/**
 * Get Cash Flow Forecast
 */
export const getCashFlowForecast = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { days = 30 } = req.query;

        const forecast = await cashFlowForecastService.generateForecast(companyId, parseInt(days));
        return res.json({ success: true, data: forecast });
    } catch (err) {
        logger.error(`Error generating cash flow forecast: ${err.message}`);
        return res.status(500).json({ success: false, message: "Failed to generate forecast" });
    }
};

/**
 * Get All Projects Summary
 */
export const getProjectsSummary = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const summary = await projectReportingService.getAllProjectsSummary(companyId);
        return res.json({ success: true, data: summary });
    } catch (err) {
        logger.error(`Error fetching projects summary: ${err.message}`);
        return res.status(500).json({ success: false, message: "Failed to fetch projects summary" });
    }
};
