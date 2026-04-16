// src/controllers/vendorPortal/billAcknowledgementController.js
import VendorAcknowledgementService from '../../services/vendor/vendorAcknowledgementService.js';
import prisma from '../../utils/prisma.js';

/**
 * Get bills awaiting vendor acknowledgement
 */
export const getAwaitingBills = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;

        const bills = await prisma.vendorTransaction.findMany({
            where: {
                vendorId,
                companyId,
                transactionType: 'Purchase',
                status: 'AwaitingApproval'
            },
            orderBy: { date: 'desc' }
        });

        // Enrich with PO Status for UI Logic
        const enrichedBills = await Promise.all(bills.map(async (bill) => {
            if (bill.metadata && bill.metadata.sourcePurchaseOrderId) {
                const po = await prisma.purchaseOrder.findUnique({
                    where: { id: bill.metadata.sourcePurchaseOrderId },
                    select: { status: true, poNumber: true }
                });
                return { ...bill, poStatus: po?.status, poNumber: po?.poNumber };
            }
            return bill;
        }));

        res.json({ success: true, bills: enrichedBills });
    } catch (err) {
        console.error("[getAwaitingBills] Error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Approve/Acknowledge a bill
 */
export const acknowledgeBill = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;
        const { id } = req.params;

        const { updatedBill: bill } = await VendorAcknowledgementService.acknowledgeBill(id, vendorId, companyId);
        res.json({ success: true, bill, message: "Bill acknowledged and outstanding updated" });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
};

/**
 * Dispute a bill
 */
export const disputeBill = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;
        const { id } = req.params;
        const { reason } = req.body;

        if (!reason) return res.status(400).json({ success: false, message: "Dispute reason is required" });

        const { updatedBill: bill } = await VendorAcknowledgementService.disputeBill(id, vendorId, companyId, reason);
        res.json({ success: true, bill, message: "Bill marked as disputed" });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
};

/**
 * Batch acknowledge bills
 */
export const batchAcknowledgeBills = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;

        const { billIds } = req.body;

        if (!Array.isArray(billIds)) return res.status(400).json({ success: false, message: "billIds array is required" });

        const results = await Promise.all(billIds.map(async (id) => {
            try {
                return await VendorAcknowledgementService.acknowledgeBill(id, vendorId, companyId);
            } catch (e) {
                return { id, error: e.message };
            }
        }));

        res.json({ success: true, results });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get recent activity (Approved/Disputed/Paid bills)
 */
export const getRecentActivity = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;

        const bills = await prisma.vendorTransaction.findMany({
            where: {
                vendorId,
                companyId,
                transactionType: 'Purchase',
                status: { in: ['Pending', 'Disputed', 'Paid', 'Partial'] }
            },
            take: 5,
            orderBy: { updatedAt: 'desc' }
        });

        res.json({ success: true, bills });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
