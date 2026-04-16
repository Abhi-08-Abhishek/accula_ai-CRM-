import { CFOBenchmarkService } from "../../services/reporting/CFOBenchmarkService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("cfo-benchmark-controller");

/**
 * CFOBenchmarkController - Admin layer for strategic reports
 */
export const getBenchmarkOverview = async (req, res) => {
    try {
        const { companyId } = req.context;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Company ID is required" });
        }

        const data = await CFOBenchmarkService.getCFOOverview(companyId);

        res.json({
            success: true,
            data
        });
    } catch (err) {
        logger.error(`Get Benchmark Overview Error: ${err.message}`);
        res.status(500).json({
            success: false,
            message: "Failed to generate CFO benchmark report"
        });
    }
};

export default {
    getBenchmarkOverview
};
