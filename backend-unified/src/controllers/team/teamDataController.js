// src/controllers/teamDataController.js
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { calculateGST } from "../../utils/invoice/gstCalculation.js";
import { generateInvoiceHash } from "../../utils/invoice/hashUtils.js";
import { generateInvoicePDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3 } from "../../utils/invoice/s3Upload.js";
import { createJournalEntryAuto } from "../../utils/invoice/journalUtils.js";
import { generateFullReportPDF } from "../../utils/report/fullReportPdf.js";
import { sendEmailWithAttachment } from "../../utils/report/sendEmail.js";
import { uploadPDFToS3 } from "../../utils/report/uploadToS3.js";

const logger = createLogger("teamDataController");

/**
 * Get customers for employee's company
 */
export const getCustomersForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Missing companyId" });
        }

        const customers = await prisma.customer.findMany({
            where: { companyId },
            orderBy: { createdAt: "desc" },
        });

        return res.status(200).json({ success: true, customers });
    } catch (err) {
        logger.error("getCustomersForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to fetch customers" });
    }
};

/**
 * Get products/items for employee's company
 */
export const getProductsForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Missing companyId" });
        }

        const items = await prisma.item.findMany({
            where: { companyId },
            orderBy: { createdAt: "desc" },
        });

        return res.status(200).json({ success: true, products: items, items });
    } catch (err) {
        logger.error("getProductsForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to fetch products" });
    }
};

/**
 * Get invoices for employee's company
 */
export const getInvoicesForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Missing companyId" });
        }

        const invoices = await prisma.invoice.findMany({
            where: { companyId },
            include: {
                customer: { select: { id: true, name: true, email: true } },
                items: true,
            },
            orderBy: { createdAt: "desc" },
        });

        return res.status(200).json({ success: true, invoices });
    } catch (err) {
        logger.error("getInvoicesForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to fetch invoices" });
    }
};

/**
 * Create customer for employee's company
 */
export const createCustomerForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "No active company selected" });
        }

        const { name, email, phone, address, city, state, pincode, country, gstin, pan, tradeName, preferredLanguage } = req.body;

        if (!name) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }

        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { createdById: true }
        });

        if (!company?.createdById) {
            return res.status(400).json({ success: false, message: "Company not found" });
        }

        const customer = await prisma.customer.create({
            data: {
                name,
                email,
                phone,
                address,
                city,
                state,
                country,
                pincode,
                gstin,
                pan,
                tradeName,
                preferredLanguage,
                createdById: company.createdById,
                companyId,
            },
        });

        return res.status(201).json({ success: true, customer });
    } catch (err) {
        logger.error("createCustomerForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to create customer" });
    }
};

/**
 * Update customer for employee's company
 */
export const updateCustomerForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Missing companyId" });
        }

        const existing = await prisma.customer.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Customer not found" });
        }

        const { name, email, phone, address, city, state, pincode, country, gstin, pan, tradeName, preferredLanguage } = req.body;

        const customer = await prisma.customer.update({
            where: { id },
            data: { name, email, phone, address, city, state, pincode, country, gstin, pan, tradeName, preferredLanguage },
        });

        return res.status(200).json({ success: true, customer });
    } catch (err) {
        logger.error("updateCustomerForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to update customer" });
    }
};

/**
 * Delete customer for employee's company
 */
export const deleteCustomerForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Missing companyId" });
        }

        const existing = await prisma.customer.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Customer not found" });
        }

        await prisma.customer.delete({ where: { id } });

        return res.status(200).json({ success: true, message: "Customer deleted" });
    } catch (err) {
        logger.error("deleteCustomerForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to delete customer" });
    }
};

/**
 * Create product for employee's company
 */
export const createProductForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "No active company selected" });
        }

        const { title, description, quantity, rate, gstRate } = req.body;

        if (!title || !rate) {
            return res.status(400).json({ success: false, message: "Title and rate are required" });
        }

        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { createdById: true }
        });

        if (!company?.createdById) {
            return res.status(400).json({ success: false, message: "Company not found or has no creator" });
        }

        const qty = parseFloat(quantity);
        const itemRate = parseFloat(rate);
        const itemGstRate = parseFloat(gstRate);

        if (isNaN(qty) || isNaN(itemRate)) {
            return res.status(400).json({ success: false, message: "Invalid quantity or rate" });
        }

        const item = await prisma.item.create({
            data: {
                title,
                description,
                quantity: qty,
                rate: itemRate,
                gstRate: isNaN(itemGstRate) ? 18 : itemGstRate,
                total: qty * itemRate,
                createdById: company.createdById,
                companyId,
            },
        });

        return res.status(201).json({ success: true, item });
    } catch (err) {
        logger.error("createProductForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to create product" });
    }
};

/**
 * Create invoice for employee's company
 */
export const createInvoiceForEmployee = async (req, res) => {
    try {
        const { companyId, employeeId } = req.auth;

        if (!employeeId || !companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { customer, items, issueDate, dueDate, notes, isInterState } = req.body;
        const customerId = customer || req.body.customerId;

        if (!customerId || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ success: false, message: "Customer and at least one item are required" });
        }

        const customerRecord = await prisma.customer.findFirst({
            where: { id: customerId, companyId },
        });

        if (!customerRecord) {
            return res.status(404).json({ success: false, message: "Customer not found" });
        }

        const normalizedItems = items.map(i => ({
            ...i,
            gstRate: i.gstRate ?? 18,
            total: Number(i.quantity) * Number(i.rate),
        }));

        const { subTotal, cgst, sgst, igst, totalGST, totalAmount } = calculateGST(normalizedItems, isInterState);

        const invoice = await prisma.$transaction(async (tx) => {
            let isUnique = false;
            let invoiceNumber;
            let company;

            while (!isUnique) {
                company = await tx.company.update({
                    where: { id: companyId },
                    data: { lastInvoiceNumber: { increment: 1 } },
                });

                invoiceNumber = `INV-${new Date().getFullYear()}-${String(company.lastInvoiceNumber).padStart(3, "0")}`;
                const existing = await tx.invoice.findUnique({ where: { invoiceNumber } });
                if (!existing) isUnique = true;
            }

            const newInvoice = await tx.invoice.create({
                data: {
                    companyId,
                    customerId,
                    invoiceNumber,
                    issueDate: issueDate ? new Date(issueDate) : new Date(),
                    dueDate: dueDate ? new Date(dueDate) : null,
                    notes,
                    subTotal,
                    cgst,
                    sgst,
                    igst,
                    totalGST,
                    totalAmount,
                    status: "draft",
                    verificationHash: generateInvoiceHash({
                        invoiceNumber,
                        totalAmount,
                        issueDate: issueDate || new Date(),
                    }),
                },
            });

            await tx.invoiceItem.createMany({
                data: normalizedItems.map(item => ({
                    invoiceId: newInvoice.id,
                    title: item.title,
                    description: item.description,
                    quantity: item.quantity,
                    rate: item.rate,
                    gstRate: item.gstRate,
                    total: item.total,
                })),
            });

            return newInvoice;
        });

        // Generate PDF
        const populatedInvoice = await prisma.invoice.findUnique({
            where: { id: invoice.id },
            include: { customer: true, items: true, company: true },
        });

        try {
            const pdfBuffer = await generateInvoicePDFBuffer(populatedInvoice);
            const fileName = `${invoice.invoiceNumber}.pdf`;
            const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

            await prisma.invoice.update({
                where: { id: invoice.id },
                data: { pdfUrl },
            });
        } catch (pdfError) {
            logger.warn("PDF generation failed:", pdfError.message);
        }

        // Journal entry
        try {
            await createJournalEntryAuto({
                type: "invoice",
                amount: subTotal,
                taxAmount: totalGST,
                description: `Invoice ${invoice.invoiceNumber} issued`,
                userId: null,
                companyId,
            });
        } catch (journalError) {
            logger.warn("Journal entry failed:", journalError.message);
        }

        const finalInvoice = await prisma.invoice.findUnique({
            where: { id: invoice.id },
            include: { customer: true, items: true, company: true },
        });

        return res.status(201).json({ success: true, message: "Invoice created successfully", invoice: finalInvoice });
    } catch (err) {
        logger.error("createInvoiceForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to create invoice" });
    }
};

/**
 * Get report for employee's company
 */
export const getReportForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Missing companyId" });
        }

        const invoices = await prisma.invoice.findMany({
            where: { companyId },
            select: { totalAmount: true, status: true, createdAt: true }
        });

        const report = {
            sales: {
                totalInvoices: invoices.length,
                totalRevenue: invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0),
                paidInvoices: invoices.filter(inv => inv.status === 'Paid').length,
                unpaidInvoices: invoices.filter(inv => inv.status === 'Unpaid').length,
            },
            customers: { total: await prisma.customer.count({ where: { companyId } }) },
            products: { total: await prisma.item.count({ where: { companyId } }) },
        };

        return res.status(200).json({ success: true, report });
    } catch (err) {
        logger.error("getReportForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to generate report" });
    }
};

/**
 * Send report email for employee's company
 */
export const sendReportEmailForEmployee = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { email } = req.body;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Missing companyId" });
        }

        const company = await prisma.company.findUnique({ where: { id: companyId } });

        if (!company) {
            return res.status(404).json({ success: false, message: "Company not found" });
        }

        const targetEmail = email || company.email;
        if (!targetEmail) {
            return res.status(400).json({ success: false, message: "No email provided" });
        }

        const invoices = await prisma.invoice.findMany({
            where: { companyId },
            include: { customer: true, items: true }
        });

        const customers = await prisma.customer.findMany({ where: { companyId } });
        const products = await prisma.item.findMany({ where: { companyId } });

        const reportData = {
            invoices,
            customers,
            products,
            totalRevenue: invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0),
            paidInvoices: invoices.filter(inv => inv.status === 'Paid').length,
            unpaidInvoices: invoices.filter(inv => inv.status === 'Unpaid').length,
        };

        const periodLabel = new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });
        const buffer = await generateFullReportPDF(company, reportData, periodLabel);

        let fileUrl = null;
        try {
            const safeCompanyName = (company.name).replace(/[^\w\-_.]+/g, '');
            fileUrl = await uploadPDFToS3(buffer, `${safeCompanyName}-Financial-Report-${Date.now()}.pdf`, 'reports');
        } catch (s3Err) {
            logger.warn("S3 upload failed:", s3Err.message);
        }

        await sendEmailWithAttachment(
            targetEmail,
            `Financial Report - ${periodLabel}`,
            buffer,
            `Financial_Report_${periodLabel}.pdf`
        );

        await prisma.reportHistory.create({
            data: {
                companyId,
                reportType: "full-financial-report",
                sentTo: targetEmail,
                fileUrl
            }
        });

        return res.status(200).json({ success: true, message: "Report emailed successfully", fileUrl });
    } catch (err) {
        logger.error("sendReportEmailForEmployee error:", err);
        return res.status(500).json({ success: false, message: "Failed to email report" });
    }
};
