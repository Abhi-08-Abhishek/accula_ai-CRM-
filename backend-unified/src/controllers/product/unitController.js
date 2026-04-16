import UnitService from "../../services/product/UnitService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("unit-controller");

export const getUnits = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const units = await UnitService.getUnits(companyId);
        res.json({ success: true, units });
    } catch (err) {
        logger.error("Get units failed", { error: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};

export const createUnit = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const unit = await UnitService.createUnit(companyId, req.body, userId);
        logger.info("Unit created", { unitId: unit.id, companyId });
        res.status(201).json({ success: true, unit });
    } catch (err) {
        logger.error("Create unit failed", { error: err.message });
        res.status(400).json({ success: false, message: err.message });
    }
};

export const updateUnit = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const unit = await UnitService.updateUnit(companyId, id, req.body);
        logger.info("Unit updated", { unitId: id, companyId });
        res.json({ success: true, unit });
    } catch (err) {
        logger.error("Update unit failed", { error: err.message });
        res.status(400).json({ success: false, message: err.message });
    }
};

export const deleteUnit = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        await UnitService.deleteUnit(companyId, id);
        logger.info("Unit deleted", { unitId: id, companyId });
        res.json({ success: true, message: "Unit deleted successfully" });
    } catch (err) {
        logger.error("Delete unit failed", { error: err.message });
        res.status(400).json({ success: false, message: err.message });
    }
};

export default {
    getUnits,
    createUnit,
    updateUnit,
    deleteUnit
};
