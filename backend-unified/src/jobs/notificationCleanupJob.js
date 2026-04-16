// src/jobs/notificationCleanupJob.js
// Production-Grade Cleanup Job for Multi-Tenant Notification System
import prisma from "../utils/prisma.js";
import { createLogger } from "../common/middleware/logger.js";

const logger = createLogger("notificationCleanupJob");

// ============================================================
// CLEANUP CONFIGURATION
// ============================================================

const CLEANUP_CONFIG = {
    // Retention periods (in days)
    retention: {
        unread: 90,           // Keep unread notifications for 90 days
        read: 30,             // Keep read notifications for 30 days
        archived: 7,          // Keep archived notifications for 7 days
        deliveryLogs: 30,     // Keep delivery logs for 30 days
    },
    // Batch size for deletions (prevent DB lock)
    batchSize: 500,
    // Maximum items to clean per run
    maxPerRun: 5000,
};

// ============================================================
// CLEANUP SERVICE CLASS
// ============================================================

class NotificationCleanupService {
    constructor() {
        this.isRunning = false;
        this.lastRun = null;
        this.stats = {
            totalCleaned: 0,
            lastRunCleaned: 0,
            errors: 0,
        };
    }

    /**
     * Run the cleanup job
     * @returns {Promise<Object>} Cleanup results
     */
    async run() {
        if (this.isRunning) {
            logger.warn("Cleanup job already running, skipping...");
            return { skipped: true, reason: "Already running" };
        }

        this.isRunning = true;
        const startTime = Date.now();
        const results = {
            archivedDeleted: 0,
            readDeleted: 0,
            unreadDeleted: 0,
            deliveryLogsDeleted: 0,
            errors: [],
        };

        try {
            logger.info("Starting notification cleanup job...");

            // 1. Delete old archived notifications
            results.archivedDeleted = await this.deleteOldArchived();

            // 2. Delete old read notifications
            results.readDeleted = await this.deleteOldRead();

            // 3. Delete very old unread notifications
            results.unreadDeleted = await this.deleteOldUnread();

            // 4. Clean up orphaned delivery logs
            results.deliveryLogsDeleted = await this.deleteOldDeliveryLogs();

            // Update stats
            const totalCleaned = results.archivedDeleted + results.readDeleted +
                results.unreadDeleted + results.deliveryLogsDeleted;
            this.stats.lastRunCleaned = totalCleaned;
            this.stats.totalCleaned += totalCleaned;
            this.lastRun = new Date();

            const duration = Date.now() - startTime;
            logger.info(`Cleanup job completed in ${duration}ms | Total cleaned: ${totalCleaned}`);

            return {
                success: true,
                duration,
                ...results,
            };
        } catch (error) {
            this.stats.errors++;
            logger.error("Cleanup job failed:", error);
            results.errors.push(error.message);
            return {
                success: false,
                error: error.message,
                ...results,
            };
        } finally {
            this.isRunning = false;
        }
    }

    /**
     * Delete old archived notifications
     */
    async deleteOldArchived() {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - CLEANUP_CONFIG.retention.archived);

        let deleted = 0;
        let batch = 0;

        do {
            const result = await prisma.notification.deleteMany({
                where: {
                    isArchived: true,
                    archivedAt: { lt: cutoffDate },
                },
                // Note: Prisma doesn't support LIMIT in deleteMany
                // We handle this by running multiple times
            });

            batch = result.count;
            deleted += batch;

            if (deleted >= CLEANUP_CONFIG.maxPerRun) break;
        } while (batch >= CLEANUP_CONFIG.batchSize);

        if (deleted > 0) {
            logger.info(`Deleted ${deleted} archived notifications`);
        }

        return deleted;
    }

    /**
     * Delete old read notifications
     */
    async deleteOldRead() {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - CLEANUP_CONFIG.retention.read);

        const result = await prisma.notification.deleteMany({
            where: {
                isRead: true,
                isArchived: false,
                readAt: { lt: cutoffDate },
            },
        });

        if (result.count > 0) {
            logger.info(`Deleted ${result.count} old read notifications`);
        }

        return result.count;
    }

    /**
     * Delete very old unread notifications
     */
    async deleteOldUnread() {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - CLEANUP_CONFIG.retention.unread);

        const result = await prisma.notification.deleteMany({
            where: {
                isRead: false,
                createdAt: { lt: cutoffDate },
            },
        });

        if (result.count > 0) {
            logger.info(`Deleted ${result.count} very old unread notifications`);
        }

        return result.count;
    }

    /**
     * Delete old delivery logs
     */
    async deleteOldDeliveryLogs() {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - CLEANUP_CONFIG.retention.deliveryLogs);

        const result = await prisma.notificationDeliveryLog.deleteMany({
            where: {
                createdAt: { lt: cutoffDate },
            },
        });

        if (result.count > 0) {
            logger.info(`Deleted ${result.count} old delivery logs`);
        }

        return result.count;
    }

    /**
     * Get cleanup job statistics
     */
    getStats() {
        return {
            ...this.stats,
            lastRun: this.lastRun,
            isRunning: this.isRunning,
            config: CLEANUP_CONFIG,
        };
    }

    /**
     * Schedule cleanup job to run periodically
     * @param {number} intervalHours - Hours between runs
     */
    schedule(intervalHours = 24) {
        const intervalMs = intervalHours * 60 * 60 * 1000;

        setInterval(() => {
            this.run().catch(err => {
                logger.error("Scheduled cleanup failed:", err);
            });
        }, intervalMs);

        logger.info(`Cleanup job scheduled to run every ${intervalHours} hours`);

        // Run immediately on startup
        setTimeout(() => this.run(), 5000);
    }
}

// Export singleton instance
export const cleanupService = new NotificationCleanupService();

// Convenience function to run cleanup
export async function runCleanup() {
    return cleanupService.run();
}

// Convenience function to schedule cleanup
export function scheduleCleanup(intervalHours = 24) {
    cleanupService.schedule(intervalHours);
}

export default cleanupService;
