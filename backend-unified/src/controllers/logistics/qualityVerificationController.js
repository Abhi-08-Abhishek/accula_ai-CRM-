import prisma from "../../utils/prisma.js";

/**
 * QualityVerificationController
 * Handles QC checks for both Sales (Dispatch) and Purchase (GRN) flows.
 */

export const createQualityVerification = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const { referenceType, referenceId, parameterDetails, status, notes } = req.body;

        if (!referenceType || !referenceId) {
            return res.status(400).json({ success: false, message: "Reference type and ID are required" });
        }

        const verification = await prisma.qualityVerification.create({
            data: {
                companyId,
                referenceType,
                referenceId,
                parameterDetails: parameterDetails || {},
                status: status || 'Passed',
                performedById: userId,
                performedAt: new Date(),
                notes
            }
        });

        res.status(201).json({ success: true, data: verification });
    } catch (err) {
        console.error("Create Quality Verification error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const getVerificationsByReference = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { referenceType, referenceId } = req.query;

        const where = { companyId };
        if (referenceType) where.referenceType = referenceType;
        if (referenceId) where.referenceId = referenceId;

        const verifications = await prisma.qualityVerification.findMany({
            where,
            orderBy: { createdAt: 'desc' }
        });

        res.json({ success: true, data: verifications });
    } catch (err) {
        console.error("Get Quality Verifications error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const getVerificationById = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const verification = await prisma.qualityVerification.findFirst({
            where: { id, companyId }
        });

        if (!verification) {
            return res.status(404).json({ success: false, message: "Verification not found" });
        }

        res.json({ success: true, data: verification });
    } catch (err) {
        console.error("Get Quality Verification error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    createQualityVerification,
    getVerificationsByReference,
    getVerificationById
};
