// src/controller/bulkReminderController.js
import prisma from "../../utils/prisma.js";
import { remindInvoice } from "../../services/reminder/reminderJobService.js";

export async function sendBulkOverdueReminders(req, res) {
    try {
        const { companyId, channel = "call", language, tone } = req.body;
        const { userId, employeeId } = req.context;

        if ((!userId && !employeeId) || !companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Get all overdue invoices
        const overdueInvoices = await prisma.invoice.findMany({
            where: {
                companyId,
                status: "Unpaid",
                dueDate: { lt: new Date() }
            },
            include: { customer: true }
        });

        if (overdueInvoices.length === 0) {
            return res.json({
                success: true,
                message: "No overdue invoices found",
                sent: 0,
                total: 0
            });
        }

        // Send reminders for each overdue invoice
        let successCount = 0;
        const results = [];

        for (const invoice of overdueInvoices) {
            try {
                const result = await remindInvoice({
                    invoiceId: invoice.id,
                    companyId,
                    channel,
                    language,
                    tone
                });

                if (result.success) {
                    successCount++;
                }

                results.push({
                    invoiceId: invoice.id,
                    invoiceNumber: invoice.invoiceNumber,
                    customer: invoice.customer.name,
                    success: result.success
                });
            } catch (error) {
                console.error(`Failed to send reminder for invoice ${invoice.invoiceNumber}:`, error);
                results.push({
                    invoiceId: invoice.id,
                    invoiceNumber: invoice.invoiceNumber,
                    customer: invoice.customer.name,
                    success: false,
                    error: error.message
                });
            }
        }

        return res.json({
            success: true,
            message: `Sent ${successCount} out of ${overdueInvoices.length} reminders`,
            sent: successCount,
            total: overdueInvoices.length,
            results
        });
    } catch (error) {
        console.error("Bulk overdue reminders error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to send bulk reminders"
        });
    }
}
