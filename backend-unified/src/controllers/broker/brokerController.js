import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('broker-controller');

// CREATE BROKER
export const createBroker = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { name, phone, email, pan, gstin, address, defaultCommissionRate, bankName, accountNumber, ifscCode } = req.body;

        if (!companyId) return res.status(400).json({ success: false, message: "No active company selected" });
        if (!name) return res.status(400).json({ success: false, message: "Name is required" });

        const broker = await prisma.broker.create({
            data: {
                companyId,
                name,
                phone,
                email,
                pan,
                gstin,
                address,
                defaultCommissionRate: parseFloat(defaultCommissionRate) || 0,
                bankName,
                accountNumber,
                ifscCode
            }
        });

        res.status(201).json({ success: true, broker });
    } catch (err) {
        logger.error("createBroker error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL BROKERS
export const getAllBrokers = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { isActive } = req.query;

        const brokers = await prisma.broker.findMany({
            where: {
                companyId,
                ...(isActive !== undefined && { isActive: isActive === 'true' })
            },
            orderBy: { name: 'asc' }
        });

        res.json({ success: true, brokers });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET BROKER BY ID
export const getBrokerById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const broker = await prisma.broker.findFirst({
            where: { id, companyId }
        });

        if (!broker) return res.status(404).json({ success: false, message: "Broker not found" });

        res.json({ success: true, broker });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET BROKER REPORTS
export const getBrokerReports = async (req, res) => {
    try {
        const { companyId } = req.auth;
        // Basic report stub
        res.json({ success: true, reports: [] });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    createBroker,
    getAllBrokers,
    getBrokerById,
    getBrokerReports
};
