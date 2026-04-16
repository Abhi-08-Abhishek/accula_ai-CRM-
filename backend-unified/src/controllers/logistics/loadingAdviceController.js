import prisma from "../../utils/prisma.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";

/**
 * LoadingAdviceController
 * Handles "Loading Advice" generation for Sales and "Unloading Advice" for Purchase.
 */

export const createLoadingAdvice = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { 
            salesOrderId, purchaseOrderId, truckNumber, driverName, 
            brokerName, destinationCity, transporterName,
            items, notes 
        } = req.body;

        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ success: false, message: "Items are required" });
        }

        // 1. Quality Verification Check (SOP requirement for Purchase)
        if (purchaseOrderId) {
            const qc = await prisma.qualityVerification.findFirst({
                where: {
                    companyId,
                    referenceType: 'PurchaseOrder',
                    referenceId: purchaseOrderId,
                    status: 'Passed'
                }
            });
            if (!qc) {
                return res.status(400).json({ 
                    success: false, 
                    message: "Quality Verification is required before generating Unloading Advice." 
                });
            }
        }

        // 1. Strict Duplicate Check (SOP requirement)
        const existing = await prisma.loadingAdvice.findFirst({
            where: {
                companyId,
                truckNumber,
                OR: [
                    { salesOrderId: salesOrderId || undefined },
                    { purchaseOrderId: purchaseOrderId || undefined }
                ],
                status: { not: 'Cancelled' }
            }
        });

        if (existing) {
            return res.status(400).json({ 
                success: false, 
                message: `A Loading Advice for Truck ${truckNumber} already exists for this order.` 
            });
        }

        const advice = await prisma.$transaction(async (tx) => {
            const configType = purchaseOrderId ? 'UNLOADING_ADVICE' : 'LOADING_ADVICE';
            const adviceNumber = await DocumentNumberService.generateNextNumber(tx, companyId, configType);

            return tx.loadingAdvice.create({
                data: {
                    companyId,
                    adviceNumber,
                    salesOrderId,
                    purchaseOrderId,
                    truckNumber,
                    driverName,
                    brokerName,
                    destinationCity,
                    transporterName,
                    notes,
                    status: "Pending",
                    items: {
                        create: items.map(item => ({
                            itemId: item.itemId,
                            description: item.description,
                            variety: item.variety,
                            quantity: parseFloat(item.quantity),
                            weight: item.weight ? parseFloat(item.weight) : null,
                            location: item.location
                        }))
                    }
                },
                include: { items: true }
            });
        });

        res.status(201).json({ success: true, data: advice });
    } catch (err) {
        console.error("Create Loading Advice error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const getLoadingAdvices = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { status } = req.query;

        const where = { companyId };
        if (status) where.status = status;

        const advices = await prisma.loadingAdvice.findMany({
            where,
            include: { 
                items: true,
                salesOrder: { select: { orderNumber: true } },
                purchaseOrder: { select: { poNumber: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json({ success: true, data: advices });
    } catch (err) {
        console.error("Get Loading Advices error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export const verifyLoading = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const { id } = req.params;

        const advice = await prisma.$transaction(async (tx) => {
            // 1. Get Loading Advice details
            const currentAdvice = await tx.loadingAdvice.findUnique({
                where: { id, companyId },
                include: { items: true }
            });

            if (!currentAdvice) throw new Error("Loading Advice not found");
            if (currentAdvice.status === 'Verified') throw new Error("Loading Advice is already verified");

            // 2. Update status to Verified
            const updatedAdvice = await tx.loadingAdvice.update({
                where: { id, companyId },
                data: {
                    status: "Verified",
                    verifiedById: userId,
                    verifiedAt: new Date()
                }
            });

            // 3. Automate Dispatch Order generation (SOP requirement)
            // Check if Dispatch Order already exists for this Loading Advice
            const existingDO = await tx.dispatchOrder.findUnique({
                where: { loadingAdviceId: id }
            });

            if (!existingDO && updatedAdvice.salesOrderId) {
                const dispatchOrderNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'DISPATCH_ORDER');
                
                await tx.dispatchOrder.create({
                    data: {
                        companyId,
                        dispatchOrderNumber,
                        salesOrderId: updatedAdvice.salesOrderId,
                        loadingAdviceId: id,
                        actualQuantity: currentAdvice.items.reduce((sum, item) => sum + item.quantity, 0),
                        actualWeight: currentAdvice.items.reduce((sum, item) => sum + (item.weight || 0), 0),
                        status: "Draft"
                    }
                });
            }

            return updatedAdvice;
        });

        res.json({ success: true, data: advice, message: "Loading Advice verified and Dispatch Order generated" });
    } catch (err) {
        console.error("Verify Loading error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    createLoadingAdvice,
    getLoadingAdvices,
    verifyLoading
};
