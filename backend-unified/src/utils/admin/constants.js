// Subscription Plan Types
export const PLAN_TYPES = {
    FREE_TRIAL: 'FreeTrial',
    MONTHLY: 'Monthly',
    ANNUAL: 'Annual',
    ENTERPRISE: 'Enterprise',
    LEGACY: 'Legacy',
};

// Subscription Status
export const SUBSCRIPTION_STATUS = {
    TRIALING: 'Trialing',
    ACTIVE: 'Active',
    PAST_DUE: 'PastDue',
    CANCELLED: 'Cancelled',
    EXPIRED: 'Expired',
    SUSPENDED: 'Suspended',
};

// Subscription Actions
export const SUBSCRIPTION_ACTIONS = {
    CREATED: 'Created',
    TRIAL_STARTED: 'TrialStarted',
    ACTIVATED: 'Activated',
    UPGRADED: 'Upgraded',
    DOWNGRADED: 'Downgraded',
    RENEWED: 'Renewed',
    CANCELLED: 'Cancelled',
    EXPIRED: 'Expired',
    SUSPENDED: 'Suspended',
    REACTIVATED: 'Reactivated',
    PAYMENT_FAILED: 'PaymentFailed',
    PAYMENT_RETRIED: 'PaymentRetried',
};

// Billing Cycles
export const BILLING_CYCLES = {
    MONTHLY: 'Monthly',
    YEARLY: 'Yearly',
    ONE_TIME: 'OneTime',
};

// Invoice Status
export const INVOICE_STATUS = {
    PENDING: 'Pending',
    PAID: 'Paid',
    FAILED: 'Failed',
    CANCELLED: 'Cancelled',
    REFUNDED: 'Refunded',
};

// Default Plans Configuration
export const DEFAULT_PLANS = {
    ANNUAL: {
        name: 'Annual Plan',
        displayName: 'Professional Annual',
        description: 'Full access to all features for 1 year',
        planType: PLAN_TYPES.ANNUAL,
        price: 2000,
        currency: 'INR',
        billingCycle: BILLING_CYCLES.YEARLY,
        trialDays: 30,
        features: {
            invoices: 'unlimited',
            customers: 'unlimited',
            users: 10,
            companies: 1,
            storage: '10GB',
            reports: true,
            aiChatbot: true,
            emailSupport: true,
        },
        maxCompanies: 1,
        maxUsers: 10,
        maxInvoices: null,
        isActive: true,
        isPublic: true,
        sortOrder: 1,
    },
    MONTHLY: {
        name: 'Monthly Plan',
        displayName: 'Professional Monthly',
        description: 'Full access to all features for 1 month',
        planType: PLAN_TYPES.MONTHLY,
        price: 200,
        currency: 'INR',
        billingCycle: BILLING_CYCLES.MONTHLY,
        trialDays: 30,
        features: {
            invoices: 'unlimited',
            customers: 'unlimited',
            users: 5,
            companies: 1,
            storage: '5GB',
            reports: true,
            aiChatbot: true,
            emailSupport: true,
        },
        maxCompanies: 1,
        maxUsers: 5,
        maxInvoices: null,
        isActive: true,
        isPublic: true,
        sortOrder: 2,
    },
};

// Feature Access Control
export const FEATURES = {
    CREATE_INVOICE: 'create_invoice',
    CREATE_CUSTOMER: 'create_customer',
    CREATE_TRANSACTION: 'create_transaction',
    GENERATE_REPORT: 'generate_report',
    USE_AI_CHATBOT: 'use_ai_chatbot',
    ADD_USER: 'add_user',
    ADD_COMPANY: 'add_company',
    EXPORT_DATA: 'export_data',
};

// Restricted Features (when subscription expired)
export const RESTRICTED_FEATURES = [
    FEATURES.CREATE_INVOICE,
    FEATURES.CREATE_CUSTOMER,
    FEATURES.CREATE_TRANSACTION,
    FEATURES.GENERATE_REPORT,
    FEATURES.USE_AI_CHATBOT,
    FEATURES.ADD_USER,
    FEATURES.ADD_COMPANY,
];

// Email Templates
export const EMAIL_TYPES = {
    TRIAL_STARTED: 'trial_started',
    TRIAL_ENDING_7_DAYS: 'trial_ending_7_days',
    TRIAL_ENDING_3_DAYS: 'trial_ending_3_days',
    TRIAL_ENDING_1_DAY: 'trial_ending_1_day',
    TRIAL_EXPIRED: 'trial_expired',
    SUBSCRIPTION_ACTIVATED: 'subscription_activated',
    RENEWAL_REMINDER_7_DAYS: 'renewal_reminder_7_days',
    RENEWAL_SUCCESSFUL: 'renewal_successful',
    PAYMENT_FAILED: 'payment_failed',
    GRACE_PERIOD_WARNING: 'grace_period_warning',
    SUBSCRIPTION_CANCELLED: 'subscription_cancelled',
};

// Error Messages
export const ERROR_MESSAGES = {
    SUBSCRIPTION_NOT_FOUND: 'Subscription not found',
    PLAN_NOT_FOUND: 'Subscription plan not found',
    SUBSCRIPTION_EXPIRED: 'Your subscription has expired. Please upgrade to continue.',
    FEATURE_RESTRICTED: 'This feature is not available in your current plan',
    PAYMENT_FAILED: 'Payment processing failed. Please try again.',
    INVALID_PLAN: 'Invalid subscription plan',
    ALREADY_SUBSCRIBED: 'Company already has an active subscription',
    TRIAL_ALREADY_USED: 'Free trial has already been used for this company',
};

// Success Messages
export const SUCCESS_MESSAGES = {
    SUBSCRIPTION_CREATED: 'Subscription created successfully',
    SUBSCRIPTION_UPGRADED: 'Subscription upgraded successfully',
    SUBSCRIPTION_CANCELLED: 'Subscription cancelled successfully',
    PAYMENT_SUCCESSFUL: 'Payment processed successfully',
    TRIAL_STARTED: 'Free trial started successfully',
};

export default {
    PLAN_TYPES,
    SUBSCRIPTION_STATUS,
    SUBSCRIPTION_ACTIONS,
    BILLING_CYCLES,
    INVOICE_STATUS,
    DEFAULT_PLANS,
    FEATURES,
    RESTRICTED_FEATURES,
    EMAIL_TYPES,
    ERROR_MESSAGES,
    SUCCESS_MESSAGES,
};
