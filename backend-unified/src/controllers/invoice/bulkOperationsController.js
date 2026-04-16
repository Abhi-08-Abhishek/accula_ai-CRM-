import prisma from "../../utils/prisma.js";
import archiver from "archiver";
import { generateInvoicePDF } from "../../services/invoice/pdfGenerator.js";

// ============================================
// BULK OPERATIONS FOR INVOICES
// ============================================

/**
 * Bulk export invoices as ZIP file
 */
export const bulkExportInvoices = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { invoiceIds, format = 'pdf' } = req.body;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invoice IDs array is required"
            });
        }

        // Limit bulk operations
        if (invoiceIds.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Maximum 100 invoices per export"
            });
        }

        // Fetch invoices
        const invoices = await prisma.invoice.findMany({
            where: {
                id: { in: invoiceIds },
                companyId
            },
            include: {
                customer: true,
                items: true,
                company: true
            }
        });

        if (invoices.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No invoices found"
            });
        }

        // Set up ZIP stream
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename=invoices-${Date.now()}.zip`);

        const archive = archiver('zip', { zlib: { level: 5 } });
        archive.pipe(res);

        // Generate PDFs and add to archive
        for (const invoice of invoices) {
            try {
                // Generate PDF buffer
                const pdfBuffer = await generateInvoicePDF(invoice);
                const filename = `${invoice.invoiceNumber}.pdf`;
                archive.append(pdfBuffer, { name: filename });
            } catch (err) {
                console.error(`Failed to generate PDF for ${invoice.invoiceNumber}:`, err);
            }
        }

        await archive.finalize();

    } catch (err) {
        console.error("Bulk export error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Bulk update invoice status
 */
export const bulkUpdateStatus = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { invoiceIds, status } = req.body;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invoice IDs array is required"
            });
        }

        if (!status) {
            return res.status(400).json({
                success: false,
                message: "Status is required"
            });
        }

        // Validate status
        const validStatuses = ['draft', 'sent', 'Unpaid', 'Paid', 'PartiallyPaid'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Valid values: ${validStatuses.join(', ')}`
            });
        }

        const result = await prisma.invoice.updateMany({
            where: {
                id: { in: invoiceIds },
                companyId
            },
            data: { status }
        });

        res.json({
            success: true,
            updated: result.count,
            message: `${result.count} invoices updated to ${status}`
        });
    } catch (err) {
        console.error("Bulk update status error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Bulk delete invoices
 */
export const bulkDeleteInvoices = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { invoiceIds, force = false } = req.body;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invoice IDs array is required"
            });
        }

        // Check for paid invoices if not forcing
        if (!force) {
            const paidInvoices = await prisma.invoice.count({
                where: {
                    id: { in: invoiceIds },
                    companyId,
                    status: 'Paid'
                }
            });

            if (paidInvoices > 0) {
                return res.status(400).json({
                    success: false,
                    message: `Cannot delete ${paidInvoices} paid invoices. Use force=true to override.`
                });
            }
        }

        const result = await prisma.invoice.deleteMany({
            where: {
                id: { in: invoiceIds },
                companyId
            }
        });

        res.json({
            success: true,
            deleted: result.count,
            message: `${result.count} invoices deleted`
        });
    } catch (err) {
        console.error("Bulk delete error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Bulk send invoices via email
 */
export const bulkSendInvoices = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { invoiceIds, message } = req.body;

        if (!invoiceIds || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invoice IDs array is required"
            });
        }

        // Get invoices with customer info
        const invoices = await prisma.invoice.findMany({
            where: {
                id: { in: invoiceIds },
                companyId,
                customer: { email: { not: null } }
            },
            include: {
                customer: { select: { id: true, name: true, email: true } }
            }
        });

        const results = {
            sent: 0,
            failed: 0,
            skipped: 0
        };

        // Note: Actual email sending would be integrated here
        // For now, we just update the status
        for (const invoice of invoices) {
            if (!invoice.customer?.email) {
                results.skipped++;
                continue;
            }

            try {
                // Mark as sent
                await prisma.invoice.update({
                    where: { id: invoice.id },
                    data: {
                        status: 'sent',
                        sentAt: new Date()
                    }
                });
                results.sent++;
            } catch (err) {
                console.error(`Failed to send invoice ${invoice.invoiceNumber}:`, err);
                results.failed++;
            }
        }

        res.json({
            success: true,
            results,
            message: `Sent: ${results.sent}, Failed: ${results.failed}, Skipped: ${results.skipped}`
        });
    } catch (err) {
        console.error("Bulk send error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get bulk operation summary (how many can be processed)
 */
export const getBulkOperationSummary = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { invoiceIds } = req.body;

        if (!invoiceIds || !Array.isArray(invoiceIds)) {
            return res.status(400).json({
                success: false,
                message: "Invoice IDs array is required"
            });
        }

        const invoices = await prisma.invoice.findMany({
            where: {
                id: { in: invoiceIds },
                companyId
            },
            select: {
                id: true,
                invoiceNumber: true,
                status: true,
                totalAmount: true,
                customer: { select: { email: true } }
            }
        });

        const summary = {
            total: invoices.length,
            byStatus: {},
            canBeSent: 0,
            canBeDeleted: 0,
            totalAmount: 0
        };

        invoices.forEach(inv => {
            // Count by status
            summary.byStatus[inv.status] = (summary.byStatus[inv.status] || 0) + 1;

            // Count those that can be sent (have customer email)
            if (inv.customer?.email) {
                summary.canBeSent++;
            }

            // Count those that can be deleted (not paid)
            if (inv.status !== 'Paid') {
                summary.canBeDeleted++;
            }

            summary.totalAmount += inv.totalAmount || 0;
        });

        res.json({ success: true, summary });
    } catch (err) {
        console.error("Bulk summary error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    bulkExportInvoices,
    bulkUpdateStatus,
    bulkDeleteInvoices,
    bulkSendInvoices,
    getBulkOperationSummary
};
