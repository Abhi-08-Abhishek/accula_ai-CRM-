import prisma from "../../utils/prisma.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";

/**
 * GatePassController
 * Handles vehicle entry/exit (Gate In/Gate Out) for both Sales and Purchase flows.
 */

export const createGatePass = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const { 
            type, truckNumber, driverName, driverPhone, 
            transporterName, transporterPhone, weightIn, 
            grossWeight, tareWeight,
            referenceType, referenceId, notes 
        } = req.body;

        if (!truckNumber || !type) {
            return res.status(400).json({ success: false, message: "Truck number and type are required" });
        }

        const gatePass = await prisma.$transaction(async (tx) => {
            const gatePassNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'GATE_PASS');

            return tx.gatePass.create({
                data: {
                    companyId,
                    gatePassNumber,
                    type: type.charAt(0).toUpperCase() + type.slice(1).toLowerCase(), // Normalize to Inbound/Outbound
                    truckNumber,
                    driverName,
                    driverPhone,
                    transporterName,
                    transporterPhone,
                    weightIn: weightIn ? parseFloat(weightIn) : null,
                    grossWeight: grossWeight ? parseFloat(grossWeight) : null,
                    tareWeight: tareWeight ? parseFloat(tareWeight) : null,
                    referenceType,
                    referenceId,
                    notes,
                    status: "InPlant" // Set to InPlant as per frontend expectation
                }
            });
        });

        res.status(201).json({ success: true, data: gatePass });
    } catch (err) {
        console.error("Create Gate Pass error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const getAllGatePasses = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { status, type } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (type) where.type = type;

        const gatePasses = await prisma.gatePass.findMany({
            where,
            orderBy: { createdAt: 'desc' }
        });

        res.json({ success: true, data: gatePasses, gatePasses });
    } catch (err) {
        console.error("Get Gate Passes error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const getGatePassById = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const gatePass = await prisma.gatePass.findFirst({
            where: { id, companyId }
        });

        if (!gatePass) {
            return res.status(404).json({ success: false, message: "Gate Pass not found" });
        }

        res.json({ success: true, data: gatePass });
    } catch (err) {
        console.error("Get Gate Pass error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const updateGatePassExit = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { weightOut, grossWeight, tareWeight, notes } = req.body;

        const finalWeightOut = weightOut || req.body.outWeight;
        const gatePass = await prisma.gatePass.update({
            where: { id, companyId },
            data: {
                weightOut: finalWeightOut ? parseFloat(finalWeightOut) : null,
                grossWeight: grossWeight ? parseFloat(grossWeight) : undefined,
                tareWeight: tareWeight ? parseFloat(tareWeight) : undefined,
                outTime: new Date(),
                status: "Completed",
                notes: notes || undefined
            }
        });

        res.json({ success: true, data: gatePass, message: "Gate Out recorded successfully" });
    } catch (err) {
        console.error("Update Gate Pass exit error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    createGatePass,
    getAllGatePasses,
    getGatePassById,
    updateGatePassExit
};
