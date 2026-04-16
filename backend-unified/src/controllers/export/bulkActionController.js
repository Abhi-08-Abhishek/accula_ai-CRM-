import prisma from "../../utils/prisma.js";
import ExcelJS from "exceljs";
import { sendInvoiceNotification } from "../../utils/invoice/sendInvoiceNotification.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("bulkActionController");

// ============================================
// BULK INVOICE ACTIONS
// ============================================

/**
 * Send multiple invoices to customers
 * POST /invoices/bulk/send
 */
export const bulkSendInvoices = async (req, res) => {
    try {
        const { invoiceIds } = req.body;
        const companyId = req.user?.companyId || req.activeCompanyId;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({ success: false, message: "No invoice IDs provided" });
        }

        const results = { sent: 0, failed: 0, errors: [] };

        // Fetch all invoices
        const invoices = await prisma.invoice.findMany({
            where: {
                id: { in: invoiceIds },
                companyId,
            },
            include: { customer: true, company: true },
        });

        // Process each invoice
        for (const invoice of invoices) {
            try {
                if (!invoice.pdfUrl) {
                    results.errors.push({ id: invoice.id, error: "No PDF available" });
                    results.failed++;
                    continue;
                }

                // Update status
                await prisma.invoice.update({
                    where: { id: invoice.id },
                    data: { status: "Unpaid", sentAt: new Date() },
                });

                // Send notification
                await sendInvoiceNotification(invoice);
                results.sent++;

                logger.info(`Bulk sent invoice ${invoice.invoiceNumber}`);
            } catch (err) {
                results.errors.push({ id: invoice.id, error: err.message });
                results.failed++;
                logger.error(`Failed to send invoice ${invoice.id}:`, err);
            }
        }

        return res.json({
            success: true,
            message: `Sent ${results.sent} invoices, ${results.failed} failed`,
            data: results,
        });
    } catch (error) {
        logger.error("Bulk send error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Delete multiple invoices
 * POST /invoices/bulk/delete
 */
export const bulkDeleteInvoices = async (req, res) => {
    try {
        const { invoiceIds } = req.body;
        const companyId = req.user?.companyId || req.activeCompanyId;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({ success: false, message: "No invoice IDs provided" });
        }

        // Only allow deletion of draft invoices
        const result = await prisma.invoice.deleteMany({
            where: {
                id: { in: invoiceIds },
                companyId,
                status: { in: ["draft", "Draft"] },
            },
        });

        return res.json({
            success: true,
            message: `Deleted ${result.count} draft invoices`,
            data: { deletedCount: result.count },
        });
    } catch (error) {
        logger.error("Bulk delete error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Send reminders for multiple invoices
 * POST /invoices/bulk/remind
 */
export const bulkSendReminders = async (req, res) => {
    try {
        const { invoiceIds } = req.body;
        const companyId = req.user?.companyId || req.activeCompanyId;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({ success: false, message: "No invoice IDs provided" });
        }

        const results = { sent: 0, failed: 0, errors: [] };

        const invoices = await prisma.invoice.findMany({
            where: {
                id: { in: invoiceIds },
                companyId,
                status: { in: ["Unpaid", "Overdue", "PartiallyPaid"] },
            },
            include: { customer: true, company: true },
        });

        for (const invoice of invoices) {
            try {
                await sendInvoiceNotification(invoice, "reminder");

                // Update last reminder sent
                await prisma.invoice.update({
                    where: { id: invoice.id },
                    data: { lastReminderAt: new Date() },
                });

                results.sent++;
            } catch (err) {
                results.errors.push({ id: invoice.id, error: err.message });
                results.failed++;
            }
        }

        return res.json({
            success: true,
            message: `Sent ${results.sent} reminders, ${results.failed} failed`,
            data: results,
        });
    } catch (error) {
        logger.error("Bulk reminder error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================
// EXCEL EXPORT
// ============================================

/**
 * Export invoices to Excel
 * GET /export/invoices
 */
export const exportInvoicesToExcel = async (req, res) => {
    try {
        const companyId = req.user?.companyId || req.activeCompanyId;
        const { status, startDate, endDate, ids } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (startDate || endDate) {
            where.issueDate = {};
            if (startDate) where.issueDate.gte = new Date(startDate);
            if (endDate) where.issueDate.lte = new Date(endDate);
        }
        if (ids) where.id = { in: ids.split(",") };

        const invoices = await prisma.invoice.findMany({
            where,
            include: { customer: true, items: true },
            orderBy: { issueDate: "desc" },
        });

        // Create workbook
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Accula AI";
        workbook.created = new Date();

        const sheet = workbook.addWorksheet("Invoices", {
            views: [{ state: "frozen", ySplit: 1 }],
        });

        // Style headers
        sheet.columns = [
            { header: "Invoice #", key: "invoiceNumber", width: 15 },
            { header: "Customer", key: "customer", width: 25 },
            { header: "Issue Date", key: "issueDate", width: 12 },
            { header: "Due Date", key: "dueDate", width: 12 },
            { header: "Status", key: "status", width: 12 },
            { header: "Subtotal", key: "subTotal", width: 15 },
            { header: "GST", key: "gst", width: 12 },
            { header: "Total", key: "total", width: 15 },
            { header: "Paid", key: "paid", width: 15 },
            { header: "Balance", key: "balance", width: 15 },
        ];

        // Header styling
        sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
        sheet.getRow(1).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF2563EB" },
        };

        // Add data
        for (const inv of invoices) {
            sheet.addRow({
                invoiceNumber: inv.invoiceNumber,
                customer: inv.customer?.name || inv.customerName || "N/A",
                issueDate: inv.issueDate ? new Date(inv.issueDate).toLocaleDateString() : "",
                dueDate: inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "",
                status: inv.status,
                subTotal: inv.subTotal || 0,
                gst: inv.totalGST || 0,
                total: inv.total || 0,
                paid: inv.amountPaid || 0,
                balance: (inv.total || 0) - (inv.amountPaid || 0),
            });
        }

        // Format numbers as currency
        ["F", "G", "H", "I", "J"].forEach((col) => {
            sheet.getColumn(col).numFmt = "₹#,##0.00";
        });

        // Conditional formatting for status
        sheet.eachRow((row, rowNumber) => {
            if (rowNumber > 1) {
                const statusCell = row.getCell(5);
                const status = statusCell.value;
                if (status === "Paid") {
                    statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
                    statusCell.font = { color: { argb: "FF16A34A" } };
                } else if (status === "Overdue") {
                    statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
                    statusCell.font = { color: { argb: "FFDC2626" } };
                }
            }
        });

        // Summary row
        const summaryRow = sheet.addRow({});
        sheet.addRow({
            invoiceNumber: "TOTAL",
            subTotal: { formula: `SUM(F2:F${invoices.length + 1})` },
            gst: { formula: `SUM(G2:G${invoices.length + 1})` },
            total: { formula: `SUM(H2:H${invoices.length + 1})` },
            paid: { formula: `SUM(I2:I${invoices.length + 1})` },
            balance: { formula: `SUM(J2:J${invoices.length + 1})` },
        });
        sheet.lastRow.font = { bold: true };

        // Generate buffer
        const buffer = await workbook.xlsx.writeBuffer();

        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="invoices_${Date.now()}.xlsx"`);
        return res.send(buffer);
    } catch (error) {
        logger.error("Export invoices error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Export customers to Excel
 * GET /export/customers
 */
export const exportCustomersToExcel = async (req, res) => {
    try {
        const companyId = req.user?.companyId || req.activeCompanyId;

        const customers = await prisma.customer.findMany({
            where: { companyId },
            include: {
                _count: { select: { invoices: true } },
            },
            orderBy: { name: "asc" },
        });

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Customers");

        sheet.columns = [
            { header: "Name", key: "name", width: 25 },
            { header: "Email", key: "email", width: 30 },
            { header: "Phone", key: "phone", width: 15 },
            { header: "GSTIN", key: "gstin", width: 18 },
            { header: "City", key: "city", width: 15 },
            { header: "State", key: "state", width: 15 },
            { header: "Total Invoices", key: "invoiceCount", width: 15 },
            { header: "Outstanding", key: "outstanding", width: 15 },
        ];

        sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
        sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF10B981" } };

        for (const cust of customers) {
            sheet.addRow({
                name: cust.name,
                email: cust.email,
                phone: cust.phone,
                gstin: cust.gstin,
                city: cust.city,
                state: cust.state,
                invoiceCount: cust._count?.invoices || 0,
                outstanding: cust.openingBalance || 0,
            });
        }

        const buffer = await workbook.xlsx.writeBuffer();
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="customers_${Date.now()}.xlsx"`);
        return res.send(buffer);
    } catch (error) {
        logger.error("Export customers error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Export transactions to Excel
 * GET /export/transactions
 */
export const exportTransactionsToExcel = async (req, res) => {
    try {
        const companyId = req.user?.companyId || req.activeCompanyId;
        const { startDate, endDate, type } = req.query;

        const where = { companyId };
        if (type) where.type = type;
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }

        const transactions = await prisma.transaction.findMany({
            where,
            orderBy: { date: "desc" },
        });

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Transactions");

        sheet.columns = [
            { header: "Date", key: "date", width: 12 },
            { header: "Description", key: "description", width: 40 },
            { header: "Type", key: "type", width: 10 },
            { header: "Category", key: "category", width: 18 },
            { header: "Amount", key: "amount", width: 15 },
            { header: "Reference", key: "reference", width: 20 },
        ];

        sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
        sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8B5CF6" } };

        for (const tx of transactions) {
            const row = sheet.addRow({
                date: tx.date ? new Date(tx.date).toLocaleDateString() : "",
                description: tx.description,
                type: tx.type,
                category: tx.category,
                amount: tx.amount,
                reference: tx.reference,
            });

            // Color credit/debit
            if (tx.type === "credit") {
                row.getCell(5).font = { color: { argb: "FF16A34A" } };
            } else {
                row.getCell(5).font = { color: { argb: "FFDC2626" } };
            }
        }

        sheet.getColumn("E").numFmt = "₹#,##0.00";

        // Totals
        const credits = transactions.filter(t => t.type === "credit").reduce((s, t) => s + (t.amount || 0), 0);
        const debits = transactions.filter(t => t.type === "debit").reduce((s, t) => s + (t.amount || 0), 0);

        sheet.addRow({});
        sheet.addRow({ date: "Total Credits", amount: credits });
        sheet.addRow({ date: "Total Debits", amount: debits });
        sheet.addRow({ date: "Net", amount: credits - debits });

        const buffer = await workbook.xlsx.writeBuffer();
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="transactions_${Date.now()}.xlsx"`);
        return res.send(buffer);
    } catch (error) {
        logger.error("Export transactions error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

export default {
    bulkSendInvoices,
    bulkDeleteInvoices,
    bulkSendReminders,
    exportInvoicesToExcel,
    exportCustomersToExcel,
    exportTransactionsToExcel,
};
