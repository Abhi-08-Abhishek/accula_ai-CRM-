/**
 * Custom Error Classes for Admin Service
 */

export class SubscriptionError extends Error {
    constructor(message, statusCode = 500, details = null) {
        super(message);
        this.name = 'SubscriptionError';
        this.statusCode = statusCode;
        this.details = details;
    }
}

export class SubscriptionNotFoundError extends SubscriptionError {
    constructor(message = 'Subscription not found') {
        super(message, 404);
        this.name = 'SubscriptionNotFoundError';
    }
}

export class SubscriptionExpiredError extends SubscriptionError {
    constructor(message = 'Subscription has expired') {
        super(message, 403);
        this.name = 'SubscriptionExpiredError';
    }
}

export class FeatureRestrictedError extends SubscriptionError {
    constructor(message = 'Feature not available in current plan') {
        super(message, 403);
        this.name = 'FeatureRestrictedError';
    }
}

export class PaymentError extends SubscriptionError {
    constructor(message = 'Payment processing failed', details = null) {
        super(message, 402, details);
        this.name = 'PaymentError';
    }
}

export class PlanNotFoundError extends SubscriptionError {
    constructor(message = 'Subscription plan not found') {
        super(message, 404);
        this.name = 'PlanNotFoundError';
    }
}

export class TrialAlreadyUsedError extends SubscriptionError {
    constructor(message = 'Free trial already used') {
        super(message, 400);
        this.name = 'TrialAlreadyUsedError';
    }
}

export class ValidationError extends SubscriptionError {
    constructor(message = 'Validation failed', details = null) {
        super(message, 400, details);
        this.name = 'ValidationError';
    }
}

/**
 * Error Handler Middleware
 */
export const errorHandler = (err, req, res, next) => {
    console.error('Error:', err);

    // Handle Prisma errors
    if (err.code === 'P2002') {
        return res.status(409).json({
            success: false,
            error: 'Resource already exists',
            details: err.meta,
        });
    }

    if (err.code === 'P2025') {
        return res.status(404).json({
            success: false,
            error: 'Resource not found',
        });
    }

    // Handle custom errors
    if (err instanceof SubscriptionError) {
        return res.status(err.statusCode).json({
            success: false,
            error: err.message,
            details: err.details,
        });
    }

    // Handle validation errors
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            error: 'Validation failed',
            details: err.errors,
        });
    }

    // Default error
    res.status(500).json({
        success: false,
        error: process.env.NODE_ENV === 'production'
            ? 'Internal server error'
            : err.message,
    });
};

export default errorHandler;
