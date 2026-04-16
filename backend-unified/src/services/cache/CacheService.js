/**
 * In-Memory Cache Service with PostgreSQL Fallback
 * Alternative to Redis for caching
 */

import NodeCache from 'node-cache';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('cache-service');

class CacheService {
    constructor() {
        // In-memory cache with TTL support
        this.memoryCache = new NodeCache({
            stdTTL: 3600, // 1 hour default
            checkperiod: 600, // Check for expired keys every 10 minutes
            useClones: false, // Better performance, but be careful with mutations
        });

        // Track cache hits/misses for monitoring
        this.stats = {
            hits: 0,
            misses: 0,
            sets: 0,
        };
    }

    /**
     * Get value from cache (memory first, then database)
     */
    async get(key) {
        // Try memory cache first
        const memoryValue = this.memoryCache.get(key);
        if (memoryValue !== undefined) {
            this.stats.hits++;
            logger.debug('Cache hit (memory)', { key });
            return memoryValue;
        }

        // Try database cache
        try {
            const dbEntry = await prisma.cacheEntry.findUnique({
                where: { key },
            });

            if (dbEntry) {
                // Check if expired
                if (dbEntry.expiresAt && dbEntry.expiresAt < new Date()) {
                    await this.delete(key);
                    this.stats.misses++;
                    return null;
                }

                // Store in memory cache for faster access
                const ttl = dbEntry.expiresAt
                    ? Math.floor((dbEntry.expiresAt.getTime() - Date.now()) / 1000)
                    : 0;

                if (ttl > 0) {
                    this.memoryCache.set(key, dbEntry.value, ttl);
                }

                this.stats.hits++;
                logger.debug('Cache hit (database)', { key });
                return dbEntry.value;
            }
        } catch (error) {
            logger.error('Database cache read error', { key, error: error.message });
        }

        this.stats.misses++;
        return null;
    }

    /**
     * Set value in cache (both memory and database)
     */
    async set(key, value, ttl = 3600) {
        try {
            // Set in memory cache
            this.memoryCache.set(key, value, ttl);

            // Set in database cache
            const expiresAt = ttl > 0 ? new Date(Date.now() + ttl * 1000) : null;

            await prisma.cacheEntry.upsert({
                where: { key },
                create: {
                    key,
                    value,
                    expiresAt,
                },
                update: {
                    value,
                    expiresAt,
                },
            });

            this.stats.sets++;
            logger.debug('Cache set', { key, ttl });
            return true;
        } catch (error) {
            logger.error('Cache set error', { key, error: error.message });
            return false;
        }
    }

    /**
     * Delete from cache
     */
    async delete(key) {
        try {
            // Delete from memory
            this.memoryCache.del(key);

            // Delete from database
            await prisma.cacheEntry.delete({
                where: { key },
            }).catch(() => { }); // Ignore if not found

            logger.debug('Cache deleted', { key });
            return true;
        } catch (error) {
            logger.error('Cache delete error', { key, error: error.message });
            return false;
        }
    }

    /**
     * Delete multiple keys by pattern
     */
    async deletePattern(pattern) {
        try {
            // Delete from memory
            const keys = this.memoryCache.keys();
            const matchingKeys = keys.filter(key => key.includes(pattern));
            this.memoryCache.del(matchingKeys);

            // Delete from database (using LIKE)
            await prisma.cacheEntry.deleteMany({
                where: {
                    key: { contains: pattern },
                },
            });

            logger.debug('Cache pattern deleted', { pattern, count: matchingKeys.length });
            return true;
        } catch (error) {
            logger.error('Cache pattern delete error', { pattern, error: error.message });
            return false;
        }
    }

    /**
     * Clear all cache
     */
    async clear() {
        try {
            this.memoryCache.flushAll();
            await prisma.cacheEntry.deleteMany({});
            logger.info('Cache cleared');
            return true;
        } catch (error) {
            logger.error('Cache clear error', { error: error.message });
            return false;
        }
    }

    /**
     * Get cache statistics
     */
    getStats() {
        const memoryStats = this.memoryCache.getStats();
        return {
            ...this.stats,
            memoryKeys: memoryStats.keys,
            memoryHits: memoryStats.hits,
            memoryMisses: memoryStats.misses,
            hitRate: this.stats.hits / (this.stats.hits + this.stats.misses) || 0,
        };
    }

    /**
     * Clean up expired entries from database
     */
    async cleanupExpired() {
        try {
            const result = await prisma.cacheEntry.deleteMany({
                where: {
                    expiresAt: { lt: new Date() },
                },
            });

            logger.info('Cleaned up expired cache entries', { deleted: result.count });
            return result.count;
        } catch (error) {
            logger.error('Cache cleanup error', { error: error.message });
            return 0;
        }
    }

    // ===== Domain-specific cache methods =====

    /**
     * Cache invoice data
     */
    async cacheInvoice(invoiceId, invoice, ttl = 3600) {
        return await this.set(`invoice:${invoiceId}`, invoice, ttl);
    }

    /**
     * Get cached invoice
     */
    async getCachedInvoice(invoiceId) {
        return await this.get(`invoice:${invoiceId}`);
    }

    /**
     * Invalidate invoice cache
     */
    async invalidateInvoice(invoiceId) {
        return await this.delete(`invoice:${invoiceId}`);
    }

    /**
     * Cache company settings (long TTL)
     */
    async cacheCompanySettings(companyId, settings, ttl = 86400) {
        return await this.set(`company:${companyId}:settings`, settings, ttl);
    }

    /**
     * Get cached company settings
     */
    async getCachedCompanySettings(companyId) {
        return await this.get(`company:${companyId}:settings`);
    }

    /**
     * Invalidate company cache
     */
    async invalidateCompany(companyId) {
        return await this.deletePattern(`company:${companyId}`);
    }
}

// Singleton instance
const cacheService = new CacheService();

// Schedule cleanup every hour
setInterval(() => {
    cacheService.cleanupExpired();
}, 60 * 60 * 1000);

export default cacheService;
