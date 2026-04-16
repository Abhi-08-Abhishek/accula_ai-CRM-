import cron from "node-cron";
import prisma from "../../utils/prisma.js";
import { notifyInvoiceOverdue } from "../../services/notification/notificationEventEmitter.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("invoice-overdue-cron");

/**
 * Invoice Overdue Cron Job
 * Runs daily at 8:00 AM IST to check for overdue invoices and send notifications
 */

// Schedule: Every day at 8:00 AM IST
const CRON_SCHEDULE = "0 8 * * *";

async function processOverdueInvoices() {
    const results = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    try {
        // Find all unpaid/partially paid invoices that are past due
        const overdueInvoices = await prisma.invoice.findMany({
            where: {
                status: { in: ['Unpaid', 'PartiallyPaid', 'sent'] },
                dueDate: { lt: today },
            },
            include: {
                customer: { select: { id: true, name: true } },
            },
        });

        logger.info(`Found ${overdueInvoices.length} overdue invoices`);

        for (const invoice of overdueInvoices) {
            try {
                const dueDate = new Date(invoice.dueDate);
                const daysOverdue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));

                // Only notify if the invoice is at least 1 day overdue
                // and skip if we've already notified recently (within 7 days)
                // This prevents spamming - check metadata or lastReminderSent

                await notifyInvoiceOverdue({
                    companyId: invoice.companyId,
                    invoice: {
                        id: invoice.id,
                        invoiceNumber: invoice.invoiceNumber,
                        balanceDue: invoice.totalAmount - (invoice.paidAmount || 0),
                    },
                    daysOverdue,
                });

                results.push({
                    invoiceId: invoice.id,
                    invoiceNumber: invoice.invoiceNumber,
                    daysOverdue,
                    success: true,
                });

                logger.info(`Notified: Invoice ${invoice.invoiceNumber} is ${daysOverdue} days overdue`);
            } catch (err) {
                logger.error(`Failed to notify for invoice ${invoice.id}: ${err.message}`);
                results.push({
                    invoiceId: invoice.id,
                    success: false,
                    error: err.message,
                });
            }
        }
    } catch (err) {
        logger.error(`Error fetching overdue invoices: ${err.message}`);
    }

    return results;
}

const job = cron.schedule(CRON_SCHEDULE, async () => {
    logger.info('Starting daily overdue invoice check...');

    try {
        const results = await processOverdueInvoices();

        const successful = results.filter(r => r.success).length;
        const failed = results.filter(r => !r.success).length;

        logger.info(`Processed ${results.length} overdue invoices: ${successful} notified, ${failed} failed`);
    } catch (error) {
        logger.error(`Error in overdue invoice cron: ${error.message}`);
    }
}, {
    scheduled: true,
    timezone: "Asia/Kolkata"
});

logger.info('Invoice Overdue Cron scheduled to run daily at 8:00 AM IST');

// Export for manual triggering/testing
export { processOverdueInvoices };
export default job;
