/**
 * Bill Approval Controller - Enterprise P2P Workflow
 * 
 * Handles the auto-approval of vendor bills based on 3-way matching:
 * PO ↔ GRN ↔ Invoice
 */

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import doubleEntryService from "../../services/accounting/doubleEntryService.js";
import vendorAcknowledgementService from "../../services/vendor/vendorAcknowledgementService.js";

const logger = createLogger("BillApproval");

/**
 * Process vendor bill submission with 3-way matching
 * Auto-approves if within tolerance, requires manual review otherwise
 */
export const processVendorBill = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const billId = req.params.id || req.params.billId; // Support both :id and :billId routes

        // Get bill with PO reference
        const bill = await prisma.vendorBillSubmission.findFirst({
            where: { id: billId, companyId },
            include: {
                purchaseOrder: {
                    include: { items: true, vendor: true }
                },
                vendor: true
            },
        });

        if (!bill) {
            const transaction = await prisma.vendorTransaction.findFirst({
                where: { id: billId, companyId, status: "AwaitingApproval" }
            });

            if (transaction) {
                return res.json({
                    success: true,
                    autoApproved: false,
                    isManual: true,
                    message: "Manual Bill - 3-Way matching not applicable for company-created bills",
                });
            }

            return res.status(404).json({ success: false, message: "Bill submission not found" });
        }

        if (!bill.purchaseOrderId) {
            // Bill without PO - requires manual review
            await prisma.vendorBillSubmission.update({
                where: { id: billId },
                data: { status: "InReview" },
            });
            return res.json({
                success: true,
                autoApproved: false,
                message: "Bill requires manual review - no PO reference",
            });
        }

        // Get 3-way match data
        const matchResult = await getThreeWayMatchData(companyId, bill.purchaseOrderId, bill.totalAmount);

        // Get company P2P settings
        const settings = await prisma.paymentAutomationConfig.findUnique({
            where: { companyId },
        }) || {
            quantityTolerancePercent: 5,
            amountTolerancePercent: 2,
            autoApproveBillOnMatch: true,
            defaultPaymentTermDays: 30
        };

        // Check if within tolerance
        const withinQuantityTolerance = matchResult.items.every(item => {
            if (item.poQuantity === 0) return true;
            const variance = Math.abs(item.poQuantity - item.receivedQuantity) / item.poQuantity * 100;
            return variance <= settings.quantityTolerancePercent;
        });

        const withinAmountTolerance = (() => {
            if (bill.purchaseOrder.totalAmount === 0) return true;
            const variance = Math.abs(bill.purchaseOrder.totalAmount - bill.totalAmount) / bill.purchaseOrder.totalAmount * 100;
            return variance <= settings.amountTolerancePercent;
        })();

        const withinTolerance = withinQuantityTolerance && withinAmountTolerance && matchResult.readyForBilling;

        // Check auto-approval limits
        const underAutoApproveLimit = !settings.autoApproveBillUpTo || bill.totalAmount <= settings.autoApproveBillUpTo;

        if (withinTolerance && settings.autoApproveBillOnMatch && underAutoApproveLimit) {
            // Auto-approve bill
            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + (settings.defaultPaymentTermDays || 30));

            // Create VendorTransaction (actual Bill record)
            const vendorTransaction = await prisma.vendorTransaction.create({
                data: {
                    vendorId: bill.vendorId,
                    companyId,
                    transactionType: "Purchase",
                    referenceNumber: bill.billNumber,
                    date: bill.billDate,
                    dueDate,
                    amount: bill.totalAmount,
                    totalAmount: bill.totalAmount,
                    balanceAmount: bill.totalAmount,
                    paidAmount: 0,
                    status: "Pending",
                    description: `Bill for PO ${bill.purchaseOrder.poNumber}`,
                    metadata: {
                        poNumber: bill.purchaseOrder.poNumber,
                        matchResult: matchResult.overallStatus,
                        autoApproved: true
                    },
                    createdBy: req.auth.userId || req.auth.employeeId || "system"
                },
            });

            // Update vendor outstanding
            await prisma.vendor.update({
                where: { id: bill.vendorId, companyId },
                data: {
                    outstandingAmount: { increment: bill.totalAmount },
                    totalPurchases: { increment: bill.totalAmount },
                    lastPurchaseDate: new Date()
                }
            });

            // 1.5 Add Ledger Entry (Double Entry)
            try {
                await doubleEntryService.createVendorBillEntry({
                    id: vendorTransaction.id,
                    vendorId: vendorTransaction.vendorId,
                    totalAmount: vendorTransaction.totalAmount,
                    gstAmount: vendorTransaction.gstAmount,
                    referenceNumber: vendorTransaction.referenceNumber,
                    date: vendorTransaction.date,
                    description: vendorTransaction.description
                }, companyId);
            } catch (ledgerError) {
                logger.error(`❌ Failed to create ledger entry for auto-approved bill ${bill.billNumber}:`, ledgerError.message);
            }

            // Update PO status to Billed
            await prisma.purchaseOrder.update({
                where: { id: bill.purchaseOrderId },
                data: { status: "Billed" },
            });

            // Update bill submission
            await prisma.vendorBillSubmission.update({
                where: { id: billId },
                data: {
                    status: "Converted",
                    convertedBillId: vendorTransaction.id,
                    reviewedAt: new Date(),
                    reviewNotes: `Auto-approved: 3-way match passed (${matchResult.overallStatus})`,
                },
            });

            logger.info(`Bill ${bill.billNumber} auto-approved for PO ${bill.purchaseOrder.poNumber}`);

            return res.json({
                success: true,
                autoApproved: true,
                message: "Bill auto-approved based on 3-way match",
                vendorTransaction,
                matchResult,
            });
        }

        // Needs manual review
        await prisma.vendorBillSubmission.update({
            where: { id: billId },
            data: { status: "InReview" },
        });

        const reasons = [];
        if (!withinQuantityTolerance) reasons.push("Quantity variance exceeds tolerance");
        if (!withinAmountTolerance) reasons.push("Amount variance exceeds tolerance");
        if (!matchResult.readyForBilling) reasons.push("GRN not complete");
        if (!underAutoApproveLimit) reasons.push(`Amount exceeds auto-approval limit (${settings.autoApproveBillUpTo})`);

        logger.info(`Bill ${bill.billNumber} requires manual review: ${reasons.join(", ")}`);

        return res.json({
            success: true,
            autoApproved: false,
            message: "Bill requires manual review due to variance",
            reasons,
            matchResult,
        });
    } catch (err) {
        logger.error("Process vendor bill error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Manually approve a vendor bill
 */
export const approveBillManually = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const billId = req.params.id || req.params.billId; // Support both :id and :billId routes
        const { notes } = req.body;
        const reviewedBy = req.auth.userId || req.auth.employeeId;

        let bill = await prisma.vendorBillSubmission.findFirst({
            where: { id: billId, companyId },
            include: { purchaseOrder: true, vendor: true },
        });

        // If not found in submissions, check VendorTransaction (manual bills)
        if (!bill) {
            const transaction = await prisma.vendorTransaction.findFirst({
                where: { id: billId, companyId, status: "AwaitingApproval" },
                include: { vendor: true }
            });

            if (!transaction) {
                return res.status(404).json({ success: false, message: "Bill not found or not in a state for approval" });
            }

            // Force acknowledge the manual bill
            const updatedTx = await vendorAcknowledgementService.acknowledgeBill(billId, transaction.vendorId, companyId);

            return res.json({
                success: true,
                message: "Manual bill approved successfully",
                vendorTransaction: updatedTx,
            });
        }

        if (bill.status === "Converted" || bill.status === "Approved") {
            return res.status(400).json({ success: false, message: "Bill already approved" });
        }

        // Get settings for payment terms
        const settings = await prisma.paymentAutomationConfig.findUnique({
            where: { companyId },
        });

        const dueDate = bill.dueDate || new Date(Date.now() + (settings?.defaultPaymentTermDays || 30) * 24 * 60 * 60 * 1000);

        // Create VendorTransaction
        const vendorTransaction = await prisma.vendorTransaction.create({
            data: {
                vendorId: bill.vendorId,
                companyId,
                transactionType: "Purchase",
                referenceNumber: bill.billNumber,
                date: bill.billDate,
                dueDate,
                amount: bill.totalAmount,
                totalAmount: bill.totalAmount,
                balanceAmount: bill.totalAmount,
                paidAmount: 0,
                status: "Pending",
                description: bill.purchaseOrder
                    ? `Bill for PO ${bill.purchaseOrder.poNumber}`
                    : `Vendor bill ${bill.billNumber}`,
                metadata: {
                    poNumber: bill.purchaseOrder?.poNumber,
                    manuallyApproved: true
                },
                createdBy: reviewedBy || "system"
            },
        });

        // Update vendor outstanding
        await prisma.vendor.update({
            where: { id: bill.vendorId, companyId },
            data: {
                outstandingAmount: { increment: bill.totalAmount },
                totalPurchases: { increment: bill.totalAmount },
                lastPurchaseDate: new Date()
            }
        });

        // 2.5 Add Ledger Entry (Double Entry)
        try {
            await doubleEntryService.createVendorBillEntry({
                id: vendorTransaction.id,
                vendorId: vendorTransaction.vendorId,
                totalAmount: vendorTransaction.totalAmount,
                gstAmount: vendorTransaction.gstAmount,
                referenceNumber: vendorTransaction.referenceNumber,
                date: vendorTransaction.date,
                description: vendorTransaction.description
            }, companyId);
        } catch (ledgerError) {
            logger.error(`❌ Failed to create ledger entry for manually approved bill ${bill.billNumber}:`, ledgerError.message);
        }

        // Update PO status if linked
        if (bill.purchaseOrderId) {
            await prisma.purchaseOrder.update({
                where: { id: bill.purchaseOrderId },
                data: { status: "Billed" },
            });
        }

        // Update bill submission
        await prisma.vendorBillSubmission.update({
            where: { id: billId },
            data: {
                status: "Converted",
                convertedBillId: vendorTransaction.id,
                reviewedBy,
                reviewedAt: new Date(),
                reviewNotes: notes || "Manually approved",
            },
        });

        logger.info(`Bill ${bill.billNumber} manually approved by ${reviewedBy}`);

        res.json({
            success: true,
            message: "Bill approved successfully",
            vendorTransaction,
        });
    } catch (err) {
        logger.error("Manual bill approval error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Reject a vendor bill
 */
export const rejectBill = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const billId = req.params.id || req.params.billId; // Support both :id and :billId routes
        const { reason } = req.body;
        const reviewedBy = req.auth.userId || req.auth.employeeId;

        if (!reason) {
            return res.status(400).json({ success: false, message: "Rejection reason is required" });
        }

        let bill = await prisma.vendorBillSubmission.findFirst({
            where: { id: billId, companyId },
        });

        // If not found in submissions, check VendorTransaction
        if (!bill) {
            const transaction = await prisma.vendorTransaction.findFirst({
                where: { id: billId, companyId, status: "AwaitingApproval" }
            });

            if (!transaction) {
                return res.status(404).json({ success: false, message: "Bill not found or not in a state for rejection" });
            }

            await prisma.vendorTransaction.update({
                where: { id: billId },
                data: { status: "Rejected", notes: reason }
            });

            return res.json({ success: true, message: "Manual bill rejected" });
        }

        if (bill.status === "Converted" || bill.status === "Approved") {
            return res.status(400).json({ success: false, message: "Cannot reject an already approved bill" });
        }

        await prisma.vendorBillSubmission.update({
            where: { id: billId },
            data: {
                status: "Rejected",
                reviewedBy,
                reviewedAt: new Date(),
                reviewNotes: reason,
            },
        });

        logger.info(`Bill ${bill.billNumber} rejected by ${reviewedBy}: ${reason}`);

        res.json({
            success: true,
            message: "Bill rejected",
        });
    } catch (err) {
        logger.error("Reject bill error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get 3-way match data for a PO and invoice amount
 */
async function getThreeWayMatchData(companyId, purchaseOrderId, invoiceAmount = null) {
    // Get purchase order
    const purchaseOrder = await prisma.purchaseOrder.findFirst({
        where: { id: purchaseOrderId, companyId },
        include: { items: true, vendor: true },
    });

    if (!purchaseOrder) {
        return { error: "Purchase order not found" };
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

    // Invoice match (if provided)
    let invoiceMatch = null;
    if (invoiceAmount !== null) {
        const variance = Math.abs(purchaseOrder.totalAmount - invoiceAmount);
        const variancePercent = (variance / purchaseOrder.totalAmount) * 100;
        invoiceMatch = {
            poAmount: purchaseOrder.totalAmount,
            invoiceAmount,
            variance,
            variancePercent: variancePercent.toFixed(2),
            matches: variancePercent <= 2 // 2% tolerance default
        };
    }

    return {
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
        invoiceMatch,
        overallStatus: allMatched ? 'Fully Matched' : someMatched ? 'Partially Matched' : 'Not Matched',
        readyForBilling: allMatched,
    };
}

/**
 * Get pending bills for review
 */
export const getPendingBills = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { status = "Pending,InReview", vendorId, page = 1, limit = 20 } = req.query;

        const where = { companyId };

        if (status) {
            const statuses = status.split(",").map(s => s.trim());
            where.status = { in: statuses };
        }

        if (vendorId) {
            where.vendorId = vendorId;
        }

        const [submissions, totalSubmissions, manualBills] = await Promise.all([
            prisma.vendorBillSubmission.findMany({
                where,
                include: {
                    vendor: { select: { id: true, name: true, vendorCode: true } },
                    purchaseOrder: { select: { id: true, poNumber: true, totalAmount: true } },
                },
                orderBy: { submittedAt: "desc" },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
            }),
            prisma.vendorBillSubmission.count({ where }),
            // Also fetch VendorTransactions that are in AwaitingApproval (manually created by company)
            prisma.vendorTransaction.findMany({
                where: {
                    companyId,
                    status: "AwaitingApproval",
                    transactionType: "Purchase",
                    ...(vendorId ? { vendorId } : {})
                },
                include: {
                    vendor: { select: { id: true, name: true, vendorCode: true } }
                }
            })
        ]);

        // Map manual bills to match the submission format for the frontend
        const mappedManualBills = manualBills.map(b => ({
            id: b.id,
            vendor: b.vendor,
            invoiceNumber: b.referenceNumber,
            invoiceDate: b.date,
            totalAmount: b.amount,
            status: b.status,
            isManual: true, // Flag to identify company-created bills
            matchStatus: 'Manual',
            purchaseOrder: null // We could improve this by fetching PO if metadata exists
        }));

        // Map submissions to match the frontend expectations
        const mappedSubmissions = submissions.map(s => ({
            ...s,
            invoiceNumber: s.billNumber,
            invoiceDate: s.billDate,
            matchStatus: s.status === 'InReview' ? 'Variance Found' : 'Pending Match'
        }));

        const allBills = [...mappedSubmissions, ...mappedManualBills];

        res.json({
            success: true,
            bills: allBills,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: totalSubmissions + manualBills.length,
                totalPages: Math.ceil((totalSubmissions + manualBills.length) / parseInt(limit)),
            },
        });
    } catch (err) {
        logger.error("Get pending bills error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    processVendorBill,
    approveBillManually,
    rejectBill,
    getPendingBills,
};
