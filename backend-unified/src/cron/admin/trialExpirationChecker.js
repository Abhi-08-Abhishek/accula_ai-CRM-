import cron from 'node-cron';
// NOTE: Folder name is "Admin" (capital A) in the filesystem, so keep import case in sync
import subscriptionRepo from '../../repositories/admin/subscriptionRepository.js';
import subscriptionService from '../../services/admin/subscriptionService.js';
import emailService from '../../services/admin/emailService.js';
import { daysRemaining } from '../../utils/admin/helpers.js';
import config from '../../config/admin/index.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('trial-expiration-checker');

/**
 * Trial Expiration Checker
 * Runs daily to check and expire trials
 */
export const startTrialExpirationChecker = () => {
    logger.info('Starting trial expiration checker...');

    cron.schedule(config.cron.trialCheck, async () => {
        logger.info('Running trial expiration check...');

        try {
            const now = new Date();

            // Find expiring trials
            const expiringTrials = await subscriptionRepo.findExpiringTrials(now);

            logger.info(`Found ${expiringTrials.length} expiring trials`);

            for (const subscription of expiringTrials) {
                // Expire the trial
                await subscriptionService.expireTrial(subscription.id);

                // Send expiration email
                const company = subscription.company;
                const user = await getUserByCompanyId(company.id);

                if (user) {
                    await emailService.sendTrialExpiredEmail(user, company);
                }

                logger.info(`Expired trial for company: ${company.name}`);
            }

            // Send reminders for trials ending soon
            await sendTrialReminders();

        } catch (error) {
            logger.error('Trial expiration check failed:', error);
        }
    });
};

/**
 * Send trial ending reminders
 */
const sendTrialReminders = async () => {
    try {
        const subscriptions = await subscriptionRepo.findByStatus('Trialing');

        for (const subscription of subscriptions) {
            const days = daysRemaining(subscription.trialEnd);
            const company = subscription.company;
            const user = await getUserByCompanyId(company.id);

            if (!user) continue;

            // Send reminders at 7, 3, and 1 day before expiry
            if (days === 7 || days === 3 || days === 1) {
                await emailService.sendTrialEndingEmail(user, company, subscription, days);
                logger.info(`Sent trial reminder to ${user.email} (${days} days left)`);
            }
        }
    } catch (error) {
        logger.error('Failed to send trial reminders:', error);
    }
};

/**
 * Helper to get user by company ID
 * Calls user-service or falls back to company data
 */
const getUserByCompanyId = async (companyId) => {
    try {
        // Try to get from company record (includes email)
        const subscription = await subscriptionRepo.findByCompanyId(companyId);
        if (subscription && subscription.company && subscription.company.email) {
            return {
                email: subscription.company.email,
                name: subscription.company.name,
            };
        }
        return null;
    } catch (error) {
        logger.error(`Failed to get user for company ${companyId}:`, error.message);
        return null;
    }
};

// Auto-start when imported
startTrialExpirationChecker();

export default startTrialExpirationChecker;
