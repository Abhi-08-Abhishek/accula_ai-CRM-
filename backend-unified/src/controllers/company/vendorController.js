// controllers/vendorController.js
import prisma from "../../utils/prisma.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";
import { notifyVendorAdded, notifyVendorUpdated } from "../../services/notification/notificationEventEmitter.js";
import { generateVendorStatementPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { sendEmailWithAttachment } from "../../utils/report/sendEmail.js";
import { ReportHistoryService } from "../../services/reports/ReportHistoryService.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";

// CREATE VENDOR
export const createVendor = async (req, res) => {
    try {
        const { userId, employeeId, companyId } = req.auth;
        const { name, email, phone, gstin, addressLine1, city, state, zipcode, country, categoryId, notes, tdsApplicable, tdsSection, tdsRate } = req.body;

        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        // Get createdById
        let createdById = userId;
        if (!createdById) {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { createdById: true }
            });
            if (!company) return res.status(400).json({ success: false, message: "Company not found" });
            createdById = company.createdById;
        }

        // Generate vendor code
        const vendorCount = await prisma.vendor.count({ where: { companyId } });
        const vendorCode = `VEN-${String(vendorCount + 1).padStart(4, '0')}`;

        const vendor = await prisma.vendor.create({
            data: {
                companyId,
                createdById,
                vendorCode,
                name,
                email: email || null,
                phone,
                gstin: gstin || null,
                addressLine1,
                city,
                state,
                zipcode,
                country,
                categoryId: categoryId || null,
                notes,
                tdsApplicable: tdsApplicable === true || tdsApplicable === 'true',
                tdsSection: tdsSection || null,
                tdsRate: tdsRate ? parseFloat(tdsRate) : 0,
                tags: []
            }
        });

        if (vendor.profileImageUrl) {
            vendor.profileImageUrl = await getPresignedUrl(vendor.profileImageUrl);
        }

        res.status(201).json({ success: true, vendor });

        // Trigger notification
        notifyVendorAdded({
            companyId,
            userId,
            vendor
        }).catch(err => console.error("Notification trigger fail:", err));
    } catch (err) {
        console.error("❌ createVendor error:", err.message);
        if (!res.headersSent) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
};

// GET ALL VENDORS
export const getAllVendors = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const vendors = await prisma.vendor.findMany({
            where: { companyId },
            orderBy: { createdAt: "desc" },
            include: { category: true }
        });

        // Generate presigned URLs for vendor profile images
        const vendorsWithUrl = await Promise.all(vendors.map(async (vendor) => {
            if (vendor.profileImageUrl) {
                vendor.profileImageUrl = await getPresignedUrl(vendor.profileImageUrl);
            }
            return vendor;
        }));

        res.json({ success: true, data: vendorsWithUrl, vendors: vendorsWithUrl });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET VENDOR BY ID
export const getVendorById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const vendor = await prisma.vendor.findFirst({
            where: { id, companyId },
            include: { category: true }
        });

        if (!vendor)
            return res.status(404).json({ success: false, message: "Vendor not found" });

        // Generate presigned URL for vendor profile image
        if (vendor.profileImageUrl) {
            vendor.profileImageUrl = await getPresignedUrl(vendor.profileImageUrl);
        }

        res.json({ success: true, vendor });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE VENDOR
export const updateVendor = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const { id } = req.params;
        const { name, email, phone, gstin, addressLine1, city, state, zipcode, country, categoryId, notes, status, tdsApplicable, tdsSection, tdsRate } = req.body;

        const existing = await prisma.vendor.findFirst({ where: { id, companyId } });
        if (!existing)
            return res.status(404).json({ success: false, message: "Vendor not found" });

        const vendor = await prisma.vendor.update({
            where: { id, companyId }, // Enforce companyId for security
            data: {
                name,
                email: email || null,
                phone,
                gstin,
                addressLine1,
                city,
                state,
                zipcode,
                country,
                categoryId,
                notes,
                status,
                whatsappEnabled: req.body.whatsappEnabled,
                tdsApplicable: tdsApplicable !== undefined ? (tdsApplicable === true || tdsApplicable === 'true') : undefined,
                tdsSection: tdsSection !== undefined ? tdsSection : undefined,
                tdsRate: tdsRate !== undefined ? parseFloat(tdsRate) : undefined
            }
        });

        // Generate presigned URL for vendor profile image
        if (vendor.profileImageUrl) {
            vendor.profileImageUrl = await getPresignedUrl(vendor.profileImageUrl);
        }

        // Trigger notification
        notifyVendorUpdated({
            companyId,
            userId,
            vendor
        }).catch(err => console.error("Notification trigger fail:", err));

        res.json({ success: true, vendor });
    } catch (err) {
        console.error("❌ updateVendor error:", err.message);
        if (!res.headersSent) {
            res.status(500).json({ success: false, message: err.message });
        }
    }
};

// DELETE VENDOR
export const deleteVendor = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.vendor.findFirst({ where: { id, companyId } });
        if (!existing)
            return res.status(404).json({ success: false, message: "Vendor not found" });

        await prisma.vendor.delete({ where: { id, companyId } });
        res.json({ success: true, message: "Vendor deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============ VENDOR DETAIL ENDPOINTS (Zoho-style) ============

// GET VENDOR SUMMARY
export const getVendorSummary = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const vendor = await prisma.vendor.findFirst({ where: { id, companyId } });
        if (!vendor)
            return res.status(404).json({ success: false, message: "Vendor not found" });

        if (vendor.profileImageUrl) {
            vendor.profileImageUrl = await getPresignedUrl(vendor.profileImageUrl);
        }

        // Get transactions
        const transactions = await prisma.vendorTransaction.findMany({
            where: { vendorId: id, companyId }, // Cross-check companyId
            select: { id: true, totalAmount: true, transactionType: true, date: true }
        });

        const totalPurchases = transactions
            .filter(t => t.transactionType === "Purchase" || t.transactionType === "Bill")
            .reduce((sum, t) => sum + (t.totalAmount || 0), 0);

        const totalPayments = transactions
            .filter(t => t.transactionType === "Payment")
            .reduce((sum, t) => sum + (t.totalAmount || 0), 0);

        const outstanding = vendor.outstandingAmount || (totalPurchases - totalPayments);
        const lastTransaction = transactions.length > 0 ? transactions[0].date : null;

        res.json({
            success: true,
            vendor,
            summary: {
                totalPurchases,
                totalPayments,
                outstanding,
                totalTransactions: transactions.length,
                lastTransaction
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET VENDOR TRANSACTIONS (Bills/Purchases)
export const getVendorTransactions = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const vendor = await prisma.vendor.findFirst({ where: { id, companyId }, select: { id: true, name: true } });
        if (!vendor)
            return res.status(404).json({ success: false, message: "Vendor not found" });

        const transactions = await prisma.vendorTransaction.findMany({
            where: { vendorId: id, companyId },
            orderBy: { date: "desc" }
        });

        res.json({ success: true, vendor, transactions });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET VENDOR PAYMENTS
export const getVendorPayments = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const vendor = await prisma.vendor.findFirst({ where: { id, companyId }, select: { id: true, name: true } });
        if (!vendor)
            return res.status(404).json({ success: false, message: "Vendor not found" });

        const payments = await prisma.vendorTransaction.findMany({
            where: { vendorId: id, companyId, transactionType: "Payment" },
            include: {
                payments: {
                    select: {
                        id: true,
                        receiptNumber: true,
                        receiptUrl: true,
                        status: true
                    }
                }
            },
            orderBy: { date: "desc" }
        });

        // Pre-sign receipt URLs if they exist in the linked VendorPayment records
        for (const transaction of payments) {
            if (transaction.payments && transaction.payments.length > 0) {
                for (const p of transaction.payments) {
                    if (p.receiptUrl) {
                        try {
                            p.receiptUrl = await getPresignedUrl(p.receiptUrl);
                        } catch (err) {
                            console.warn(`Failed to pre-sign receipt URL for payment ${p.id}:`, err.message);
                        }
                    }
                }
            }
        }

        res.json({ success: true, vendor, payments });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET VENDOR STATEMENT
export const getVendorStatement = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { from, to } = req.query;

        const data = await ReportingEngine.getVendorStatementData(companyId, id, { from, to });
        if (data.error) return res.status(404).json({ success: false, message: data.error });

        res.json({
            success: true,
            ...data
        });
    } catch (err) {
        console.error("❌ getVendorStatement error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// DOWNLOAD VENDOR STATEMENT
export const downloadVendorStatement = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { from, to } = req.query;

        const data = await ReportingEngine.getVendorStatementData(companyId, id, { from, to });
        if (data.error) return res.status(404).json({ success: false, message: data.error });

        const { vendor, company, statement, closingBalance, summary } = data;

        const pdfBuffer = await generateVendorStatementPDFBuffer({
            vendor,
            company,
            statement,
            period: { from, to },
            openingBalance: 0,
            closingBalance,
            summary
        });

        const fileName = `Statement_${vendor.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;

        const result = await ReportHistoryService.recordReport({
            companyId,
            buffer: pdfBuffer,
            fileName,
            reportType: "vendor-statement",
            period: from && to ? `${from} to ${to}` : new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' }),
            metadata: { vendorId: id, vendorName: vendor.name, from, to, action: 'export' },
            folder: 'reports/vendors'
        });

        // Always stream the PDF directly for the download button, even if recorded in S3
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(pdfBuffer);
    } catch (err) {
        console.error("❌ downloadVendorStatement error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// EMAIL VENDOR STATEMENT
export const emailVendorStatement = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { from, to } = req.query;

        const data = await ReportingEngine.getVendorStatementData(companyId, id, { from, to });
        if (data.error) return res.status(404).json({ success: false, message: data.error });

        const { vendor, company, statement, closingBalance, summary } = data;

        if (!vendor.email) {
            return res.status(400).json({ success: false, message: "Vendor does not have an email address" });
        }

        const pdfBuffer = await generateVendorStatementPDFBuffer({
            vendor,
            company,
            statement,
            period: { from, to },
            openingBalance: 0,
            closingBalance,
            summary
        });

        const periodLabel = from && to ? `${from} to ${to}` : new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });
        const fileName = `Statement_${vendor.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;

        const result = await ReportHistoryService.recordReport({
            companyId,
            buffer: pdfBuffer,
            fileName,
            reportType: "vendor-statement-email",
            period: periodLabel,
            sentTo: vendor.email,
            metadata: { vendorId: id, vendorName: vendor.name, from, to, action: 'email' },
            folder: 'reports/vendors'
        });

        await sendEmailWithAttachment(
            vendor.email,
            `Vendor Statement - ${company.name}`,
            pdfBuffer,
            fileName,
            `<p>Dear ${vendor.name},</p><p>Please find attached your statement from <b>${company.name}</b> for the period ${periodLabel}.</p>`
        );

        res.json({ success: true, message: "Statement emailed successfully", fileUrl: result.fileUrl });
    } catch (err) {
        console.error("❌ emailVendorStatement error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};
