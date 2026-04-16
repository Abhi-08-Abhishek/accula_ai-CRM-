// src/services/notification/retryService.js
// Production-Grade Retry Service for Failed Notification Deliveries
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { emitToUser } from "./socketService.js";
import { whatsAppNotificationService } from "../whatsapp/WhatsAppNotificationService.js";


const logger = createLogger("notificationRetryService");

// ============================================================
// RETRY CONFIGURATION
// ============================================================

const RETRY_CONFIG = {
    maxRetries: 3,
    // Exponential backoff delays (in ms)
    delays: [
        60 * 1000,      // 1 minute
        5 * 60 * 1000,  // 5 minutes
        15 * 60 * 1000, // 15 minutes
    ],
    // Channels that support retry
    retryableChannels: ["EMAIL", "PUSH", "SMS", "WHATSAPP"],
    // Statuses that trigger retry
    retryableStatuses: ["FAILED", "PENDING"],
};

// ============================================================
// RETRY SERVICE CLASS
// ============================================================

class NotificationRetryService {
    constructor() {
        this.pendingRetries = new Map();
        this.isRunning = false;
    }

    /**
     * Schedule a retry for a failed delivery
     * @param {Object} params
     * @returns {Promise<Object>} Scheduled retry info
     */
    async scheduleRetry({ notificationId, channel, currentAttempt = 0 }) {
        try {
            if (currentAttempt >= RETRY_CONFIG.maxRetries) {
                logger.warn(`Max retries reached for notification ${notificationId} on ${channel}`);
                await this.markAsFailed(notificationId, channel);
                return { scheduled: false, reason: "Max retries reached" };
            }

            const delay = RETRY_CONFIG.delays[currentAttempt] || RETRY_CONFIG.delays[RETRY_CONFIG.delays.length - 1];
            const scheduledTime = new Date(Date.now() + delay);

            // Update delivery log with retry info
            await prisma.notificationDeliveryLog.updateMany({
                where: {
                    notificationId,
                    channel,
                },
                data: {
                    status: "RETRY_SCHEDULED",
                    attemptCount: currentAttempt + 1,
                    lastAttemptAt: new Date(),
                },
            });

            // Schedule the retry
            const retryKey = `${notificationId}:${channel}`;
            const timeoutId = setTimeout(async () => {
                await this.executeRetry(notificationId, channel, currentAttempt + 1);
                this.pendingRetries.delete(retryKey);
            }, delay);

            this.pendingRetries.set(retryKey, {
                timeoutId,
                notificationId,
                channel,
                attempt: currentAttempt + 1,
                scheduledTime,
            });

            logger.info(`Retry scheduled for ${notificationId}:${channel} | Attempt ${currentAttempt + 1} | In ${delay / 1000}s`);

            return {
                scheduled: true,
                attempt: currentAttempt + 1,
                scheduledTime,
            };
        } catch (error) {
            logger.error(`Error scheduling retry for ${notificationId}:${channel}`, error);
            throw error;
        }
    }

    /**
     * Execute a retry attempt
     * @param {string} notificationId
     * @param {string} channel
     * @param {number} attempt
     */
    async executeRetry(notificationId, channel, attempt) {
        try {
            logger.info(`Executing retry attempt ${attempt} for ${notificationId}:${channel}`);

            // Get the notification
            const notification = await prisma.notification.findUnique({
                where: { id: notificationId },
                include: { user: true, employee: true },
            });

            if (!notification) {
                logger.warn(`Notification ${notificationId} not found for retry`);
                return;
            }

            let success = false;

            switch (channel) {
                case "IN_APP":
                    success = await this.retryInApp(notification);
                    break;
                case "EMAIL":
                    success = await this.retryEmail(notification);
                    break;
                case "PUSH":
                    success = await this.retryPush(notification);
                    break;
                case "SMS":
                    success = await this.retrySms(notification);
                    break;
                case "WHATSAPP":
                    success = await this.retryWhatsApp(notification);
                    break;

                default:
                    logger.warn(`Unknown channel ${channel} for retry`);
                    return;
            }

            if (success) {
                await this.markAsDelivered(notificationId, channel);
                logger.info(`Retry successful for ${notificationId}:${channel}`);
            } else {
                // Schedule another retry if attempts remaining
                await this.scheduleRetry({ notificationId, channel, currentAttempt: attempt });
            }
        } catch (error) {
            logger.error(`Retry execution failed for ${notificationId}:${channel}`, error);
            await this.scheduleRetry({ notificationId, channel, currentAttempt: attempt });
        }
    }

    /**
     * Retry in-app notification delivery
     */
    async retryInApp(notification) {
        try {
            emitToUser({
                companyId: notification.companyId,
                userId: notification.userId,
                employeeId: notification.employeeId,
                event: "new_notification",
                data: notification,
            });
            return true;
        } catch (error) {
            logger.error("In-app retry failed:", error);
            return false;
        }
    }

    /**
     * Retry email notification delivery
     */
    async retryEmail(notification) {
        try {
            // TODO: Implement email sending via your email service
            // Example: await emailService.sendNotificationEmail(notification);
            logger.error(`Email retry for ${notification.id} FAILED - Email service integration pending`);
            return false; // Return false to mark as FAILED
        } catch (error) {
            logger.error("Email retry failed:", error);
            return false;
        }
    }

    /**
     * Retry push notification delivery
     */
    async retryPush(notification) {
        try {
            // TODO: Implement push notification via FCM/APNS
            // Example: await pushService.send(notification);
            logger.error(`Push retry for ${notification.id} FAILED - Push service integration pending`);
            return false;
        } catch (error) {
            logger.error("Push retry failed:", error);
            return false;
        }
    }

    /**
     * Retry SMS notification delivery
     */
    async retrySms(notification) {
        try {
            // TODO: Implement SMS via Twilio/MSG91
            // Example: await smsService.send(notification);
            logger.error(`SMS retry for ${notification.id} FAILED - SMS service integration pending`);
            return false;
        } catch (error) {
            logger.error("SMS retry failed:", error);
            return false;
        }
    }

    /**
     * Retry WhatsApp notification delivery
     */
    async retryWhatsApp(notification) {
        try {
            const result = await whatsAppNotificationService.sendNotification({
                companyId: notification.companyId,
                userId: notification.userId,
                employeeId: notification.employeeId,
                vendorId: notification.vendorId,
                customerId: notification.customerId,
                title: notification.title,
                message: notification.message,
                type: notification.type,
                data: notification.data
            });
            return result.success;
        } catch (error) {
            logger.error("WhatsApp retry failed:", error);
            return false;
        }
    }

    /**
     * Mark delivery as successful
     */

    async markAsDelivered(notificationId, channel) {
        await prisma.notificationDeliveryLog.updateMany({
            where: { notificationId, channel },
            data: {
                status: "DELIVERED",
                deliveredAt: new Date(),
                lastAttemptAt: new Date(),
            },
        });

        // Update notification based on channel
        const updateField = {
            EMAIL: "emailDelivered",
            PUSH: "pushDelivered",
            SMS: "smsDelivered",
            IN_APP: "inAppDelivered",
            WHATSAPP: "whatsappDelivered",

        }[channel];

        if (updateField) {
            await prisma.notification.update({
                where: { id: notificationId },
                data: { [updateField]: true },
            });
        }
    }

    /**
     * Mark delivery as permanently failed
     */
    async markAsFailed(notificationId, channel) {
        await prisma.notificationDeliveryLog.updateMany({
            where: { notificationId, channel },
            data: {
                status: "FAILED",
                failureReason: "Max retries exceeded",
                lastAttemptAt: new Date(),
            },
        });

        logger.error(`Notification ${notificationId}:${channel} marked as permanently failed`);
    }

    /**
     * Process all pending failed deliveries (for startup recovery)
     */
    async processPendingRetries() {
        try {
            const pendingLogs = await prisma.notificationDeliveryLog.findMany({
                where: {
                    status: { in: ["FAILED", "RETRY_SCHEDULED"] },
                    attemptCount: { lt: RETRY_CONFIG.maxRetries },
                },
                include: { notification: true },
            });

            logger.info(`Found ${pendingLogs.length} pending retries to process`);

            for (const log of pendingLogs) {
                await this.scheduleRetry({
                    notificationId: log.notificationId,
                    channel: log.channel,
                    currentAttempt: log.attemptCount || 0,
                });
            }
        } catch (error) {
            logger.error("Error processing pending retries:", error);
        }
    }

    /**
     * Cancel all pending retries (for graceful shutdown)
     */
    cancelAll() {
        for (const [key, retry] of this.pendingRetries.entries()) {
            clearTimeout(retry.timeoutId);
            logger.info(`Cancelled retry for ${key}`);
        }
        this.pendingRetries.clear();
    }

    /**
     * Get retry metrics
     */
    getMetrics() {
        return {
            pendingRetries: this.pendingRetries.size,
            config: RETRY_CONFIG,
        };
    }
}

// Export singleton instance
export const retryService = new NotificationRetryService();

export default retryService;
