import CostCenterService from '../../services/accounting/costCenterService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('costCenterController');

/**
 * Get all Cost Centers for a company
 */
export const getCostCenters = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { isActive } = req.query;

        const filters = {};
        if (isActive !== undefined) filters.isActive = isActive === 'true';

        const costCenters = await CostCenterService.getCostCenters(companyId, filters);
        res.json({ success: true, data: costCenters });
    } catch (err) {
        logger.error(`Error in getCostCenters: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get Cost Center by ID
 */
export const getCostCenterById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const costCenter = await CostCenterService.getCostCenterById(id, companyId);
        if (!costCenter) {
            return res.status(404).json({ success: false, message: "Cost Center not found" });
        }

        res.json({ success: true, data: costCenter });
    } catch (err) {
        logger.error(`Error in getCostCenterById: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Create a new Cost Center
 */
export const createCostCenter = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { name, code, description, isActive } = req.body;

        if (!name) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }

        const costCenter = await CostCenterService.createCostCenter({
            companyId,
            name,
            code,
            description,
            isActive
        });

        res.status(201).json({ success: true, data: costCenter });
    } catch (err) {
        if (err.code === 'P2002') {
            return res.status(400).json({ success: false, message: "A Cost Center with this name or code already exists" });
        }
        logger.error(`Error in createCostCenter: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Update an existing Cost Center
 */
export const updateCostCenter = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const data = req.body;

        const costCenter = await CostCenterService.updateCostCenter(id, companyId, data);
        res.json({ success: true, data: costCenter });
    } catch (err) {
        logger.error(`Error in updateCostCenter: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Delete a Cost Center
 */
export const deleteCostCenter = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const result = await CostCenterService.deleteCostCenter(id, companyId);
        res.json({ success: true, message: "Cost Center removed or deactivated", data: result });
    } catch (err) {
        logger.error(`Error in deleteCostCenter: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get Cost Center Performance Report
 */
export const getCostCenterReport = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { from, to } = req.query;

        const report = await CostCenterService.getCostCenterReport(id, companyId, {
            startDate: from,
            endDate: to
        });

        res.json({ success: true, data: report });
    } catch (err) {
        logger.error(`Error in getCostCenterReport: ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
};
