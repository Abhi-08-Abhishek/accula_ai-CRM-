// controllers/billController.js
import prisma from "../../utils/prisma.js";
import { notifyBillCreated } from "../../services/notification/notificationEventEmitter.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";
import doubleEntryService from "../../services/accounting/doubleEntryService.js";
import auditService from "../../services/audit/AuditService.js";
import tdsService from "../../services/tax/tdsService.js";

// CREATE BILL (Vendor Transaction)
export const createBill = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const { vendorId, referenceNumber, date, dueDate, items, notes, gstAmount, totalAmount, description, costCenterId } = req.body;

        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        if (!vendorId)
            return res.status(400).json({ success: false, message: "Vendor is required" });

        // Get createdById
        let createdBy = userId;
        if (!createdBy) {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { createdById: true }
            });
            if (!company) return res.status(400).json({ success: false, message: "Company not found" });
            createdBy = company.createdById;
        }

        // Verify vendor exists
        const vendor = await prisma.vendor.findFirst({ where: { id: vendorId, companyId } });
        if (!vendor)
            return res.status(404).json({ success: false, message: "Vendor not found" });

        // Calculate amounts from items if provided
        let calculatedTotal = totalAmount || 0;
        let calculatedGst = gstAmount || 0;

        if (items && items.length > 0) {
            calculatedTotal = items.reduce((sum, item) => {
                const itemTotal = (item.quantity || 0) * (item.rate || 0);
                const itemGst = itemTotal * ((item.gstRate || 0) / 100);
                return sum + itemTotal + itemGst;
            }, 0);
            calculatedGst = items.reduce((sum, item) => {
                const itemTotal = (item.quantity || 0) * (item.rate || 0);
                return sum + (itemTotal * ((item.gstRate || 0) / 100));
            }, 0);
        }

        // Generate Reference Number atomically via service if not provided
        let finalReferenceNumber = referenceNumber;
        if (!finalReferenceNumber) {
            finalReferenceNumber = await prisma.$transaction(async (tx) => {
                return await DocumentNumberService.generateNextNumber(tx, companyId, 'BILL');
            });
        }

        // PO Auto-matching logic
        const matchingPo = await prisma.purchaseOrder.findFirst({
            where: {
                companyId,
                vendorId,
                totalAmount: { equals: calculatedTotal },
                status: { in: ['Sent', 'Acknowledged', 'PartialReceived', 'Received'] }
            },
            orderBy: { createdAt: 'desc' }
        });

        // ═══════════════════════════════════════════
        // TDS Auto-Calculation (if vendor has TDS enabled)
        // ═══════════════════════════════════════════
        let tdsAmount = 0;
        let tdsSectionUsed = null;
        let tdsRateUsed = 0;
        let tdsNatureOfPaymentUsed = null;

        if (vendor.tdsApplicable && vendor.tdsSection) {
            const baseAmountForTds = calculatedTotal - calculatedGst; // TDS on base amount excl. GST

            // Calculate annual aggregate for the current fiscal year (April to March)
            const now = new Date();
            const startOfFY = now.getMonth() >= 3
                ? new Date(now.getFullYear(), 3, 1)
                : new Date(now.getFullYear() - 1, 3, 1);

            const aggregateData = await prisma.vendorTransaction.aggregate({
                where: {
                    vendorId,
                    companyId,
                    transactionType: 'Purchase',
                    date: { gte: startOfFY }
                },
                _sum: { amount: true }
            });
            const annualAggregate = aggregateData._sum.amount || 0;

            const tdsResult = tdsService.calculateTDS({
                amount: baseAmountForTds,
                tdsSection: vendor.tdsSection,
                tdsRate: vendor.tdsRate || undefined,
                hasPan: !!vendor.pan,
                annualAggregate
            });
            tdsAmount = tdsResult.tdsAmount;
            tdsSectionUsed = tdsResult.tdsSection;
            tdsRateUsed = tdsResult.tdsRate;
            tdsNatureOfPaymentUsed = tdsResult.natureOfPayment;
        }

        // Create bill as VendorTransaction (AwaitingApproval or Pending)
        const bill = await prisma.vendorTransaction.create({
            data: {
                vendorId,
                companyId,
                transactionType: "Purchase",
                referenceNumber: finalReferenceNumber,
                date: new Date(date || Date.now()),
                dueDate: dueDate ? new Date(dueDate) : null,
                amount: calculatedTotal - calculatedGst,
                gstAmount: calculatedGst,
                totalAmount: calculatedTotal,
                balanceAmount: calculatedTotal - tdsAmount, // Net payable after TDS
                paidAmount: 0,
                tdsAmount,
                tdsSection: tdsSectionUsed,
                tdsRate: tdsRateUsed,
                natureOfPayment: tdsNatureOfPaymentUsed,
                status: "AwaitingApproval",
                description: description || notes,
                notes,
                metadata: {
                    items: items || [],
                    autoMatchedPoId: matchingPo?.id || null,
                    isSaaSInitiated: true,
                    tds: tdsAmount > 0 ? {
                        section: tdsSectionUsed,
                        rate: tdsRateUsed,
                        amount: tdsAmount,
                        natureOfPayment: tdsNatureOfPaymentUsed
                    } : null
                },
                createdBy,
                costCenterId: costCenterId || null
            },
            include: { vendor: true, costCenter: true }
        });

        // NOTE: Vendor Outstanding and Ledger Entry are now handled by VendorAcknowledgementService.acknowledgeBill
        // or by manual approval in billApprovalController.js to ensure the vendor has seen the bill.

        // Post-Transaction Actions
        setImmediate(async () => {
            try {
                // 1. Update Vendor Outstanding
                await prisma.vendor.update({
                    where: { id: vendorId, companyId },
                    data: {
                        outstandingAmount: { increment: calculatedTotal },
                        totalPurchases: { increment: calculatedTotal },
                        lastPurchaseDate: new Date()
                    }
                });

                // 2. Add Ledger Entry (Double Entry)
                await doubleEntryService.createVendorBillEntry({
                    id: bill.id,
                    vendorId: bill.vendorId,
                    totalAmount: bill.totalAmount,
                    gstAmount: bill.gstAmount,
                    tdsAmount: bill.tdsAmount,
                    referenceNumber: bill.referenceNumber,
                    date: bill.date,
                    description: bill.description,
                    vendor: bill.vendor
                }, companyId);

                // 3. Audit Log
                await auditService.logDocumentAction({
                    document: bill,
                    type: 'bill',
                    action: 'CREATE',
                    userId,
                    req
                });
            } catch (postError) {
                console.error("❌ Post-bill creation tasks failed:", postError.message);
            }
        });

        return res.status(201).json({ success: true, message: "Bill created successfully", bill });
    } catch (err) {
        console.error("❌ createBill error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL BILLS
export const getAllBills = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const bills = await prisma.vendorTransaction.findMany({
            where: { companyId, transactionType: "Purchase" },
            orderBy: { date: "desc" },
            include: {
                vendor: { select: { id: true, name: true, vendorCode: true } },
                costCenter: { select: { id: true, name: true, code: true } }
            }
        });

        res.json({ success: true, bills });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET BILL BY ID
export const getBillById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const bill = await prisma.vendorTransaction.findFirst({
            where: { id, companyId, transactionType: "Purchase" },
            include: { vendor: true, costCenter: true }
        });

        if (!bill)
            return res.status(404).json({ success: false, message: "Bill not found" });

        res.json({ success: true, bill });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE BILL
export const updateBill = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { referenceNumber, date, dueDate, items, notes, description, status, costCenterId } = req.body;

        const existing = await prisma.vendorTransaction.findFirst({
            where: { id, companyId, transactionType: "Purchase" }
        });
        if (!existing)
            return res.status(404).json({ success: false, message: "Bill not found" });

        let updateData = { referenceNumber, date: date ? new Date(date) : undefined, dueDate: dueDate ? new Date(dueDate) : null, notes, description, status, costCenterId };

        if (items && items.length > 0) {
            const calculatedTotal = items.reduce((sum, item) => {
                const itemTotal = (item.quantity || 0) * (item.rate || 0);
                const itemGst = itemTotal * ((item.gstRate || 0) / 100);
                return sum + itemTotal + itemGst;
            }, 0);
            updateData.totalAmount = calculatedTotal;
            updateData.balanceAmount = calculatedTotal - existing.paidAmount;
            updateData.metadata = { items };
        }

        const bill = await prisma.vendorTransaction.update({
            where: { id },
            data: updateData,
            include: { vendor: true }
        });

        res.json({ success: true, bill });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE BILL
export const deleteBill = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const bill = await prisma.vendorTransaction.findFirst({
            where: { id, companyId, transactionType: "Purchase" }
        });
        if (!bill)
            return res.status(404).json({ success: false, message: "Bill not found" });

        // Update vendor outstanding ONLY if the bill was already acknowledged/pending/paid
        if (['Pending', 'Paid', 'Partial'].includes(bill.status)) {
            await prisma.vendor.update({
                where: { id: bill.vendorId, companyId }, // Multi-tenant safety
                data: {
                    outstandingAmount: { decrement: bill.balanceAmount },
                    totalPurchases: { decrement: bill.totalAmount }
                }
            });
        }

        await prisma.vendorTransaction.delete({ where: { id } });
        res.json({ success: true, message: "Bill deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// RECORD PAYMENT FOR BILL
export const recordBillPayment = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const { id } = req.params;
        const { amount, paymentDate, paymentMethod, reference, notes, mode } = req.body; // Added mode

        const bill = await prisma.vendorTransaction.findFirst({
            where: { id, companyId, transactionType: "Purchase" }
        });
        if (!bill)
            return res.status(404).json({ success: false, message: "Bill not found" });

        // Unified Payment Engine: Delegate to VendorPaymentService
        const vendorPaymentService = (await import("../../services/vendor/vendorPaymentService.js")).default;

        // Check if Gateway Payment
        if (mode === 'online' && ['BankTransfer', 'UPI'].includes(paymentMethod)) {
            const gatewayResult = await vendorPaymentService.createGatewayPayment({
                vendorId: bill.vendorId,
                amount: parseFloat(amount),
                method: paymentMethod,
                notes,
                billId: id,
                paymentDate: paymentDate || new Date()
            }, companyId, userId);

            return res.json({
                success: true,
                payment: gatewayResult.payment,
                paymentLink: gatewayResult.paymentLink,
                message: "Gateway payment initiated",
                isGateway: true
            });
        }

        // Manual Payment Recording
        const payment = await vendorPaymentService.createPayment({
            vendorId: bill.vendorId,
            amount: parseFloat(amount),
            method: paymentMethod || 'BankTransfer',
            referenceNumber: reference,
            notes,
            billId: id, // Explicit link to standalone bill
            paymentDate: paymentDate || new Date()
        }, companyId, userId);

        res.json({ success: true, payment, message: "Industrial-grade payment recorded successfully" });
    } catch (err) {
        console.error("❌ recordBillPayment error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Generate a payment link for a bill
 */
export const generatePaymentLink = async (req, res) => {
    try {
        const { id } = req.params;
        const companyId = req.auth.companyId;
        const userId = req.auth.userId || 'SYSTEM';

        const vendorPaymentService = (await import("../../services/vendor/vendorPaymentService.js")).default;
        const result = await vendorPaymentService.generatePaymentLink(id, companyId, userId);

        res.json({
            success: true,
            message: 'Payment link generated successfully',
            paymentLink: result.paymentLink,
            paymentId: result.paymentId
        });
    } catch (error) {
        console.error(`❌ generatePaymentLink error: ${error.message}`);
        res.status(500).json({ success: false, message: error.message });
    }
};
