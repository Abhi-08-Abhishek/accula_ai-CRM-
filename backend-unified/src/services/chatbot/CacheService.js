// src/services/CacheService.js
import NodeCache from 'node-cache';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('cache-service');

/**
 * CacheService - In-memory caching for chatbot responses
 * Uses node-cache for fast, lightweight caching
 */

export class CacheService {
    constructor() {
        // Initialize cache with default TTL of 5 minutes
        this.cache = new NodeCache({
            stdTTL: 300, // 5 minutes default
            checkperiod: 60, // Check for expired keys every 60 seconds
            useClones: false // Don't clone objects for better performance
        });

        // Semantic Query Cache (for NLQ deduplication)
        this.semanticCache = new Map(); // Map<normalizedQuery, { response, timestamp, originalQuery }>
        this.SEMANTIC_TTL = 600 * 1000; // 10 minutes in ms
        this.SIMILARITY_THRESHOLD = 0.75; // 75% similarity required for cache hit

        // Different TTLs for different data types
        this.ttls = {
            predefinedQuestions: 3600, // 1 hour (static data)
            financialSummary: 300, // 5 minutes
            invoiceStats: 600, // 10 minutes
            transactionStats: 300, // 5 minutes
            userProfile: 900, // 15 minutes
            companyData: 900, // 15 minutes
            teamData: 600, // 10 minutes
            reminderData: 300, // 5 minutes
            gstReports: 1800, // 30 minutes
            productData: 600, // 10 minutes
            chatbotResponse: 300 // 5 minutes for general responses
        };

        this.stats = {
            hits: 0,
            misses: 0,
            sets: 0,
            semanticHits: 0,
            semanticMisses: 0
        };

        // Clean up expired semantic entries periodically
        setInterval(() => this._cleanSemanticCache(), 60000);
    }

    /**
     * Normalize query for semantic comparison
     * - Lowercase, remove punctuation, collapse whitespace, sort words
     */
    normalizeQuery(query) {
        return query
            .toLowerCase()
            .replace(/[^\w\s]/g, '') // Remove punctuation
            .replace(/\s+/g, ' ')    // Collapse whitespace
            .trim()
            .split(' ')
            .filter(w => w.length > 2) // Remove short words
            .sort()
            .join(' ');
    }

    /**
     * Calculate similarity between two strings using LCS ratio
     */
    similarity(a, b) {
        if (!a || !b) return 0;
        const longer = a.length > b.length ? a : b;
        const shorter = a.length > b.length ? b : a;
        if (longer.length === 0) return 1.0;

        // LCS length
        const lcsLen = this._lcsLength(longer, shorter);
        return lcsLen / longer.length;
    }

    _lcsLength(a, b) {
        const m = a.length, n = b.length;
        const dp = Array(2).fill(null).map(() => Array(n + 1).fill(0));

        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                if (a[i - 1] === b[j - 1]) {
                    dp[i % 2][j] = dp[(i - 1) % 2][j - 1] + 1;
                } else {
                    dp[i % 2][j] = Math.max(dp[(i - 1) % 2][j], dp[i % 2][j - 1]);
                }
            }
        }
        return dp[m % 2][n];
    }

    /**
     * Get semantically similar cached response for NLQ
     */
    getSemanticResponse(query, companyId) {
        const normalizedQuery = this.normalizeQuery(query);
        const cacheKey = `${companyId}:${normalizedQuery}`;

        // Exact match first
        if (this.semanticCache.has(cacheKey)) {
            const entry = this.semanticCache.get(cacheKey);
            if (Date.now() - entry.timestamp < this.SEMANTIC_TTL) {
                this.stats.semanticHits++;
                logger.info(`🎯 Semantic Cache HIT (exact): "${query.substring(0, 50)}..."`);
                return { hit: true, response: entry.response, type: 'exact' };
            }
        }

        // Fuzzy match
        for (const [key, entry] of this.semanticCache.entries()) {
            if (!key.startsWith(companyId + ':')) continue;
            if (Date.now() - entry.timestamp >= this.SEMANTIC_TTL) continue;

            const storedNormalized = key.split(':').slice(1).join(':');
            const sim = this.similarity(normalizedQuery, storedNormalized);

            if (sim >= this.SIMILARITY_THRESHOLD) {
                this.stats.semanticHits++;
                logger.info(`🎯 Semantic Cache HIT (${(sim * 100).toFixed(0)}% similar): "${query.substring(0, 40)}..." ≈ "${entry.originalQuery.substring(0, 40)}..."`);
                return { hit: true, response: entry.response, type: 'fuzzy', similarity: sim };
            }
        }

        this.stats.semanticMisses++;
        return { hit: false };
    }

    /**
     * Store NLQ response in semantic cache
     */
    setSemanticResponse(query, companyId, response) {
        const normalizedQuery = this.normalizeQuery(query);
        const cacheKey = `${companyId}:${normalizedQuery}`;

        this.semanticCache.set(cacheKey, {
            response,
            timestamp: Date.now(),
            originalQuery: query
        });

        logger.info(`💾 Semantic Cache SET: "${query.substring(0, 50)}..."`);
    }

    /**
     * Clean expired semantic cache entries
     */
    _cleanSemanticCache() {
        const now = Date.now();
        let cleaned = 0;
        for (const [key, entry] of this.semanticCache.entries()) {
            if (now - entry.timestamp >= this.SEMANTIC_TTL) {
                this.semanticCache.delete(key);
                cleaned++;
            }
        }
        if (cleaned > 0) {
            logger.debug(`🧹 Cleaned ${cleaned} expired semantic cache entries`);
        }
    }

    /**
     * Generate cache key from parameters
     */
    generateKey(prefix, params) {
        const sortedParams = Object.keys(params)
            .sort()
            .map(key => `${key}:${params[key]}`)
            .join('|');
        return `${prefix}:${sortedParams}`;
    }

    /**
     * Get value from cache
     */
    get(key) {
        const value = this.cache.get(key);
        if (value !== undefined) {
            this.stats.hits++;
            // logger.debug(`[Cache HIT] ${key}`);
            return value;
        }
        this.stats.misses++;
        // logger.debug(`[Cache MISS] ${key}`);
        return null;
    }

    /**
     * Set value in cache with optional TTL
     */
    set(key, value, ttl = null) {
        const actualTTL = ttl || this.ttls.chatbotResponse;
        const success = this.cache.set(key, value, actualTTL);
        if (success) {
            this.stats.sets++;
            // logger.debug(`[Cache SET] ${key} (TTL: ${actualTTL}s)`);
        }
        return success;
    }

    /**
     * Delete specific key
     */
    delete(key) {
        return this.cache.del(key);
    }

    /**
     * Delete keys by pattern
     */
    deletePattern(pattern) {
        const keys = this.cache.keys();
        const matchingKeys = keys.filter(key => key.includes(pattern));
        return this.cache.del(matchingKeys);
    }

    /**
     * Clear all cache
     */
    clear() {
        this.cache.flushAll();
        logger.info('Cleared all cache');
    }

    /**
     * Get cache statistics
     */
    getStats() {
        const total = this.stats.hits + this.stats.misses;
        const hitRate = total > 0 ? ((this.stats.hits / total) * 100).toFixed(2) : 0;

        return {
            hits: this.stats.hits,
            misses: this.stats.misses,
            sets: this.stats.sets,
            hitRate: `${hitRate}%`,
            keys: this.cache.keys().length,
            size: this.cache.getStats()
        };
    }

    /**
     * Cache wrapper for async functions
     */
    async wrap(key, ttl, fetchFunction) {
        // Try to get from cache first
        const cached = this.get(key);
        if (cached !== null) {
            return cached;
        }

        // If not in cache, fetch and store
        try {
            const result = await fetchFunction();
            this.set(key, result, ttl);
            return result;
        } catch (error) {
            logger.error(`Error fetching data for key ${key}: ${error.message}`);
            throw error;
        }
    }

    /**
     * Invalidate cache for a company (when data changes)
     */
    invalidateCompany(companyId) {
        this.deletePattern(`company:${companyId}`);
        this.deletePattern(`financial:${companyId}`);
        this.deletePattern(`invoice:${companyId}`);
        this.deletePattern(`transaction:${companyId}`);
        this.deletePattern(`gst:${companyId}`);
        this.deletePattern(`product:${companyId}`);
        logger.info(`Invalidated all cache for company ${companyId}`);
    }

    /**
     * Invalidate cache for a user
     */
    invalidateUser(userId) {
        this.deletePattern(`user:${userId}`);
        this.deletePattern(`response:${userId}`);
        logger.info(`Invalidated all cache for user ${userId}`);
    }
}

// Export singleton instance
export default new CacheService();
