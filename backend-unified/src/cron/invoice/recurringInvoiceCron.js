import cron from "node-cron";
import { processDueRecurringInvoices } from "../../controllers/invoice/recurringInvoiceController.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("recurring-invoice-cron");

/**
 * Recurring Invoice Cron Job
 * Runs daily at 6:00 AM IST to generate invoices from recurring profiles
 */

// Schedule: Every day at 6:00 AM IST
const CRON_SCHEDULE = "0 6 * * *";

const job = cron.schedule(CRON_SCHEDULE, async () => {
    logger.info('Starting daily recurring invoice processing...');

    try {
        const results = await processDueRecurringInvoices();

        const successful = results.filter(r => r.success).length;
        const failed = results.filter(r => !r.success).length;

        logger.info(`Processed ${results.length} recurring invoices: ${successful} success, ${failed} failed`);

        if (failed > 0) {
            logger.warn('Failed invoices:', results.filter(r => !r.success));
        }
    } catch (error) {
        logger.error(`Error processing recurring invoices: ${error.message}`);
    }
}, {
    scheduled: true,
    timezone: "Asia/Kolkata"
});

logger.info('Recurring Invoice Cron scheduled to run daily at 6:00 AM IST');

export default job;
