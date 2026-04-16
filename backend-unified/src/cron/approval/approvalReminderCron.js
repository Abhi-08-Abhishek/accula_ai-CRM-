import cron from 'node-cron';
import { createLogger } from '../../common/middleware/logger.js';
import { approvalsNotificationJob } from '../../services/approval/ApprovalsNotificationJob.js';

const logger = createLogger('approval-reminder-cron');

/**
 * Approval Reminder Cron Job
 * Runs daily to remind approvers of pending tasks.
 * Default schedule: 10:00 AM IST
 */
export const startApprovalReminderCron = () => {
    const cronExpression = process.env.CRON_APPROVAL_REMINDERS || '0 10 * * *'; // 10 AM daily

    logger.info(`Starting approval reminder cron job (${cronExpression})...`);

    cron.schedule(cronExpression, async () => {
        logger.info('Running proactive approval reminders...');
        try {
            await approvalsNotificationJob.run();
        } catch (error) {
            logger.error('Approval reminder job failed:', error);
        }
    });
};

// Auto-start
if (process.env.ENABLE_APPROVAL_REMINDERS_CRON !== 'false') {
    startApprovalReminderCron();
}
