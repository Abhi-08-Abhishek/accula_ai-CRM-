import prisma from "../../utils/prisma.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";

/**
 * DispatchOrderController
 * Handles final dispatch orders after loading verification and quality checks.
 */

export const createDispatchOrder = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { salesOrderId, loadingAdviceId, actualQuantity, actualWeight, notes } = req.body;

        if (!salesOrderId) {
            return res.status(400).json({ success: false, message: "Sales Order ID is required" });
        }

        const dispatchOrder = await prisma.$transaction(async (tx) => {
            const dispatchOrderNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'DISPATCH_ORDER');

            return tx.dispatchOrder.create({
                data: {
                    companyId,
                    dispatchOrderNumber,
                    salesOrderId,
                    loadingAdviceId,
                    actualQuantity: actualQuantity ? parseFloat(actualQuantity) : null,
                    actualWeight: actualWeight ? parseFloat(actualWeight) : null,
                    status: "Draft"
                }
            });
        });

        res.status(201).json({ success: true, data: dispatchOrder });
    } catch (err) {
        console.error("Create Dispatch Order error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const verifyQuality = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const { id } = req.params;
        const { parameterDetails, notes } = req.body;

        const updated = await prisma.$transaction(async (tx) => {
            // Update Dispatch Order
            const do_order = await tx.dispatchOrder.update({
                where: { id, companyId },
                data: {
                    qualityVerified: true,
                    qualityVerifiedById: userId
                }
            });

            // Record detailed Quality Verification entry
            await tx.qualityVerification.create({
                data: {
                    companyId,
                    referenceType: "DispatchOrder",
                    referenceId: id,
                    parameterDetails: parameterDetails || {},
                    status: "Passed",
                    performedById: userId,
                    performedAt: new Date(),
                    notes
                }
            });

            return do_order;
        });

        res.json({ success: true, data: updated, message: "Quality verification completed" });
    } catch (err) {
        console.error("Verify Quality error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    createDispatchOrder,
    verifyQuality
};
