/**
 * Database-backed Rate Limiting Middleware
 * Alternative to Redis-based rate limiting
 */

import prisma from '../utils/prisma.js';
import logger from '../common/middleware/logger.js';


class RateLimiter {
    /**
     * Check if request is within rate limit
     */
    async checkLimit(identifier, action, maxRequests, windowMs) {
        const now = new Date();
        const windowStart = new Date(now.getTime() - windowMs);

        try {
            // Clean up expired entries first
            await prisma.rateLimit.deleteMany({
                where: {
                    expiresAt: { lt: now },
                },
            });

            // Get or create rate limit entry
            const entry = await prisma.rateLimit.findFirst({
                where: {
                    identifier,
                    action,
                    windowStart: { gte: windowStart },
                },
            });

            if (entry) {
                // Check if limit exceeded
                if (entry.count >= maxRequests) {
                    logger.warn('Rate limit exceeded', {
                        identifier,
                        action,
                        count: entry.count,
                        maxRequests,
                    });

                    return {
                        allowed: false,
                        remaining: 0,
                        resetAt: entry.expiresAt,
                    };
                }

                // Increment counter
                const updated = await prisma.rateLimit.update({
                    where: { id: entry.id },
                    data: { count: { increment: 1 } },
                });

                return {
                    allowed: true,
                    remaining: maxRequests - updated.count,
                    resetAt: updated.expiresAt,
                };
            } else {
                // Create new entry
                const newEntry = await prisma.rateLimit.create({
                    data: {
                        identifier,
                        action,
                        count: 1,
                        windowStart: now,
                        expiresAt: new Date(now.getTime() + windowMs),
                    },
                });

                return {
                    allowed: true,
                    remaining: maxRequests - 1,
                    resetAt: newEntry.expiresAt,
                };
            }
        } catch (error) {
            logger.error('Rate limit check error', {
                error: error.message,
                identifier,
                action,
            });

            // Fail open - allow request on error
            return {
                allowed: true,
                remaining: maxRequests,
                resetAt: new Date(now.getTime() + windowMs),
            };
        }
    }

    /**
     * Create rate limit middleware
     */
    createMiddleware(options = {}) {
        const {
            maxRequests = 100,
            windowMs = 60 * 1000, // 1 minute
            keyGenerator = (req) => req.auth?.companyId || req.ip,
            action = 'api:request',
            message = 'Too many requests, please try again later.',
        } = options;

        return async (req, res, next) => {
            const identifier = keyGenerator(req);

            if (!identifier) {
                return next();
            }

            const result = await this.checkLimit(
                identifier,
                action,
                maxRequests,
                windowMs
            );

            // Set rate limit headers
            res.setHeader('X-RateLimit-Limit', maxRequests);
            res.setHeader('X-RateLimit-Remaining', result.remaining);
            res.setHeader('X-RateLimit-Reset', result.resetAt.toISOString());

            if (!result.allowed) {
                return res.status(429).json({
                    success: false,
                    message,
                    retryAfter: result.resetAt,
                });
            }

            next();
        };
    }
}

// Singleton instance
const rateLimiter = new RateLimiter();

// ===== Pre-configured rate limiters =====

/**
 * Global API rate limiter
 */
export const globalLimiter = rateLimiter.createMiddleware({
    maxRequests: 1000,
    windowMs: 15 * 60 * 1000, // 15 minutes
    action: 'api:global',
    keyGenerator: (req) => req.auth?.companyId || req.ip,
});

/**
 * Invoice creation rate limiter
 */
export const invoiceCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'invoice:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Invoice creation rate limit exceeded. Please wait before creating more invoices.',
});

/**
 * PDF download rate limiter
 */
export const pdfDownloadLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'pdf:download',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'PDF download rate limit exceeded.',
});

/**
 * Email sending rate limiter
 */
export const emailSendingLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'email:send',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Email sending rate limit exceeded.',
});

/**
 * Login rate limiter (by IP)
 */
export const loginLimiter = rateLimiter.createMiddleware({
    maxRequests: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
    action: 'auth:login',
    keyGenerator: (req) => req.ip,
    message: 'Too many login attempts. Please try again later.',
});

// ===== Estimate Rate Limiters =====

/**
 * Estimate creation rate limiter
 */
export const estimateCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'estimate:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Estimate creation rate limit exceeded. Please wait before creating more estimates.',
});

/**
 * Estimate conversion rate limiter (convert to invoice)
 */
export const estimateConversionLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'estimate:convert',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Estimate conversion rate limit exceeded.',
});

export default rateLimiter;

// ===== Sales Order Rate Limiters =====

/**
 * Sales order creation rate limiter
 */
export const salesOrderCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'sales-order:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Sales order creation rate limit exceeded. Please wait before creating more sales orders.',
});

/**
 * Sales order conversion rate limiter (convert to invoice)
 */
export const salesOrderConversionLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'sales-order:convert',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Sales order conversion rate limit exceeded.',
});

/**
 * Sales order confirmation rate limiter
 */
export const salesOrderConfirmationLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'sales-order:confirm',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Sales order confirmation rate limit exceeded.',
});

// ===== Purchase Order Rate Limiters =====

/**
 * Purchase order creation rate limiter
 */
export const purchaseOrderCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'purchase-order:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Purchase order creation rate limit exceeded. Please wait before creating more purchase orders.',
});

/**
 * Purchase order send to vendor rate limiter
 */
export const purchaseOrderSendLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'purchase-order:send',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Purchase order send rate limit exceeded.',
});

/**
 * Purchase order conversion rate limiter (convert to bill)
 */
export const purchaseOrderConversionLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'purchase-order:convert',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Purchase order conversion rate limit exceeded.',
});

// ===== Bill Rate Limiters =====

/**
 * Bill creation rate limiter (stricter for financial compliance)
 */
export const billCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 5,
    windowMs: 60 * 1000, // 1 minute
    action: 'bill:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Bill creation rate limit exceeded. Please wait before creating more bills.',
});

/**
 * Bill payment recording rate limiter
 */
export const billPaymentLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'bill:payment',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Bill payment rate limit exceeded.',
});

/**
 * Bill approval rate limiter
 */
export const billApprovalLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'bill:approve',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Bill approval rate limit exceeded.',
});

// ===== Payment Rate Limiters =====

/**
 * Manual payment recording rate limiter (stricter for financial security)
 */
export const paymentRecordLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'payment:record',
    keyGenerator: (req) => req.auth?.companyId || req.context?.companyId,
    message: 'Payment recording rate limit exceeded. Please wait before recording more payments.',
});

/**
 * Payment approval rate limiter
 */
export const paymentApprovalLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'payment:approve',
    keyGenerator: (req) => req.auth?.companyId || req.context?.companyId,
    message: 'Payment approval rate limit exceeded.',
});

/**
 * Payment link creation rate limiter
 */
export const paymentLinkLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'payment:link',
    keyGenerator: (req) => req.auth?.companyId || req.context?.companyId,
    message: 'Payment link creation rate limit exceeded.',
});

/**
 * Payment verification rate limiter (public endpoint - stricter)
 */
export const paymentVerifyLimiter = rateLimiter.createMiddleware({
    maxRequests: 5,
    windowMs: 60 * 1000, // 1 minute
    action: 'payment:verify',
    keyGenerator: (req) => req.ip, // Use IP for public endpoints
    message: 'Payment verification rate limit exceeded. Please try again later.',
});

// ===== Vendor Rate Limiters =====

/**
 * Vendor creation rate limiter
 */
export const vendorCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'vendor:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Vendor creation rate limit exceeded.',
});

/**
 * Vendor update rate limiter
 */
export const vendorUpdateLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'vendor:update',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Vendor update rate limit exceeded.',
});

// ===== Customer Rate Limiters =====

/**
 * Customer creation rate limiter
 */
export const customerCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'customer:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Customer creation rate limit exceeded.',
});

/**
 * Customer update rate limiter
 */
export const customerUpdateLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'customer:update',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Customer update rate limit exceeded.',
});

// ===== Item/Product Rate Limiters =====

/**
 * Item creation rate limiter
 */
export const itemCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000, // 1 minute
    action: 'item:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Item creation rate limit exceeded.',
});

/**
 * Item update rate limiter
 */
export const itemUpdateLimiter = rateLimiter.createMiddleware({
    maxRequests: 50,
    windowMs: 60 * 1000, // 1 minute
    action: 'item:update',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Item update rate limit exceeded.',
});

/**
 * Stock adjustment rate limiter (stricter for inventory accuracy)
 */
export const stockAdjustmentLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'item:adjust-stock',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Stock adjustment rate limit exceeded. Please wait before making more adjustments.',
});

// ===== Credit Note Rate Limiters =====

/**
 * Credit note creation rate limiter (stricter for financial documents)
 */
export const creditNoteCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'creditNote:create',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Credit note creation rate limit exceeded.',
});

/**
 * Credit note update rate limiter
 */
export const creditNoteUpdateLimiter = rateLimiter.createMiddleware({
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
    action: 'creditNote:update',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Credit note update rate limit exceeded.',
});

/**
 * Credit note application rate limiter (very strict for financial accuracy)
 */
export const creditNoteApplyLimiter = rateLimiter.createMiddleware({
    maxRequests: 5,
    windowMs: 60 * 1000, // 1 minute
    action: 'creditNote:apply',
    keyGenerator: (req) => req.auth?.companyId,
    message: 'Credit note application rate limit exceeded. Please wait before applying more credits.',
});

// ===== Vendor Credit Rate Limiters =====

/**
 * Vendor credit creation rate limiter (stricter for financial documents)
 */
export const vendorCreditCreationLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'vendorCredit:create',
    keyGenerator: (req) => req.auth?.companyId || req.context?.companyId,
    message: 'Vendor credit creation rate limit exceeded.',
});

/**
 * Vendor credit application rate limiter (very strict for financial accuracy)
 */
export const vendorCreditApplyLimiter = rateLimiter.createMiddleware({
    maxRequests: 5,
    windowMs: 60 * 1000, // 1 minute
    action: 'vendorCredit:apply',
    keyGenerator: (req) => req.auth?.companyId || req.context?.companyId,
    message: 'Vendor credit application rate limit exceeded. Please wait before applying more credits.',
});

/**
 * Vendor credit void rate limiter
 */
export const vendorCreditVoidLimiter = rateLimiter.createMiddleware({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    action: 'vendorCredit:void',
    keyGenerator: (req) => req.auth?.companyId || req.context?.companyId,
    message: 'Vendor credit void rate limit exceeded.',
});








