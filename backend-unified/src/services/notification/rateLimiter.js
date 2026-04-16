// src/services/notification/rateLimiter.js
// Production-Grade Rate Limiter for Multi-Tenant SaaS Notifications
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("notificationRateLimiter");

// ============================================================
// RATE LIMIT CONFIGURATION
// ============================================================

const RATE_LIMITS = {
    // Per user limits
    user: {
        maxPerHour: 100,           // Max notifications per user per hour
        maxPerMinute: 20,          // Burst protection
        maxHighPriority: 50,       // High/Urgent priority per hour
    },
    // Per company limits (for broadcasts)
    company: {
        maxBroadcastsPerHour: 10,  // Company-wide broadcasts per hour
        maxPerHour: 1000,          // Total company notifications per hour
    },
    // Rate limit window durations (in ms)
    windows: {
        minute: 60 * 1000,
        hour: 60 * 60 * 1000,
    },
};

// ============================================================
// IN-MEMORY RATE LIMIT STORE
// For production, replace with Redis for distributed rate limiting
// ============================================================

class RateLimitStore {
    constructor() {
        this.store = new Map();
        this.cleanupInterval = null;

        // Start cleanup interval to prevent memory leaks
        this.startCleanup();
    }

    /**
     * Get rate limit entry for a key
     * @param {string} key - Rate limit key (e.g., "user:123:company:456")
     * @returns {Object} Rate limit entry
     */
    get(key) {
        const entry = this.store.get(key);
        if (!entry) {
            return this.createEntry();
        }
        return entry;
    }

    /**
     * Set rate limit entry
     * @param {string} key - Rate limit key
     * @param {Object} entry - Rate limit entry
     */
    set(key, entry) {
        this.store.set(key, entry);
    }

    /**
     * Create new rate limit entry
     * @returns {Object} Fresh rate limit entry
     */
    createEntry() {
        const now = Date.now();
        return {
            minuteCount: 0,
            minuteStart: now,
            hourCount: 0,
            hourStart: now,
            highPriorityCount: 0,
            highPriorityStart: now,
            lastNotification: null,
        };
    }

    /**
     * Cleanup expired entries to prevent memory leaks
     */
    startCleanup() {
        // Run cleanup every 5 minutes
        this.cleanupInterval = setInterval(() => {
            const now = Date.now();
            const expiryTime = RATE_LIMITS.windows.hour * 2; // 2 hours

            let cleaned = 0;
            for (const [key, entry] of this.store.entries()) {
                if (now - entry.hourStart > expiryTime) {
                    this.store.delete(key);
                    cleaned++;
                }
            }

            if (cleaned > 0) {
                logger.info(`Rate limiter cleanup: removed ${cleaned} expired entries`);
            }
        }, 5 * 60 * 1000);
    }

    /**
     * Stop cleanup interval (for graceful shutdown)
     */
    stopCleanup() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
            this.cleanupInterval = null;
        }
    }

    /**
     * Get current store size (for monitoring)
     * @returns {number} Number of rate limit entries
     */
    size() {
        return this.store.size;
    }

    /**
     * Clear all entries (for testing)
     */
    clear() {
        this.store.clear();
    }
}

// Singleton instance
const rateLimitStore = new RateLimitStore();

// ============================================================
// RATE LIMITER CLASS
// ============================================================

class NotificationRateLimiter {
    constructor() {
        this.store = rateLimitStore;
        this.limits = RATE_LIMITS;
    }

    /**
     * Generate rate limit key for user/employee
     * @param {Object} params
     * @returns {string} Rate limit key
     */
    getUserKey({ companyId, userId, employeeId }) {
        const userPart = userId ? `user:${userId}` : `employee:${employeeId}`;
        return `${userPart}:company:${companyId}`;
    }

    /**
     * Generate rate limit key for company broadcasts
     * @param {string} companyId
     * @returns {string} Rate limit key
     */
    getCompanyKey(companyId) {
        return `broadcast:company:${companyId}`;
    }

    /**
     * Check if notification can be sent (user rate limit)
     * @param {Object} params
     * @returns {Object} { allowed: boolean, reason?: string, retryAfter?: number }
     */
    checkUserLimit({ companyId, userId, employeeId, priority = "NORMAL" }) {
        const key = this.getUserKey({ companyId, userId, employeeId });
        const entry = this.store.get(key);
        const now = Date.now();

        // Reset windows if expired
        if (now - entry.minuteStart > this.limits.windows.minute) {
            entry.minuteCount = 0;
            entry.minuteStart = now;
        }

        if (now - entry.hourStart > this.limits.windows.hour) {
            entry.hourCount = 0;
            entry.hourStart = now;
            entry.highPriorityCount = 0;
            entry.highPriorityStart = now;
        }

        // Check minute limit (burst protection)
        if (entry.minuteCount >= this.limits.user.maxPerMinute) {
            const retryAfter = Math.ceil((entry.minuteStart + this.limits.windows.minute - now) / 1000);
            logger.warn(`Rate limit exceeded (minute) for ${key}`);
            return {
                allowed: false,
                reason: "Too many notifications. Please wait a moment.",
                retryAfter,
                limitType: "minute",
            };
        }

        // Check hour limit
        if (entry.hourCount >= this.limits.user.maxPerHour) {
            const retryAfter = Math.ceil((entry.hourStart + this.limits.windows.hour - now) / 1000);
            logger.warn(`Rate limit exceeded (hour) for ${key}`);
            return {
                allowed: false,
                reason: "Hourly notification limit reached.",
                retryAfter,
                limitType: "hour",
            };
        }

        // Check high priority limit
        if ((priority === "HIGH" || priority === "URGENT") &&
            entry.highPriorityCount >= this.limits.user.maxHighPriority) {
            const retryAfter = Math.ceil((entry.highPriorityStart + this.limits.windows.hour - now) / 1000);
            logger.warn(`High priority rate limit exceeded for ${key}`);
            return {
                allowed: false,
                reason: "High priority notification limit reached.",
                retryAfter,
                limitType: "highPriority",
            };
        }

        return { allowed: true };
    }

    /**
     * Check if broadcast can be sent (company rate limit)
     * @param {string} companyId
     * @returns {Object} { allowed: boolean, reason?: string, retryAfter?: number }
     */
    checkBroadcastLimit(companyId) {
        const key = this.getCompanyKey(companyId);
        const entry = this.store.get(key);
        const now = Date.now();

        // Reset window if expired
        if (now - entry.hourStart > this.limits.windows.hour) {
            entry.hourCount = 0;
            entry.hourStart = now;
        }

        // Check broadcast limit
        if (entry.hourCount >= this.limits.company.maxBroadcastsPerHour) {
            const retryAfter = Math.ceil((entry.hourStart + this.limits.windows.hour - now) / 1000);
            logger.warn(`Broadcast rate limit exceeded for company ${companyId}`);
            return {
                allowed: false,
                reason: "Company broadcast limit reached. Try again later.",
                retryAfter,
                limitType: "broadcast",
            };
        }

        return { allowed: true };
    }

    /**
     * Record notification sent (increment counters)
     * @param {Object} params
     */
    recordNotification({ companyId, userId, employeeId, priority = "NORMAL", isBroadcast = false }) {
        const now = Date.now();

        if (isBroadcast) {
            const key = this.getCompanyKey(companyId);
            const entry = this.store.get(key);
            entry.hourCount++;
            entry.lastNotification = now;
            this.store.set(key, entry);
        } else {
            const key = this.getUserKey({ companyId, userId, employeeId });
            const entry = this.store.get(key);

            entry.minuteCount++;
            entry.hourCount++;
            entry.lastNotification = now;

            if (priority === "HIGH" || priority === "URGENT") {
                entry.highPriorityCount++;
            }

            this.store.set(key, entry);
        }
    }

    /**
     * Get rate limit status for user (for API response)
     * @param {Object} params
     * @returns {Object} Rate limit status
     */
    getStatus({ companyId, userId, employeeId }) {
        const key = this.getUserKey({ companyId, userId, employeeId });
        const entry = this.store.get(key);
        const now = Date.now();

        // Calculate remaining
        const minuteRemaining = Math.max(0, this.limits.user.maxPerMinute - entry.minuteCount);
        const hourRemaining = Math.max(0, this.limits.user.maxPerHour - entry.hourCount);

        // Calculate reset times
        const minuteReset = Math.max(0, entry.minuteStart + this.limits.windows.minute - now);
        const hourReset = Math.max(0, entry.hourStart + this.limits.windows.hour - now);

        return {
            minuteLimit: this.limits.user.maxPerMinute,
            minuteRemaining,
            minuteResetMs: minuteReset,
            hourLimit: this.limits.user.maxPerHour,
            hourRemaining,
            hourResetMs: hourReset,
            lastNotification: entry.lastNotification,
        };
    }

    /**
     * Get metrics for monitoring
     * @returns {Object} Rate limiter metrics
     */
    getMetrics() {
        return {
            activeEntries: this.store.size(),
            limits: this.limits,
            uptime: process.uptime(),
        };
    }

    /**
     * Graceful shutdown
     */
    shutdown() {
        this.store.stopCleanup();
        logger.info("Rate limiter shut down gracefully");
    }
}

// Export singleton instance
export const rateLimiter = new NotificationRateLimiter();

export default rateLimiter;
