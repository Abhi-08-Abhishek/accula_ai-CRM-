/**
 * Calculate trial end date
 */
export const calculateTrialEnd = (trialDays = 30) => {
    const now = new Date();
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + trialDays);
    return trialEnd;
};

/**
 * Calculate subscription period end
 */
export const calculatePeriodEnd = (billingCycle, startDate = new Date()) => {
    const periodEnd = new Date(startDate);

    if (billingCycle === 'Monthly') {
        periodEnd.setMonth(periodEnd.getMonth() + 1);
    } else if (billingCycle === 'Yearly') {
        periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    }

    return periodEnd;
};

/**
 * Calculate grace period end
 */
export const calculateGracePeriodEnd = (graceDays = 7) => {
    const now = new Date();
    const graceEnd = new Date(now);
    graceEnd.setDate(graceEnd.getDate() + graceDays);
    return graceEnd;
};

/**
 * Calculate next retry date for failed payments
 */
export const calculateNextRetry = (attemptCount, retryIntervalHours = 48) => {
    const now = new Date();
    const nextRetry = new Date(now);
    nextRetry.setHours(nextRetry.getHours() + (retryIntervalHours * attemptCount));
    return nextRetry;
};

/**
 * Check if subscription is active
 */
export const isSubscriptionActive = (subscription) => {
    if (!subscription) return false;

    const now = new Date();
    const status = subscription.status;

    // Trialing is considered active if trial hasn't ended
    if (status === 'Trialing') {
        return subscription.trialEnd && new Date(subscription.trialEnd) > now;
    }

    // Active status
    if (status === 'Active') {
        return subscription.currentPeriodEnd && new Date(subscription.currentPeriodEnd) > now;
    }

    // PastDue is active if within grace period
    if (status === 'PastDue') {
        return subscription.gracePeriodEndsAt && new Date(subscription.gracePeriodEndsAt) > now;
    }

    return false;
};

/**
 * Check if trial is ending soon
 */
export const isTrialEndingSoon = (subscription, days = 7) => {
    if (!subscription || subscription.status !== 'Trialing') return false;

    const now = new Date();
    const trialEnd = new Date(subscription.trialEnd);
    const daysRemaining = Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24));

    return daysRemaining <= days && daysRemaining > 0;
};

/**
 * Check if subscription is expiring soon
 */
export const isSubscriptionExpiringSoon = (subscription, days = 7) => {
    if (!subscription || subscription.status !== 'Active') return false;

    const now = new Date();
    const periodEnd = new Date(subscription.currentPeriodEnd);
    const daysRemaining = Math.ceil((periodEnd - now) / (1000 * 60 * 60 * 24));

    return daysRemaining <= days && daysRemaining > 0;
};

/**
 * Generate unique invoice number
 */
export const generateInvoiceNumber = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `SUB-${timestamp}-${random}`;
};

/**
 * Format currency
 */
export const formatCurrency = (amount, currency = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency,
    }).format(amount);
};

/**
 * Format date
 */
export const formatDate = (date, locale = 'en-IN') => {
    return new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    }).format(new Date(date));
};

/**
 * Calculate days remaining
 */
export const daysRemaining = (endDate) => {
    const now = new Date();
    const end = new Date(endDate);
    const diff = end - now;
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

/**
 * Sanitize user input
 */
export const sanitizeInput = (input) => {
    if (typeof input !== 'string') return input;
    return input.trim().replace(/[<>]/g, '');
};

/**
 * Async handler wrapper
 */
export const asyncHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};

export default {
    calculateTrialEnd,
    calculatePeriodEnd,
    calculateGracePeriodEnd,
    calculateNextRetry,
    isSubscriptionActive,
    isTrialEndingSoon,
    isSubscriptionExpiringSoon,
    generateInvoiceNumber,
    formatCurrency,
    formatDate,
    daysRemaining,
    sanitizeInput,
    asyncHandler,
};
