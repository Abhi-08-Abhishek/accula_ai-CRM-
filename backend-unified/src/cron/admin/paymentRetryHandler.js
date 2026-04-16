import cron from 'node-cron';
// NOTE: Folder name is "Admin" (capital A) in the filesystem, so keep import case in sync
import invoiceRepo from '../../repositories/admin/invoiceRepository.js';
import billingService from '../../services/admin/billingService.js';
import emailService from '../../services/admin/emailService.js';
import config from '../../config/admin/index.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('payment-retry-handler');

/**
 * Payment Retry Handler
 * Runs every 6 hours to retry failed payments
 */
export const startPaymentRetryHandler = () => {
    logger.info('Starting payment retry handler...');

    cron.schedule(config.cron.paymentRetry, async () => {
        logger.info('Running payment retry...');

        try {
            // Find invoices pending retry
            const pendingInvoices = await invoiceRepo.findPendingForRetry();

            logger.info(`Found ${pendingInvoices.length} invoices to retry`);

            for (const invoice of pendingInvoices) {
                try {
                    // Retry payment
                    const order = await billingService.retryPayment(invoice.id);

                    if (order) {
                        logger.info(`Retry initiated for invoice: ${invoice.invoiceNumber}`);

                        // Send retry notification - use company email directly
                        const company = invoice.subscription.company;
                        if (company && company.email) {
                            const user = { email: company.email, name: company.name };
                            await emailService.sendPaymentFailedEmail(user, company, invoice);
                        }
                    } else {
                        logger.warn(`Max retries reached for invoice: ${invoice.invoiceNumber}`);
                    }
                } catch (error) {
                    logger.error(`Failed to retry payment for invoice ${invoice.invoiceNumber}:`, error);
                }
            }

        } catch (error) {
            logger.error('Payment retry handler failed:', error);
        }
    });
};

// Auto-start when imported
startPaymentRetryHandler();

export default startPaymentRetryHandler;
