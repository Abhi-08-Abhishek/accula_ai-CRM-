// src/services/SecurityService.js
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("security-service");

export class SecurityService {
  constructor() {
    // Rate limiting configuration
    this.rateLimits = {
      global: {
        maxRequests: 1000, // per hour
        windowMs: 60 * 60 * 1000
      },
      perUser: {
        maxRequests: 100, // per hour per user
        windowMs: 60 * 60 * 1000
      },
      perCompany: {
        maxRequests: 500, // per hour per company
        windowMs: 60 * 60 * 1000
      }
    };

    // In-memory store for rate limiting
    this.requestCounts = new Map();
  }

  // Rate limiting middleware
  rateLimitMiddleware(req, res, next) {
    const userId = req.context?.userId;
    const companyId = req.context?.companyId;
    const ip = req.ip || req.connection.remoteAddress;

    const now = Date.now();
    const windowKey = Math.floor(now / this.rateLimits.perUser.windowMs);

    // Check global limit
    const globalKey = `global_${windowKey}`;
    if (!this.checkLimit(globalKey, this.rateLimits.global.maxRequests)) {
      return res.status(429).json({
        success: false,
        message: "Too many requests globally. Please try again later."
      });
    }

    // Check user limit
    if (userId) {
      const userKey = `user_${userId}_${windowKey}`;
      if (!this.checkLimit(userKey, this.rateLimits.perUser.maxRequests)) {
        return res.status(429).json({
          success: false,
          message: "Too many requests. Please try again later."
        });
      }
    }

    // Check company limit
    if (companyId) {
      const companyKey = `company_${companyId}_${windowKey}`;
      if (!this.checkLimit(companyKey, this.rateLimits.perCompany.maxRequests)) {
        return res.status(429).json({
          success: false,
          message: "Too many requests for this company. Please try again later."
        });
      }
    }

    // Increment counters
    this.incrementCount(globalKey);
    if (userId) this.incrementCount(`user_${userId}_${windowKey}`);
    if (companyId) this.incrementCount(`company_${companyId}_${windowKey}`);

    next();
  }

  checkLimit(key, maxRequests) {
    const count = this.requestCounts.get(key) || 0;
    return count < maxRequests;
  }

  incrementCount(key) {
    const count = this.requestCounts.get(key) || 0;
    this.requestCounts.set(key, count + 1);

    // Clean up old entries periodically
    if (Math.random() < 0.01) { // 1% chance to trigger cleanup
      this.cleanupOldEntries();
    }
  }

  cleanupOldEntries() {
    const now = Date.now();
    const windowKey = Math.floor(now / this.rateLimits.perUser.windowMs);
    const cutoffKey = windowKey - 2; // Keep 2 windows worth of data

    for (const key of this.requestCounts.keys()) {
      // Extract window from key (format: prefix_windowKey)
      const parts = key.split('_');
      const keyWindow = parseInt(parts[parts.length - 1]);

      if (keyWindow < cutoffKey) {
        this.requestCounts.delete(key);
      }
    }
  }

  // Input validation and sanitization
  sanitizeInput(input) {
    if (typeof input !== 'string') return input;

    // Remove potentially dangerous characters
    return input
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .trim();
  }

  validateQuestion(question) {
    if (!question || typeof question !== 'string') {
      throw new Error('Question must be a non-empty string');
    }

    // Check length
    if (question.length > 1000) {
      throw new Error('Question is too long (maximum 1000 characters)');
    }

    // Check for potentially malicious patterns
    const maliciousPatterns = [
      /<script/i,
      /javascript:/i,
      /on\w+\s*=/i,
      /eval\s*\(/i,
      /document\./i,
      /window\./i
    ];

    for (const pattern of maliciousPatterns) {
      if (pattern.test(question)) {
        throw new Error('Question contains potentially malicious content');
      }
    }

    return this.sanitizeInput(question);
  }

  // Authentication validation
  validateAuthContext(context) {
    if (!context) {
      throw new Error('Authentication context is required');
    }

    if (!context.userId) {
      throw new Error('User ID is required');
    }

    if (!context.companyId) {
      throw new Error('Company ID is required');
    }

    return true;
  }

  // API key validation (if using external services)
  validateAPIKey(apiKey) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new Error('API key is required');
    }

    // In a real implementation, you would check against a database or config
    // For now, we'll just check if it's a reasonable format
    if (apiKey.length < 10) {
      throw new Error('Invalid API key format');
    }

    return true;
  }

  // Log security events
  logSecurityEvent(eventType, details) {
    logger.info(`[SECURITY] ${eventType}: ${JSON.stringify({
      timestamp: new Date().toISOString(),
      ...details
    })}`);
  }

  // Block suspicious IPs
  blockIP(ip, durationMs = 24 * 60 * 60 * 1000) { // 24 hours default
    const blockKey = `blocked_ip_${ip}`;
    const unblockTime = Date.now() + durationMs;
    this.requestCounts.set(blockKey, unblockTime);
  }

  isIPBlocked(ip) {
    const blockKey = `blocked_ip_${ip}`;
    const unblockTime = this.requestCounts.get(blockKey);

    if (!unblockTime) return false;

    if (Date.now() > unblockTime) {
      // Unblock expired
      this.requestCounts.delete(blockKey);
      return false;
    }

    return true;
  }

  // Middleware to check if IP is blocked
  ipBlockMiddleware(req, res, next) {
    const ip = req.ip || req.connection.remoteAddress;

    if (this.isIPBlocked(ip)) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    next();
  }
}
