import RevaluationService from '../../services/accounting/revaluationService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('revaluationController');

/**
 * Preview revaluation impact
 * GET /api/v1/accounting/revaluation/preview
 */
export const previewRevaluation = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { asOfDate, rates } = req.query;

        if (!asOfDate) {
            return res.status(400).json({ success: false, message: "asOfDate is required" });
        }

        const customRates = rates ? JSON.parse(rates) : {};
        const preview = await RevaluationService.previewRevaluation(companyId, asOfDate, customRates);

        res.json({ success: true, data: preview });
    } catch (err) {
        logger.error(`Error in previewRevaluation: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Run revaluation and post entries
 * POST /api/v1/accounting/revaluation/run
 */
export const runRevaluation = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { asOfDate, rates } = req.body;

        if (!asOfDate) {
            return res.status(400).json({ success: false, message: "asOfDate is required" });
        }

        const result = await RevaluationService.runRevaluation(companyId, asOfDate, rates || {}, userId);

        res.json({
            success: true,
            message: "Revaluation completed",
            data: result
        });
    } catch (err) {
        logger.error(`Error in runRevaluation: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};
