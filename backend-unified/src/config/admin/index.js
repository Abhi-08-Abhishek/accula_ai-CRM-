import dotenv from 'dotenv';
dotenv.config();


export const config = {
    // Server
    port: process.env.PORT,
    nodeEnv: process.env.NODE_ENV,

    // Database
    databaseUrl: process.env.DATABASE_URL,

    // JWT
    jwtSecret: process.env.JWT_SECRET,

    // Razorpay
    razorpay: {
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET,
        webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
    },

    // Email
    email: {
        host: process.env.EMAIL_HOST,
        port: parseInt(process.env.EMAIL_PORT || '587'),
        secure: process.env.EMAIL_SECURE === 'true',
        user: process.env.EMAIL_USER,
        password: process.env.EMAIL_PASS,
        from: process.env.EMAIL_FROM || 'Accula AI <noreply@finbook.ai>',
    },

    // URLs
    frontendUrl: process.env.FRONTEND_URL,
    // companyServiceUrl: process.env.COMPANY_SERVICE_URL,
    // userServiceUrl: process.env.USER_SERVICE_URL,

    // Subscription Configuration
    subscription: {
        trialDays: parseInt(process.env.TRIAL_DAYS || '30'),
        gracePeriodDays: parseInt(process.env.GRACE_PERIOD_DAYS || '7'),
        paymentRetryAttempts: parseInt(process.env.PAYMENT_RETRY_ATTEMPTS || '3'),
        paymentRetryIntervalHours: parseInt(process.env.PAYMENT_RETRY_INTERVAL_HOURS || '48'),
    },

    // Cron Schedules
    cron: {
        trialCheck: process.env.CRON_TRIAL_CHECK || '0 0 * * *',
        renewalCheck: process.env.CRON_RENEWAL_CHECK || '0 9 * * *',
        paymentRetry: process.env.CRON_PAYMENT_RETRY || '0 */6 * * *',
    },

    // AWS S3
    aws: {
        region: process.env.AWS_REGION || 'ap-south-1',
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        bucketName: process.env.S3_BUCKET_NAME,
    },
};

export default config;
