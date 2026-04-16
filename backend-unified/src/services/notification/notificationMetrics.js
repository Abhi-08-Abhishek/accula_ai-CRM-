// src/services/notification/notificationMetrics.js
// Production-Grade Metrics for Multi-Tenant Notification System
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { rateLimiter } from "./rateLimiter.js";
import { retryService } from "./retryService.js";
import { getCompanySocketCount } from "./socketService.js";

const logger = createLogger("notificationMetrics");

// ============================================================
// METRICS COLLECTOR
// ============================================================

class NotificationMetrics {
    constructor() {
        this.counters = {
            notificationsSent: 0,
            notificationsFailed: 0,
            rateLimitBlocked: 0,
            retrySent: 0,
            retrySuccess: 0,
            retryFailed: 0,
        };
        this.startTime = Date.now();
        this.lastReset = Date.now();
    }

    // ============================================================
    // COUNTER METHODS
    // ============================================================

    /**
     * Increment a counter
     * @param {string} counter - Counter name
     * @param {number} value - Value to increment by
     */
    increment(counter, value = 1) {
        if (this.counters[counter] !== undefined) {
            this.counters[counter] += value;
        }
    }

    /**
     * Get current counter values
     * @returns {Object} Current counters
     */
    getCounters() {
        return { ...this.counters };
    }

    /**
     * Reset counters
     */
    resetCounters() {
        Object.keys(this.counters).forEach(key => {
            this.counters[key] = 0;
        });
        this.lastReset = Date.now();
    }

    // ============================================================
    // DATABASE METRICS
    // ============================================================

    /**
     * Get notification statistics from database
     * @param {string} companyId - Optional company filter
     * @returns {Promise<Object>} Database metrics
     */
    async getDatabaseStats(companyId = null) {
        try {
            const where = companyId ? { companyId } : {};

            const [total, unread, byStatus, byCategory, byPriority] = await Promise.all([
                // Total notifications
                prisma.notification.count({ where }),

                // Unread notifications
                prisma.notification.count({
                    where: { ...where, isRead: false },
                }),

                // By delivery status
                prisma.notificationDeliveryLog.groupBy({
                    by: ["status"],
                    _count: true,
                }),

                // By category
                prisma.notification.groupBy({
                    by: ["category"],
                    where,
                    _count: true,
                }),

                // By priority
                prisma.notification.groupBy({
                    by: ["priority"],
                    where,
                    _count: true,
                }),
            ]);

            return {
                total,
                unread,
                readRate: total > 0 ? (((total - unread) / total) * 100).toFixed(2) : 0,
                byStatus: byStatus.reduce((acc, item) => {
                    acc[item.status] = item._count;
                    return acc;
                }, {}),
                byCategory: byCategory.reduce((acc, item) => {
                    acc[item.category] = item._count;
                    return acc;
                }, {}),
                byPriority: byPriority.reduce((acc, item) => {
                    acc[item.priority] = item._count;
                    return acc;
                }, {}),
            };
        } catch (error) {
            logger.error("Error getting database stats:", error);
            return null;
        }
    }

    /**
     * Get delivery success rate
     * @returns {Promise<Object>} Delivery metrics
     */
    async getDeliveryMetrics() {
        try {
            const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

            const [sent, delivered, failed] = await Promise.all([
                prisma.notificationDeliveryLog.count({
                    where: { createdAt: { gte: last24h } },
                }),
                prisma.notificationDeliveryLog.count({
                    where: {
                        status: "DELIVERED",
                        createdAt: { gte: last24h },
                    },
                }),
                prisma.notificationDeliveryLog.count({
                    where: {
                        status: "FAILED",
                        createdAt: { gte: last24h },
                    },
                }),
            ]);

            return {
                period: "24h",
                sent,
                delivered,
                failed,
                successRate: sent > 0 ? ((delivered / sent) * 100).toFixed(2) : 0,
                failureRate: sent > 0 ? ((failed / sent) * 100).toFixed(2) : 0,
            };
        } catch (error) {
            logger.error("Error getting delivery metrics:", error);
            return null;
        }
    }

    // ============================================================
    // SYSTEM METRICS
    // ============================================================

    /**
     * Get comprehensive system metrics
     * @param {string} companyId - Optional company filter
     * @returns {Promise<Object>} Complete metrics
     */
    async getSystemMetrics(companyId = null) {
        try {
            const [dbStats, deliveryMetrics] = await Promise.all([
                this.getDatabaseStats(companyId),
                this.getDeliveryMetrics(),
            ]);

            const socketCount = companyId
                ? await getCompanySocketCount(companyId)
                : 0;

            return {
                timestamp: new Date().toISOString(),
                uptime: Math.floor((Date.now() - this.startTime) / 1000),
                lastReset: new Date(this.lastReset).toISOString(),

                // Runtime counters
                counters: this.getCounters(),

                // Database statistics
                database: dbStats,

                // Delivery performance
                delivery: deliveryMetrics,

                // Rate limiter stats
                rateLimiter: rateLimiter.getMetrics(),

                // Retry service stats
                retryService: retryService.getMetrics(),

                // Socket connections
                sockets: {
                    companyConnections: socketCount,
                },

                // Memory usage
                memory: {
                    heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
                    heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
                    rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
                },
            };
        } catch (error) {
            logger.error("Error getting system metrics:", error);
            return {
                error: error.message,
                timestamp: new Date().toISOString(),
            };
        }
    }

    /**
     * Get metrics summary for health check
     * @returns {Object} Health check metrics
     */
    async getHealthCheck() {
        try {
            const deliveryMetrics = await this.getDeliveryMetrics();
            const successRate = parseFloat(deliveryMetrics?.successRate || 0);

            return {
                status: successRate >= 95 ? "healthy" : successRate >= 80 ? "degraded" : "unhealthy",
                successRate: `${successRate}%`,
                pendingRetries: retryService.getMetrics().pendingRetries,
                rateLimiterEntries: rateLimiter.getMetrics().activeEntries,
                uptime: Math.floor((Date.now() - this.startTime) / 1000),
            };
        } catch (error) {
            logger.error("Error getting health check:", error);
            return {
                status: "error",
                error: error.message,
            };
        }
    }
}

// Export singleton instance
export const notificationMetrics = new NotificationMetrics();

export default notificationMetrics;
