// controllers/creditNote/creditNoteController.js
import prisma from "../../utils/prisma.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";
import auditService from "../../services/audit/AuditService.js";
import { doubleEntryService } from "../../services/accounting/doubleEntryService.js";

// CREATE CREDIT NOTE
export const createCreditNote = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const {
            customerId, invoiceId, referenceNumber, date, items, reason, notes,
            // ===== Transport Details =====
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName,
            // ===== Shipping Address =====
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone
        } = req.body;

        if (!companyId) return res.status(400).json({ success: false, message: "No active company selected" });
        if (!customerId) return res.status(400).json({ success: false, message: "Customer is required" });

        // Get createdById
        let createdById = userId;
        if (!createdById) {
            const company = await prisma.company.findUnique({ where: { id: companyId }, select: { createdById: true } });
            createdById = company?.createdById;
        }

        // Verify customer
        const customer = await prisma.customer.findFirst({ where: { id: customerId, companyId } });
        if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });

        // Generate credit note number atomically via service
        const creditNoteNumber = await prisma.$transaction(async (tx) => {
            return await DocumentNumberService.generateNextNumber(tx, companyId, 'CREDIT_NOTE');
        });

        // Calculate totals
        let subtotal = 0, taxAmount = 0;
        if (items?.length) {
            items.forEach(item => {
                const lineTotal = (item.quantity || 1) * (item.rate || 0);
                subtotal += lineTotal;
                taxAmount += lineTotal * ((item.taxRate || 0) / 100);
            });
        }
        const totalAmount = subtotal + taxAmount;

        const creditNote = await prisma.creditNote.create({
            data: {
                companyId,
                customerId,
                invoiceId: invoiceId || null,
                creditNoteNumber,
                referenceNumber,
                date: date ? new Date(date) : new Date(),
                subtotal,
                taxAmount,
                totalAmount,
                balanceAmount: totalAmount,
                reason,
                notes,
                createdById,
                // ===== Transport Details =====
                vehicleNumber: vehicleNumber || null,
                driverName: driverName || null,
                driverLicense: driverLicense || null,
                driverMobile: driverMobile || null,
                truckOwner: truckOwner || null,
                engineNumber: engineNumber || null,
                chassisNumber: chassisNumber || null,
                transporterName: transporterName || null,
                transporterPhone: transporterPhone || null,
                biltyNumber: biltyNumber || null,
                saleOrderNumber: saleOrderNumber || null,
                reverseCharge: reverseCharge || false,
                salesPersonName: salesPersonName || null,
                // ===== Shipping Address =====
                shippingName: shippingName || null,
                shippingAddress: shippingAddress || null,
                shippingCity: shippingCity || null,
                shippingState: shippingState || null,
                shippingPincode: shippingPincode || null,
                shippingGstin: shippingGstin || null,
                shippingPhone: shippingPhone || null,
                items: items?.length ? {
                    create: items.map(item => ({
                        itemId: item.itemId || null,
                        description: item.description || item.title,
                        quantity: item.quantity || 1,
                        rate: item.rate || 0,
                        taxRate: item.taxRate || 0,
                        amount: (item.quantity || 1) * (item.rate || 0) * (1 + (item.taxRate || 0) / 100),
                        // Enhanced Fields (GST Compliance)
                        hsnCode: item.hsnCode || item.item?.hsnCode || null,
                        unit: item.unit || item.item?.unit || 'Nos'
                    }))
                } : undefined
            },
            include: { customer: true, items: true }
        });

        res.status(201).json({ success: true, creditNote });

        // Post-Transaction Actions
        setImmediate(async () => {
            try {
                // Fetch full credit note with items and customer for ledger
                const fullCreditNote = await prisma.creditNote.findUnique({
                    where: { id: creditNote.id },
                    include: { customer: true }
                });

                // 1. Add Ledger Entry
                await doubleEntryService.createCreditNoteEntry(fullCreditNote, companyId);

                // 2. Audit Log
                await auditService.logDocumentAction({
                    document: fullCreditNote,
                    type: 'creditNote',
                    action: 'CREATE',
                    userId,
                    req
                });
            } catch (postError) {
                console.error("❌ Post-credit note creation tasks failed:", postError.message);
            }
        });
    } catch (err) {
        console.error("❌ createCreditNote error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL CREDIT NOTES
export const getAllCreditNotes = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const { status, customerId } = req.query;

        const creditNotes = await prisma.creditNote.findMany({
            where: {
                companyId,
                ...(status && { status }),
                ...(customerId && { customerId })
            },
            orderBy: { createdAt: "desc" },
            include: { customer: { select: { id: true, name: true } } }
        });

        res.json({ success: true, creditNotes });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET CREDIT NOTE BY ID
export const getCreditNoteById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const creditNote = await prisma.creditNote.findFirst({
            where: { id, companyId },
            include: { customer: true, invoice: true, items: true }
        });

        if (!creditNote) return res.status(404).json({ success: false, message: "Credit note not found" });

        res.json({ success: true, creditNote });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE CREDIT NOTE
export const updateCreditNote = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            referenceNumber, reason, notes, status,
            // ===== Transport Details =====
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName,
            // ===== Shipping Address =====
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone
        } = req.body;

        const existing = await prisma.creditNote.findFirst({ where: { id, companyId } });
        if (!existing) return res.status(404).json({ success: false, message: "Credit note not found" });

        // Only allow updates when in Open status
        if (existing.status !== "Open") {
            return res.status(400).json({
                success: false,
                message: "Can only update credit notes in Open status",
            });
        }

        const creditNote = await prisma.creditNote.update({
            where: { id },
            data: {
                referenceNumber,
                reason,
                notes,
                status,
                // ===== Transport Details =====
                vehicleNumber,
                driverName,
                driverLicense,
                driverMobile,
                truckOwner,
                engineNumber,
                chassisNumber,
                transporterName,
                transporterPhone,
                biltyNumber,
                saleOrderNumber,
                reverseCharge,
                salesPersonName,
                // ===== Shipping Address =====
                shippingName,
                shippingAddress,
                shippingCity,
                shippingState,
                shippingPincode,
                shippingGstin,
                shippingPhone,
            },
            include: { customer: true, items: true }
        });

        res.json({ success: true, creditNote });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE CREDIT NOTE
export const deleteCreditNote = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.creditNote.findFirst({ where: { id, companyId } });
        if (!existing) return res.status(404).json({ success: false, message: "Credit note not found" });

        await prisma.creditNote.delete({ where: { id } });
        res.json({ success: true, message: "Credit note deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// APPLY CREDIT NOTE TO INVOICE
export const applyCreditNote = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { invoiceId, amount } = req.body;

        const creditNote = await prisma.creditNote.findFirst({ where: { id, companyId } });
        if (!creditNote) return res.status(404).json({ success: false, message: "Credit note not found" });

        if (amount > creditNote.balanceAmount) {
            return res.status(400).json({ success: false, message: "Amount exceeds credit note balance" });
        }

        const invoice = await prisma.invoice.findFirst({ where: { id: invoiceId, companyId } });
        if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

        // Apply to invoice
        const newPaidAmount = invoice.paidAmount + amount;
        const newInvoiceStatus = newPaidAmount >= invoice.total ? "PAID" : "PARTIAL";

        await prisma.invoice.update({
            where: { id: invoiceId },
            data: { paidAmount: newPaidAmount, status: newInvoiceStatus }
        });

        // Update credit note
        const newApplied = creditNote.appliedAmount + amount;
        const newBalance = creditNote.totalAmount - newApplied;
        const newStatus = newBalance <= 0 ? "Closed" : "Open";

        await prisma.creditNote.update({
            where: { id },
            data: { appliedAmount: newApplied, balanceAmount: newBalance, status: newStatus }
        });

        res.json({ success: true, message: "Credit note applied" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
