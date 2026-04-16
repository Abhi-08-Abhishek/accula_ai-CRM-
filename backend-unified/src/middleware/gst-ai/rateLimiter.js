// gst-ai-service/src/middleware/rateLimiter.js
import rateLimit from 'express-rate-limit';

// Safe key generator that handles undefined IP
const safeKeyGenerator = (req) => {
    return req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress || 'unknown';
};

// General API rate limiter
export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per window
    keyGenerator: safeKeyGenerator,
    message: {
        success: false,
        error: {
            message: 'Too many requests from this IP, please try again later',
            statusCode: 429
        }
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        res.status(429).json({
            success: false,
            error: {
                message: 'Too many requests, please try again later',
                statusCode: 429,
                retryAfter: Math.ceil((req.rateLimit?.resetTime || Date.now()) / 1000)
            }
        });
    }
});

// Strict rate limiter for report generation (expensive operations)
export const reportGenerationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 50, // 50 report generations per hour (increased for development)
    keyGenerator: safeKeyGenerator,
    message: {
        success: false,
        error: {
            message: 'Report generation limit reached. Please try again later',
            statusCode: 429
        }
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
});

// Digest generation limiter
export const digestLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 20, // 20 digest generations per hour
    keyGenerator: safeKeyGenerator,
    message: {
        success: false,
        error: {
            message: 'Digest generation limit reached. Please try again later',
            statusCode: 429
        }
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// Download limiter
export const downloadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50, // 50 downloads per window
    keyGenerator: safeKeyGenerator,
    message: {
        success: false,
        error: {
            message: 'Download limit reached. Please try again later',
            statusCode: 429
        }
    },
    standardHeaders: true,
    legacyHeaders: false
});

export default {
    apiLimiter,
    reportGenerationLimiter,
    digestLimiter,
    downloadLimiter
};
