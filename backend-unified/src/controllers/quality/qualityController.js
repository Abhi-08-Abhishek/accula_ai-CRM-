import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('quality-controller');

// CREATE QUALITY TEST
export const createQualityTest = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { batchInventoryId, testDate, moisture, brokenPercentage, polishGrade, grainLength } = req.body;

        if (!companyId) return res.status(400).json({ success: false, message: "No active company selected" });
        if (!batchInventoryId) return res.status(400).json({ success: false, message: "Batch inventory reference is required" });

        const qualityTest = await prisma.qualityTest.create({
            data: {
                companyId,
                batchInventoryId,
                testDate: testDate ? new Date(testDate) : new Date(),
                moisture: parseFloat(moisture) || 0,
                brokenPercentage: parseFloat(brokenPercentage) || 0,
                polishGrade,
                grainLength: parseFloat(grainLength) || 0
            }
        });

        res.status(201).json({ success: true, qualityTest });
    } catch (err) {
        logger.error("createQualityTest error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL QUALITY TESTS
export const getQualityTests = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const tests = await prisma.qualityTest.findMany({
            where: { companyId },
            orderBy: { testDate: 'desc' }
        });
        res.json({ success: true, tests });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET QUALITY TESTS BY BATCH
export const getQualityTestsByBatch = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { batchId } = req.params;
        const test = await prisma.qualityTest.findFirst({
            where: { batchInventoryId: batchId, companyId }
        });
        res.json({ success: true, test });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET QUALITY METRICS
export const getQualityMetrics = async (req, res) => {
    try {
        const { companyId } = req.auth;
        // Analytics stub
        res.json({ success: true, metrics: {} });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    createQualityTest,
    getQualityTests,
    getQualityTestsByBatch,
    getQualityMetrics
};
