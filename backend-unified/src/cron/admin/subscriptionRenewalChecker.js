import cron from 'node-cron';
// NOTE: Folder name is "Admin" (capital A) in the filesystem, so keep import case in sync
import subscriptionRepo from '../../repositories/admin/subscriptionRepository.js';
import subscriptionService from '../../services/admin/subscriptionService.js';
import emailService from '../../services/admin/emailService.js';
import { daysRemaining } from '../../utils/admin/helpers.js';
import config from '../../config/admin/index.js';
import { createLogger } from '../../common/middleware/logger.js';
import prisma from '../../utils/prisma.js';


const logger = createLogger('subscription-renewal-checker');

/**
 * Subscription Renewal Checker
 * Runs daily to check upcoming renewals, send reminders, and handle expirations
 */
export const startRenewalChecker = () => {
    logger.info('Starting subscription renewal checker...');

    cron.schedule(config.cron.renewalCheck, async () => {
        logger.info('Running subscription renewal check...');

        try {
            // 1. Handle expired subscriptions
            await handleExpiredSubscriptions();

            // 2. Send renewal reminders for upcoming expirations
            await sendRenewalReminders();

        } catch (error) {
            logger.error('Renewal check failed:', error);
        }
    });
};

/**
 * Handle subscriptions that have expired
 * Marks them as PastDue or Expired based on configuration
 */
const handleExpiredSubscriptions = async () => {
    try {
        const now = new Date();

        // Find active subscriptions that have passed their currentPeriodEnd
        const expiredSubscriptions = await subscriptionRepo.findExpiringSubscriptions(now);

        logger.info(`Found ${expiredSubscriptions.length} expired subscriptions to process`);

        for (const subscription of expiredSubscriptions) {
            const company = subscription.company;
            const user = await getUserByCompanyId(company.id);

            // Check if subscription is past grace period (e.g., 3 days after expiry)
            const daysPastExpiry = -daysRemaining(subscription.currentPeriodEnd);

            if (daysPastExpiry > 3) {
                // Mark as Expired after grace period
                await subscriptionRepo.update(subscription.id, {
                    status: 'Expired',
                    canceledAt: new Date(),
                });

                if (user) {
                    await emailService.sendSubscriptionExpiredEmail(user, company, subscription);
                    logger.info(`Subscription expired for company: ${company.name}`);
                }
            } else if (daysPastExpiry > 0) {
                // Mark as PastDue during grace period
                await subscriptionRepo.update(subscription.id, {
                    status: 'PastDue',
                });

                if (user) {
                    await emailService.sendPaymentOverdueEmail(user, company, subscription, daysPastExpiry);
                    logger.warn(`Subscription past due for company: ${company.name} (${daysPastExpiry} days overdue)`);
                }
            }
        }
    } catch (error) {
        logger.error('Failed to handle expired subscriptions:', error);
    }
};

/**
 * Send renewal reminders for subscriptions expiring soon
 * Sends reminders at 7, 3, and 1 day(s) before expiry
 */
const sendRenewalReminders = async () => {
    try {
        // Get all active subscriptions
        const activeSubscriptions = await subscriptionRepo.findByStatus('Active');

        logger.info(`Checking ${activeSubscriptions.length} active subscriptions for renewal reminders`);

        for (const subscription of activeSubscriptions) {
            const days = daysRemaining(subscription.currentPeriodEnd);
            const company = subscription.company;
            const user = await getUserByCompanyId(company.id);

            if (!user) continue;

            // Send reminders at 7, 3, and 1 day(s) before renewal
            if (days === 7 || days === 3 || days === 1) {
                // Check if reminder was already sent today (to avoid duplicates)
                const alreadySent = await checkReminderSent(subscription.id, days);

                if (!alreadySent) {
                    await emailService.sendRenewalReminderEmail(user, company, subscription, days);
                    await recordReminderSent(subscription.id, days);
                    logger.info(`Sent renewal reminder to ${user.email} for ${company.name} (${days} day${days > 1 ? 's' : ''} left)`);
                }
            }

            // Also send a final renewal notice on the day of expiry
            if (days === 0) {
                await emailService.sendRenewalDueNowEmail(user, company, subscription);
                logger.info(`Sent final renewal notice to ${user.email} for ${company.name}`);
            }
        }
    } catch (error) {
        logger.error('Failed to send renewal reminders:', error);
    }
};

/**
 * Check if a reminder was already sent for this subscription and day threshold
 */
const checkReminderSent = async (subscriptionId, daysThreshold) => {
    try {
        // Check subscription metadata for reminder tracking
        const subscription = await subscriptionRepo.findById(subscriptionId);
        const metadata = subscription.metadata || {};
        const remindersSent = metadata.remindersSent || {};

        const today = new Date().toISOString().split('T')[0];
        const reminderKey = `${daysThreshold}_days`;

        return remindersSent[reminderKey] === today;
    } catch (error) {
        return false;
    }
};

/**
 * Record that a reminder was sent
 */
const recordReminderSent = async (subscriptionId, daysThreshold) => {
    try {
        const subscription = await subscriptionRepo.findById(subscriptionId);
        const metadata = subscription.metadata || {};
        const remindersSent = metadata.remindersSent || {};

        const today = new Date().toISOString().split('T')[0];
        const reminderKey = `${daysThreshold}_days`;

        remindersSent[reminderKey] = today;

        await subscriptionRepo.update(subscriptionId, {
            metadata: {
                ...metadata,
                remindersSent,
            },
        });
    } catch (error) {
        logger.error('Failed to record reminder sent:', error);
    }
};

/**
 * Helper to get user by company ID
 * Directly queries the database for the company owner's details
 */
const getUserByCompanyId = async (companyId) => {
    try {

        // Get company with creator (owner)
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            include: {
                creator: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });

        if (company?.creator) {
            return {
                id: company.creator.id,
                name: company.creator.name,
                email: company.creator.email,
            };
        }

        // Fallback: Try to get email from company record itself
        if (company?.email) {
            return {
                email: company.email,
                name: company.name,
            };
        }

        return null;
    } catch (error) {
        logger.error(`Failed to get user for company ${companyId}:`, error.message);
        return null;
    }
};

// Auto-start when imported
startRenewalChecker();

export default startRenewalChecker;
