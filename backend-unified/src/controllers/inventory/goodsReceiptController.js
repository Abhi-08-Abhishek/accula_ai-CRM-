import prisma from "../../utils/prisma.js";
import InventoryService from "../../services/inventory/inventoryService.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[GoodsReceipt Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

const generateGRNNumber = async (companyId) => {
    const lastGRN = await prisma.goodsReceipt.findFirst({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        select: { grnNumber: true },
    });

    if (!lastGRN) {
        return "GRN-0001";
    }

    const lastNumber = parseInt(lastGRN.grnNumber.replace("GRN-", ""), 10);
    const nextNumber = lastNumber + 1;
    return `GRN-${nextNumber.toString().padStart(4, "0")}`;
};

// --------------------------------------
// CRUD Operations
// --------------------------------------

/**
 * Create goods receipt from purchase order
 */
export const createGoodsReceipt = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const receivedBy = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            purchaseOrderId,
            loadingAdviceId,
            qualityVerificationId,
            notes,
            items,
            // ===== Industrial Logistics =====
            vehicleNumber,
            driverName,
            driverPhone,
            gatePassNumber,
            referenceInvoiceNo,
        } = req.body;

        if (!purchaseOrderId || !items || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Purchase order ID and items are required",
            });
        }

        // Get purchase order
        const purchaseOrder = await prisma.purchaseOrder.findFirst({
            where: { id: purchaseOrderId, companyId },
            include: { items: true, vendor: true },
        });

        if (!purchaseOrder) {
            return res.status(404).json({
                success: false,
                message: "Purchase order not found",
            });
        }

        // Validate Quality Verification if provided
        if (qualityVerificationId) {
            const qc = await prisma.qualityVerification.findFirst({
                where: { id: qualityVerificationId, companyId }
            });
            if (!qc || qc.status !== 'Passed') {
                return res.status(400).json({
                    success: false,
                    message: "Quality Verification must be 'Passed' before creating GRN"
                });
            }
        }

        // Check for duplicate GRN by Gate Pass
        if (gatePassNumber) {
            const existingGRN = await prisma.goodsReceipt.findFirst({
                where: { companyId, gatePassNumber, purchaseOrderId }
            });
            if (existingGRN) {
                return res.status(400).json({
                    success: false,
                    message: `A Goods Receipt for Gate Pass ${gatePassNumber} already exists for this PO.`,
                });
            }
        }

        const grnNumber = await generateGRNNumber(companyId);

        // Execute as a transaction
        const result = await prisma.$transaction(async (tx) => {
            // Calculate totals and process items
            let totalQuantityOrdered = 0;
            let totalQuantityReceived = 0;

            const processedItems = items.map((item) => {
                totalQuantityOrdered += item.quantityOrdered || 0;
                totalQuantityReceived += item.quantityReceived || 0;

                return {
                    itemId: item.itemId || null,
                    description: item.description || 'Item',
                    quantityOrdered: item.quantityOrdered || 0,
                    quantityReceived: item.quantityReceived || 0,
                    quantityRejected: item.quantityRejected || 0,
                    rejectionReason: item.rejectionReason || null,
                    batchNumber: item.batchNumber || null,
                    serialNumbers: item.serialNumbers || [],
                    actualWeight: parseFloat(item.actualWeight) || 0,
                    qualityStatus: item.qualityStatus || 'Pending',
                };
            });

            // Determine GRN status
            let status = 'Draft';
            if (totalQuantityReceived === totalQuantityOrdered) {
                status = 'FullyReceived';
            } else if (totalQuantityReceived > 0) {
                status = 'PartiallyReceived';
            }

            // 1. Create Goods Receipt
            const goodsReceipt = await tx.goodsReceipt.create({
                data: {
                    companyId,
                    vendorId: purchaseOrder.vendorId,
                    grnNumber,
                    purchaseOrderId,
                    loadingAdviceId: loadingAdviceId || undefined,
                    qualityVerificationId: qualityVerificationId || undefined,
                    totalQuantityOrdered,
                    totalQuantityReceived,
                    status,
                    notes,
                    receivedBy,
                    vehicleNumber,
                    driverName,
                    driverPhone,
                    gatePassNumber,
                    referenceInvoiceNo,
                    items: {
                        create: processedItems.map(i => ({
                            itemId: i.itemId,
                            description: i.description,
                            quantityOrdered: i.quantityOrdered,
                            quantityReceived: i.quantityReceived,
                            quantityRejected: i.quantityRejected,
                            rejectionReason: i.rejectionReason,
                            batchNumber: i.batchNumber,
                            serialNumbers: i.serialNumbers,
                            actualWeight: i.actualWeight,
                            qualityStatus: i.qualityStatus
                        })),
                    },
                },
                include: { items: true }
            });

            // 2. Process each item (Inventory + Batches)
            for (const item of processedItems) {
                if (item.itemId && item.quantityReceived > 0) {
                    let batchId = null;

                    // Handle Batch Creation/Linking
                    if (item.batchNumber) {
                        const batch = await tx.batchInventory.upsert({
                            where: {
                                itemId_batchNumber: {
                                    itemId: item.itemId,
                                    batchNumber: item.batchNumber
                                }
                            },
                            update: {}, // We'll update the quantity via recordMovement which now handles batches
                            create: {
                                companyId,
                                itemId: item.itemId,
                                batchNumber: item.batchNumber,
                                initialQuantity: 0, // Will be updated by recordMovement
                                currentQuantity: 0,
                                status: 'Active'
                            }
                        });
                        batchId = batch.id;
                    }

                    // Record stock movement (updates both Item and BatchInventory)
                    await InventoryService.recordMovement(tx, {
                        itemId: item.itemId,
                        quantity: item.quantityReceived,
                        type: 'Purchase',
                        referenceType: 'goods_receipt',
                        referenceId: goodsReceipt.id,
                        companyId,
                        createdById: receivedBy,
                        notes: `Stock received via ${grnNumber}${item.batchNumber ? ` (Batch: ${item.batchNumber})` : ''}`,
                        batchId
                    });
                }

                // 3. Update PO item received quantities
                const poItem = purchaseOrder.items.find(pi => pi.itemId === item.itemId);
                if (poItem) {
                    await tx.purchaseOrderItem.update({
                        where: { id: poItem.id },
                        data: {
                            receivedQty: { increment: item.quantityReceived },
                        },
                    });
                }
            }

            // 4. Update PO overall status
            const advancedStatuses = ['Billed', 'PartialPaid', 'Closed'];
            let finalPoStatus = purchaseOrder.status;

            if (!advancedStatuses.includes(purchaseOrder.status)) {
                finalPoStatus = (status === 'FullyReceived') ? 'Received' : 'PartialReceived';
                await tx.purchaseOrder.update({
                    where: { id: purchaseOrderId },
                    data: { status: finalPoStatus },
                });
            }

            return { goodsReceipt, finalPoStatus };
        });

        res.status(201).json({
            success: true,
            message: "Goods receipt created successfully",
            data: result.goodsReceipt,
            poStatus: result.finalPoStatus,
        });
    } catch (err) {
        handleError(res, err, "Failed to create goods receipt");
    }
};

/**
 * Get all goods receipts
 */
export const getAllGoodsReceipts = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { vendorId, purchaseOrderId, status, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (vendorId) where.vendorId = vendorId;
        if (purchaseOrderId) where.purchaseOrderId = purchaseOrderId;
        if (status) where.status = status;

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [receipts, total] = await Promise.all([
            prisma.goodsReceipt.findMany({
                where,
                include: {
                    purchaseOrder: { select: { id: true, poNumber: true } },
                    items: true,
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.goodsReceipt.count({ where }),
        ]);

        res.json({
            success: true,
            data: receipts,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch goods receipts");
    }
};

/**
 * Get goods receipt by ID
 */
export const getGoodsReceiptById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const receipt = await prisma.goodsReceipt.findFirst({
            where: { id, companyId },
            include: {
                purchaseOrder: {
                    include: { vendor: true, items: true },
                },
                items: true,
            },
        });

        if (!receipt) {
            return res.status(404).json({
                success: false,
                message: "Goods receipt not found",
            });
        }

        res.json({ success: true, data: receipt });
    } catch (err) {
        handleError(res, err, "Failed to fetch goods receipt");
    }
};

/**
 * 3-Way Matching: Compare PO, GRN, and Invoice
 */
export const getThreeWayMatch = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { purchaseOrderId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Get purchase order
        const purchaseOrder = await prisma.purchaseOrder.findFirst({
            where: { id: purchaseOrderId, companyId },
            include: { items: true, vendor: true },
        });

        if (!purchaseOrder) {
            return res.status(404).json({
                success: false,
                message: "Purchase order not found",
            });
        }

        // Get all goods receipts for this PO
        const goodsReceipts = await prisma.goodsReceipt.findMany({
            where: { purchaseOrderId, companyId },
            include: { items: true },
        });

        // Calculate received totals per item
        const receivedByItem = {};
        for (const grn of goodsReceipts) {
            for (const item of grn.items) {
                if (!receivedByItem[item.itemId]) {
                    receivedByItem[item.itemId] = {
                        ordered: 0,
                        received: 0,
                        rejected: 0,
                    };
                }
                receivedByItem[item.itemId].received += item.quantityReceived;
                receivedByItem[item.itemId].rejected += item.quantityRejected;
            }
        }

        // Build comparison
        const comparison = purchaseOrder.items.map(poItem => {
            const received = receivedByItem[poItem.itemId] || {
                received: 0,
                rejected: 0,
            };

            return {
                itemId: poItem.itemId,
                description: poItem.description,
                poQuantity: poItem.quantity,
                poRate: poItem.rate,
                poAmount: poItem.amount,
                receivedQuantity: received.received,
                rejectedQuantity: received.rejected,
                pendingQuantity: poItem.quantity - received.received,
                matchStatus: poItem.quantity === received.received
                    ? 'Full Match'
                    : received.received > 0
                        ? 'Partial Match'
                        : 'No Match',
            };
        });

        // Overall match status
        const allMatched = comparison.every(c => c.matchStatus === 'Full Match');
        const someMatched = comparison.some(c => c.matchStatus !== 'No Match');

        res.json({
            success: true,
            data: {
                purchaseOrder: {
                    id: purchaseOrder.id,
                    poNumber: purchaseOrder.poNumber,
                    vendorName: purchaseOrder.vendor?.name,
                    totalAmount: purchaseOrder.totalAmount,
                    status: purchaseOrder.status,
                },
                goodsReceipts: goodsReceipts.map(grn => ({
                    id: grn.id,
                    grnNumber: grn.grnNumber,
                    receiptDate: grn.receiptDate,
                    totalReceived: grn.totalQuantityReceived,
                    status: grn.status,
                })),
                items: comparison,
                overallStatus: allMatched ? 'Fully Matched' : someMatched ? 'Partially Matched' : 'Not Matched',
                readyForBilling: allMatched,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to perform 3-way matching");
    }
};

/**
 * Mark goods receipt as inspected
 */
export const markAsInspected = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const inspectedBy = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const receipt = await prisma.goodsReceipt.findFirst({
            where: { id, companyId },
        });

        if (!receipt) {
            return res.status(404).json({
                success: false,
                message: "Goods receipt not found",
            });
        }

        const updated = await prisma.goodsReceipt.update({
            where: { id },
            data: {
                status: 'Inspected',
                inspectedBy,
            },
        });

        res.json({
            success: true,
            message: "Goods receipt marked as inspected",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to mark as inspected");
    }
};

/**
 * Delete goods receipt and restore stock
 */
export const deleteGoodsReceipt = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const receipt = await prisma.goodsReceipt.findFirst({
            where: { id, companyId },
            include: { items: true }
        });

        if (!receipt) {
            return res.status(404).json({ success: false, message: "Goods receipt not found" });
        }

        await prisma.$transaction(async (tx) => {
            // 1. Revert stock movements
            await InventoryService.revertMovement(tx, {
                referenceType: 'goods_receipt',
                referenceId: receipt.id,
                companyId,
                notes: `Stock restoration due to deletion of ${receipt.grnNumber}`
            });

            // 2. Decrement received quantities on PO items
            for (const item of receipt.items) {
                if (item.itemId && item.quantityReceived > 0) {
                    const poItem = await tx.purchaseOrderItem.findFirst({
                        where: {
                            purchaseOrderId: receipt.purchaseOrderId,
                            itemId: item.itemId
                        }
                    });

                    if (poItem) {
                        await tx.purchaseOrderItem.update({
                            where: { id: poItem.id },
                            data: {
                                receivedQty: { decrement: item.quantityReceived }
                            }
                        });
                    }
                }
            }

            // 3. Delete the Goods Receipt (will cascade to items if configured, else manual)
            // Checking schema again... GoodsReceiptItem has onDelete: Cascade if standard
            await tx.goodsReceipt.delete({
                where: { id }
            });

            // 4. Update PO status back if necessary (simplified: set to Partial if not all deleted, or back to Sent)
            const remainingReceipts = await tx.goodsReceipt.count({
                where: { purchaseOrderId: receipt.purchaseOrderId }
            });

            await tx.purchaseOrder.update({
                where: { id: receipt.purchaseOrderId },
                data: {
                    status: remainingReceipts > 0 ? 'PartialReceived' : 'Sent'
                }
            });
        });

        res.json({
            success: true,
            message: "Goods receipt deleted and stock restored successfully"
        });
    } catch (err) {
        handleError(res, err, "Failed to delete goods receipt");
    }
};

export default {
    createGoodsReceipt,
    getAllGoodsReceipts,
    getGoodsReceiptById,
    getThreeWayMatch,
    markAsInspected,
    deleteGoodsReceipt,
};
