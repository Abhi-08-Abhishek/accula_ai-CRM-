/**
 * Pro-forma Invoice Controller
 * 
 * Pro-forma invoices look like real invoices but:
 * - Do NOT affect the General Ledger (no journal entries)
 * - Do NOT deduct inventory/stock
 * - Can be converted to a real invoice (which then triggers accounting + stock)
 */

import prisma from "../../utils/prisma.js";
import { calculateGST } from "../../utils/invoice/gstCalculation.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";
import logger from "../../common/middleware/logger.js";
import { generateInvoicePDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3, generateDownloadUrl } from "../../utils/invoice/s3Upload.js";
import { sendInvoiceNotification } from "../../utils/invoice/sendInvoiceNotification.js";
import tcsService from "../../services/tax/tcsService.js";

// --- Helpers ---
const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(message, err);
    return res.status(status).json({ success: false, message, error: err?.message || err });
};

// ==============================
// CREATE PRO-FORMA INVOICE
// ==============================
export const createProforma = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const {
            customer, items, issueDate, dueDate, notes, isInterState = false,
            currency = 'INR', exchangeRate = 1,
            // Transport Details
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName,
            // Shipping Address
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone
        } = req.body;

        if (!customer || !Array.isArray(items) || items.length === 0)
            return res.status(400).json({
                success: false,
                message: "Customer and at least one item are required",
            });

        const normalizedItems = items.map((i) => ({
            ...i,
            gstRate: i.gstRate ?? 18,
            total: (Number(i.quantity) * Number(i.rate)) - Number(i.discount || 0),
        }));

        // NOTE: No stock validation for pro-forma — these are quotation-style documents
        const { subTotal, cgst, sgst, igst, totalGST, totalAmount } = calculateGST(
            isInterState
        );

        // TCS Calculation
        let tcsAmount = 0;
        let tcsSectionUsed = null;
        let tcsRateUsed = 0;

        const customerId = typeof customer === 'string' ? customer : customer.id;
        const dbCustomer = await prisma.customer.findUnique({ where: { id: customerId } });

        if (dbCustomer?.tcsApplicable && dbCustomer?.tcsSection) {
            const now = issueDate ? new Date(issueDate) : new Date();
            const startOfFY = now.getMonth() >= 3
                ? new Date(now.getFullYear(), 3, 1)
                : new Date(now.getFullYear() - 1, 3, 1);

            const aggregateData = await prisma.invoice.aggregate({
                where: {
                    customerId: customerId,
                    companyId,
                    issueDate: { gte: startOfFY },
                    status: { notIn: ['draft', 'Proforma'] } // Exclude proforma from aggregate? Usually only realized sales count.
                },
                _sum: { totalAmount: true }
            });
            const annualAggregate = aggregateData._sum.totalAmount || 0;

            const tcsResult = tcsService.calculateTCS({
                amount: totalAmount, // Base for TCS is usually Total Invoice Value
                tcsSection: dbCustomer.tcsSection,
                tcsRate: dbCustomer.tcsRate,
                hasPan: !!dbCustomer.pan,
                annualAggregate
            });

            tcsAmount = tcsResult.tcsAmount;
            tcsSectionUsed = tcsResult.tcsSection;
            tcsRateUsed = tcsResult.tcsRate;
        }

        const finalTotalAmount = totalAmount + tcsAmount;

        const invoice = await prisma.$transaction(async (tx) => {
            const invoiceNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'PROFORMA', 3);

            const newInvoice = await tx.invoice.create({
                data: {
                    companyId,
                    customerId: customer,
                    invoiceNumber,
                    issueDate: issueDate ? new Date(issueDate) : new Date(),
                    dueDate: dueDate ? new Date(dueDate) : null,
                    notes,
                    subTotal,
                    subTotal,
                    cgst, sgst, igst, totalGST,
                    totalAmount: finalTotalAmount,
                    tcsAmount,
                    tcsSection: tcsSectionUsed,
                    tcsRate: tcsRateUsed,
                    currency: currency || 'INR',
                    exchangeRate: exchangeRate || 1,
                    baseAmount: finalTotalAmount * (exchangeRate || 1),
                    status: "Proforma",   // <-- Key difference
                    pdfStatus: "pending",
                    // Transport Details
                    vehicleNumber, driverName, driverLicense, driverMobile,
                    truckOwner, engineNumber, chassisNumber, transporterName,
                    transporterPhone, biltyNumber, saleOrderNumber,
                    reverseCharge: reverseCharge === true || reverseCharge === 'true',
                    salesPersonName,
                    // Shipping Address
                    shippingName, shippingAddress, shippingCity, shippingState,
                    shippingPincode, shippingGstin, shippingPhone,
                },
                include: { customer: true, items: true, company: true },
            });

            await tx.invoiceItem.createMany({
                data: normalizedItems.map((item) => ({
                    invoiceId: newInvoice.id,
                    itemId: item.itemId || null,
                    title: item.title,
                    description: item.description,
                    quantity: Number(item.quantity),
                    rate: Number(item.rate),
                    gstRate: item.gstRate,
                    total: item.total,
                    hsnCode: item.hsnCode || null,
                    unit: item.unit || null,
                    discount: Number(item.discount || 0),
                })),
            });

            return newInvoice;
        }, { maxWait: 10000, timeout: 20000 });

        // NO journal entry, NO stock deduction — that's the whole point of pro-forma

        const finalInvoice = await prisma.invoice.findUnique({
            where: { id: invoice.id },
            include: { customer: true, items: true, company: true },
        });

        logger.info(`Pro-forma invoice created: ${invoice.invoiceNumber}`);

        return res.status(201).json({
            success: true,
            message: "Pro-forma invoice created successfully",
            invoice: finalInvoice,
        });
    } catch (err) {
        return handleError(res, err, "Failed to create pro-forma invoice");
    }
};

// ==============================
// GET ALL PRO-FORMA INVOICES
// ==============================
export const getAllProformas = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const { page = 1, limit = 25 } = req.query;
        const skip = (Number(page) - 1) * Number(limit);

        const where = { companyId, status: "Proforma" };

        const [invoices, total] = await Promise.all([
            prisma.invoice.findMany({
                where,
                include: {
                    customer: { select: { name: true, email: true } },
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: Number(limit),
            }),
            prisma.invoice.count({ where }),
        ]);

        return res.json({
            success: true,
            data: invoices,
            total,
            page: Number(page),
            limit: Number(limit),
        });
    } catch (err) {
        return handleError(res, err, "Error fetching pro-forma invoices");
    }
};

// ==============================
// GET PRO-FORMA BY ID
// ==============================
export const getProformaById = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const invoice = await prisma.invoice.findFirst({
            where: { id: req.params.id, companyId, status: "Proforma" },
            include: {
                customer: true,
                items: { include: { item: true } },
                company: true,
            },
        });

        if (!invoice)
            return res.status(404).json({ success: false, message: "Pro-forma invoice not found" });

        return res.json({ success: true, data: invoice });
    } catch (err) {
        return handleError(res, err, "Error fetching pro-forma invoice");
    }
};

// ==============================
// UPDATE PRO-FORMA INVOICE
// ==============================
export const updateProforma = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const existing = await prisma.invoice.findFirst({
            where: { id: req.params.id, companyId, status: "Proforma" },
            include: { items: true },
        });

        if (!existing)
            return res.status(404).json({ success: false, message: "Pro-forma invoice not found" });

        const {
            customer, items, notes, dueDate, isInterState,
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName,
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone
        } = req.body;

        let updatedFields = {};

        // Transport Details
        if (vehicleNumber !== undefined) updatedFields.vehicleNumber = vehicleNumber;
        if (driverName !== undefined) updatedFields.driverName = driverName;
        if (driverLicense !== undefined) updatedFields.driverLicense = driverLicense;
        if (driverMobile !== undefined) updatedFields.driverMobile = driverMobile;
        if (truckOwner !== undefined) updatedFields.truckOwner = truckOwner;
        if (engineNumber !== undefined) updatedFields.engineNumber = engineNumber;
        if (chassisNumber !== undefined) updatedFields.chassisNumber = chassisNumber;
        if (transporterName !== undefined) updatedFields.transporterName = transporterName;
        if (transporterPhone !== undefined) updatedFields.transporterPhone = transporterPhone;
        if (biltyNumber !== undefined) updatedFields.biltyNumber = biltyNumber;
        if (saleOrderNumber !== undefined) updatedFields.saleOrderNumber = saleOrderNumber;
        if (reverseCharge !== undefined) updatedFields.reverseCharge = reverseCharge === true || reverseCharge === 'true';
        if (salesPersonName !== undefined) updatedFields.salesPersonName = salesPersonName;

        // Shipping Address
        if (shippingName !== undefined) updatedFields.shippingName = shippingName;
        if (shippingAddress !== undefined) updatedFields.shippingAddress = shippingAddress;
        if (shippingCity !== undefined) updatedFields.shippingCity = shippingCity;
        if (shippingState !== undefined) updatedFields.shippingState = shippingState;
        if (shippingPincode !== undefined) updatedFields.shippingPincode = shippingPincode;
        if (shippingGstin !== undefined) updatedFields.shippingGstin = shippingGstin;
        if (shippingPhone !== undefined) updatedFields.shippingPhone = shippingPhone;

        if (customer) updatedFields.customerId = typeof customer === 'string' ? customer : customer.id;
        if (notes !== undefined) updatedFields.notes = notes;
        if (dueDate) updatedFields.dueDate = new Date(dueDate);

        // Reset PDF status if anything changed
        if (Object.keys(updatedFields).length > 0) {
            updatedFields.pdfUrl = null;
            updatedFields.pdfStatus = "pending";
        }

        // If items were changed
        if (items && Array.isArray(items)) {
            const normalizedItems = items.map(i => ({
                ...i,
                gstRate: i.gstRate ?? 18,
                total: (Number(i.quantity) * Number(i.rate)) - Number(i.discount || 0),
            }));

            const { subTotal, cgst, sgst, igst, totalGST, totalAmount } =
                calculateGST(normalizedItems, isInterState || false);

            updatedFields = {
                ...updatedFields,
                subTotal, cgst, sgst, igst, totalGST, totalAmount,
            };

            // Recalculate TCS if items changed
            let tcsAmount = 0;
            let tcsSectionUsed = null;
            let tcsRateUsed = 0;

            const targetCustomerId = updatedFields.customerId || existing.customerId;
            const dbCustomer = await prisma.customer.findUnique({ where: { id: targetCustomerId } });

            if (dbCustomer?.tcsApplicable && dbCustomer?.tcsSection) {
                const now = updatedFields.issueDate ? new Date(updatedFields.issueDate) : (existing.issueDate || new Date());
                const startOfFY = now.getMonth() >= 3
                    ? new Date(now.getFullYear(), 3, 1)
                    : new Date(now.getFullYear() - 1, 3, 1);

                const aggregateData = await prisma.invoice.aggregate({
                    where: {
                        customerId: targetCustomerId,
                        companyId,
                        issueDate: { gte: startOfFY },
                        status: { notIn: ['draft', 'Proforma'] }
                    },
                    _sum: { totalAmount: true }
                });
                const annualAggregate = aggregateData._sum.totalAmount || 0;

                const tcsResult = tcsService.calculateTCS({
                    amount: totalAmount,
                    tcsSection: dbCustomer.tcsSection,
                    tcsRate: dbCustomer.tcsRate,
                    hasPan: !!dbCustomer.pan,
                    annualAggregate
                });

                tcsAmount = tcsResult.tcsAmount;
                tcsSectionUsed = tcsResult.tcsSection;
                tcsRateUsed = tcsResult.tcsRate;
            }

            updatedFields = {
                ...updatedFields,
                totalAmount: totalAmount + tcsAmount,
                tcsAmount,
                tcsSection: tcsSectionUsed,
                tcsRate: tcsRateUsed,
                baseAmount: (totalAmount + tcsAmount) * (existing.exchangeRate || 1)
            };

            await prisma.$transaction(async (tx) => {
                await tx.invoiceItem.deleteMany({ where: { invoiceId: existing.id } });
                await tx.invoiceItem.createMany({
                    data: normalizedItems.map((item) => ({
                        invoiceId: existing.id,
                        itemId: item.itemId || null,
                        title: item.title,
                        description: item.description,
                        quantity: Number(item.quantity),
                        rate: Number(item.rate),
                        gstRate: item.gstRate,
                        total: item.total,
                        hsnCode: item.hsnCode || null,
                        unit: item.unit || null,
                        discount: Number(item.discount || 0),
                    })),
                });
            });
        }

        const updated = await prisma.invoice.update({
            where: { id: req.params.id },
            data: updatedFields,
            include: {
                customer: { select: { name: true, email: true, phone: true } },
                items: true,
            },
        });

        return res.json({
            success: true,
            message: "Pro-forma invoice updated successfully",
            data: updated,
        });
    } catch (err) {
        return handleError(res, err, "Error updating pro-forma invoice");
    }
};

// ==============================
// DELETE PRO-FORMA INVOICE
// ==============================
export const deleteProforma = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const invoice = await prisma.invoice.findFirst({
            where: { id: req.params.id, companyId, status: "Proforma" },
        });

        if (!invoice)
            return res.status(404).json({ success: false, message: "Pro-forma invoice not found" });

        await prisma.$transaction(async (tx) => {
            await tx.invoiceItem.deleteMany({ where: { invoiceId: invoice.id } });
            await tx.invoice.delete({ where: { id: invoice.id } });
        });

        // No stock to restore, no journal entries to reverse — pro-forma is clean

        return res.json({
            success: true,
            message: "Pro-forma invoice deleted successfully",
        });
    } catch (err) {
        return handleError(res, err, "Failed to delete pro-forma invoice");
    }
};

// ==============================
// CONVERT PRO-FORMA TO INVOICE
// ==============================
export const convertToInvoice = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const proforma = await prisma.invoice.findFirst({
            where: { id: req.params.id, companyId, status: "Proforma" },
            include: {
                items: { include: { item: true } },
                customer: true,
                company: true,
            },
        });

        if (!proforma)
            return res.status(404).json({ success: false, message: "Pro-forma invoice not found or already converted" });

        // Import what we need for a real invoice flow
        const InventoryService = (await import("../../services/inventory/inventoryService.js")).default;
        const doubleEntryService = (await import("../../services/accounting/doubleEntryService.js")).default;
        const { generateInvoiceHash } = await import("../../utils/invoice/hashUtils.js");

        // Stock validation
        const itemIds = proforma.items.filter(i => i.itemId).map(i => i.itemId);
        let stockErrors = [];

        if (itemIds.length > 0) {
            const products = await prisma.item.findMany({
                where: { id: { in: itemIds }, companyId },
                select: { id: true, title: true, quantity: true }
            });
            const productMap = new Map(products.map(p => [p.id, p]));

            for (const item of proforma.items) {
                if (item.itemId) {
                    const product = productMap.get(item.itemId);
                    if (product) {
                        const available = product.quantity || 0;
                        const requested = Number(item.quantity) || 0;
                        if (requested > available) {
                            stockErrors.push({
                                title: item.title || product.title,
                                requested, available
                            });
                        }
                    }
                }
            }
        }

        if (stockErrors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Insufficient stock for some items",
                stockErrors,
                errorType: "INSUFFICIENT_STOCK"
            });
        }

        // Convert: generate real invoice number, change status, deduct stock
        const converted = await prisma.$transaction(async (tx) => {
            const invoiceNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'INVOICE', 3);

            // Deduct stock
            for (const item of proforma.items) {
                if (item.itemId) {
                    await InventoryService.recordMovement(tx, {
                        itemId: item.itemId,
                        quantity: -Number(item.quantity),
                        type: 'Sale',
                        referenceType: 'invoice',
                        referenceId: invoiceNumber,
                        companyId,
                        createdById: userId || employeeId,
                        notes: `Stock deducted via Invoice ${invoiceNumber} (converted from ${proforma.invoiceNumber})`
                    });
                }
            }

            // Update the record: new number, new status
            const updatedInvoice = await tx.invoice.update({
                where: { id: proforma.id },
                data: {
                    invoiceNumber,
                    status: "draft",
                    verificationHash: generateInvoiceHash({
                        invoiceNumber,
                        totalAmount: proforma.totalAmount,
                        issueDate: proforma.issueDate,
                    }),
                    metadata: {
                        convertedFromProforma: proforma.invoiceNumber,
                        convertedAt: new Date().toISOString(),
                    },
                },
                include: { customer: true, items: true, company: true },
            });

            return updatedInvoice;
        }, { maxWait: 10000, timeout: 20000 });

        // Post-transaction: create journal entry in background
        setImmediate(async () => {
            try {
                const fullInvoice = await prisma.invoice.findUnique({
                    where: { id: converted.id },
                    include: { customer: true }
                });
                await doubleEntryService.createSalesInvoiceEntry(fullInvoice, companyId);
            } catch (err) {
                console.error("Journal entry failed for converted proforma:", err.message);
            }
        });

        logger.info(`Pro-forma ${proforma.invoiceNumber} converted to Invoice ${converted.invoiceNumber}`);

        return res.json({
            success: true,
            message: `Pro-forma converted to Invoice ${converted.invoiceNumber}`,
            data: converted,
        });
    } catch (err) {
        return handleError(res, err, "Failed to convert pro-forma to invoice");
    }
};

// ==============================
// DOWNLOAD PRO-FORMA PDF
// ==============================
export const downloadProforma = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const { id } = req.params;
        const invoice = await prisma.invoice.findUnique({
            where: { id, companyId, status: "Proforma" }
        });

        if (!invoice)
            return res.status(404).json({ success: false, message: "Pro-forma invoice not found" });

        // Auto-generate PDF if missing
        if (!invoice.pdfUrl) {
            try {
                const fullInvoice = await prisma.invoice.findUnique({
                    where: { id },
                    include: { customer: true, items: true, company: true },
                });

                const pdfBuffer = await generateInvoicePDFBuffer(fullInvoice);
                const fileName = `${invoice.invoiceNumber}.pdf`;
                const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

                await prisma.invoice.update({
                    where: { id },
                    data: {
                        pdfUrl,
                        pdfStatus: "ready",
                        pdfGeneratedAt: new Date()
                    },
                });

                invoice.pdfUrl = pdfUrl;
            } catch (pdfError) {
                console.error("❌ Failed to auto-generate missing PDF:", pdfError.message);
                return res.status(400).json({ success: false, message: "Pro-forma PDF generation failed" });
            }
        }

        // Generate pre-signed URL for secure download
        try {
            const presignedUrl = await generateDownloadUrl(invoice.pdfUrl, 300);
            return res.json({
                success: true,
                downloadUrl: presignedUrl,
                invoiceNumber: invoice.invoiceNumber,
                expiresIn: 300
            });
        } catch (error) {
            console.error("❌ Failed to generate pre-signed URL:", error.message);
            return res.status(500).json({ success: false, message: "Failed to generate download link" });
        }
    } catch (err) {
        return handleError(res, err, "Failed to download pro-forma invoice");
    }
};

// ==============================
// SEND PRO-FORMA VIA EMAIL/WHATSAPP
// ==============================
export const sendProforma = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        if ((!userId && !employeeId) || !companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const { id } = req.params;
        let invoice = await prisma.invoice.findUnique({
            where: { id, companyId, status: "Proforma" },
            include: { customer: true, company: true, items: true },
        });

        if (!invoice)
            return res.status(404).json({ success: false, message: "Pro-forma invoice not found" });

        // Auto-generate PDF if missing
        if (!invoice.pdfUrl) {
            try {
                const pdfBuffer = await generateInvoicePDFBuffer(invoice);
                const fileName = `${invoice.invoiceNumber}.pdf`;
                const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

                await prisma.invoice.update({
                    where: { id },
                    data: { pdfUrl }
                });

                invoice.pdfUrl = pdfUrl;
            } catch (pdfError) {
                console.error("❌ Failed to auto-generate PDF:", pdfError.message);
                return res.status(400).json({ success: false, message: "Pro-forma PDF generation failed" });
            }
        }

        // Send Notification
        const sent = await sendInvoiceNotification(invoice);

        if (sent) {
            return res.json({ success: true, message: "Pro-forma invoice sent successfully" });
        } else {
            return res.status(400).json({ success: false, message: "Failed to send notification (check email/phone)" });
        }

    } catch (err) {
        return handleError(res, err, "Failed to send pro-forma invoice");
    }
};
