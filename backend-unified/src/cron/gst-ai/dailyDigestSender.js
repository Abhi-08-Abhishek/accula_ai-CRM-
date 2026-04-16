import cron from 'node-cron';
import prisma from '../../utils/prisma.js';
import { DailyDigestService } from '../../services/gst-ai/DailyDigestService.js';
import { createLogger } from '../../common/middleware/logger.js';
import config from '../../config/admin/index.js';
import pLimit from 'p-limit';

const companyLimit = pLimit(3); // 3 companies in parallel
const userLimit = pLimit(5);    // 5 users in parallel per company

const logger = createLogger('daily-digest-sender');
const digestService = new DailyDigestService();

/**
 * Daily Digest Sender Cron Job
 * Runs daily to generate and send daily work digests to users and employees
 * Default schedule: 9:00 AM IST (can be configured via CRON_DAILY_DIGEST env var)
 */
export const startDailyDigestSender = () => {
    const cronExpression = '* * * * *'; // Run every minute to check for pending company digests

    logger.info(`Starting dynamic daily digest scheduler (Check every minute)...`);

    cron.schedule(cronExpression, async () => {
        const now = new Date();
        const currentTime = now.toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZone: 'Asia/Kolkata'
        });

        try {
            await generateAndSendAllDigests(currentTime);
        } catch (error) {
            logger.error('Daily digest job failed:', error);
        }
    });
};

/**
 * Generate and send digests for all companies
 */
async function generateAndSendAllDigests(currentTime = null) {
    try {
        const companies = await prisma.company.findMany({
            include: { reminderConfig: true }
        });

        const companiesToProcess = currentTime
            ? companies.filter(c => {
                const config = c.reminderConfig;
                if (!config || config.dailyDigestEnabled === false) return false;
                return config.dailyDigestTime === currentTime; // e.g., "09:00" === "09:00"
            })
            : companies;

        if (companiesToProcess.length === 0) return;

        logger.info(`Processing ${companiesToProcess.length} companies for daily digests at ${currentTime || 'Manual'}`);

        const companyPromises = companiesToProcess.map(company => companyLimit(async () => {
            try {
                await processCompanyDigests(company.id, company.name);
            } catch (error) {
                logger.error(`Failed to process digests for company ${company.id}:`, error);
            }
        }));

        await Promise.allSettled(companyPromises);

        logger.info('Daily digest generation and sending completed');
    } catch (error) {
        logger.error('Error in generateAndSendAllDigests:', error);
        throw error;
    }
}

/**
 * Process digests for a single company
 */
async function processCompanyDigests(companyId, companyName) {
    logger.info(`Processing digests for company: ${companyName} (${companyId})`);

    // Get all users for the company
    const companyUsers = await prisma.companyUser.findMany({
        where: { companyId },
        include: {
            user: {
                select: {
                    id: true,
                    email: true,
                    name: true,
                    phone: true,
                }
            }
        }
    });

    // Get all employees for the company
    const employees = await prisma.employee.findMany({
        where: { companyId },
        select: {
            id: true,
            email: true,
            name: true,
        }
    });

    // Process user digests
    const userPromises = companyUsers.map(companyUser => userLimit(async () => {
        if (!companyUser.user) return;

        try {
            // Generate digest
            const digest = await digestService.generateUserDigest(companyId, companyUser.userId);

            // Send email if user has email and digest was just created (not already sent)
            if (companyUser.user.email && !digest.emailSent) {
                try {
                    await digestService.sendDigestEmail(
                        digest.id,
                        companyUser.user.email,
                        companyUser.user.name || 'there'
                    );
                    logger.info(`Sent digest email to user: ${companyUser.user.email}`);
                } catch (emailError) {
                    logger.error(`Failed to send email to user ${companyUser.user.email}:`, emailError);
                }
            }

            // Send WhatsApp if user has phone and WhatsApp delivery is enabled
            const userPhone = companyUser.user.phone;
            const isWhatsAppEnabled = process.env.WHATSAPP_DIGEST_ENABLED !== 'false';
            const wasSent = digest.metadata?.whatsappSent;

            if (userPhone && isWhatsAppEnabled && !wasSent) {
                try {
                    await digestService.sendDigestWhatsApp(
                        companyUser.userId,
                        userPhone,
                        companyId
                    );
                    logger.info(`Sent WhatsApp digest to user: ${userPhone}`);
                } catch (wsError) {
                    logger.error(`Failed to send WhatsApp to user ${userPhone}: ${wsError.message}`);
                }
            }
        } catch (error) {
            logger.error(`Failed to process digest for user ${companyUser.userId}:`, error);
        }
    }));

    // Process employee digests
    const employeePromises = employees.map(employee => userLimit(async () => {
        if (!employee.email) return;

        try {
            // Generate digest
            const digest = await digestService.generateEmployeeDigest(companyId, employee.id);

            // Send email if digest was just created (not already sent)
            if (!digest.emailSent) {
                try {
                    await digestService.sendDigestEmail(
                        digest.id,
                        employee.email,
                        employee.name || 'there'
                    );
                    logger.info(`Sent digest email to employee: ${employee.email}`);
                } catch (emailError) {
                    logger.error(`Failed to send email to employee ${employee.email}:`, emailError);
                }
            }
        } catch (error) {
            logger.error(`Failed to process digest for employee ${employee.id}:`, error);
        }
    }));

    await Promise.allSettled([...userPromises, ...employeePromises]);

    logger.info(`Completed processing digests for company: ${companyName}`);
}

/**
 * Manual trigger function (for testing or manual execution)
 */
export async function runDailyDigestJob() {
    logger.info('Manually triggering daily digest job...');
    await generateAndSendAllDigests();
}

// Auto-start if this file is imported (for server.js)
if (process.env.ENABLE_DAILY_DIGEST_CRON !== 'false') {
    startDailyDigestSender();
}

