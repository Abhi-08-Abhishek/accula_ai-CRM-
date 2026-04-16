/**
 * Environment Variable Validation
 * Run at application startup to ensure all required env vars are set
 */

const requiredEnvVars = [
    // Core
    'JWT_SECRET',
    'DATABASE_URL',
    'PORT',
    'FRONTEND_URL',
    'OPENROUTER_API_KEY',
    'ENCRYPTION_KEY',

    // AWS S3 (optional but needed for file uploads)
    // 'AWS_ACCESS_KEY_ID',
    // 'AWS_SECRET_ACCESS_KEY',
    // 'S3_BUCKET_NAME',

    // Email (optional but needed for notifications)
    // 'EMAIL_HOST',
    // 'EMAIL_USER',
    // 'EMAIL_PASS',
];

const optionalEnvVars = [
    // AWS
    'AWS_REGION',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'S3_BUCKET_NAME',

    // Email
    'EMAIL_HOST',
    'EMAIL_PORT',
    'EMAIL_USER',
    'EMAIL_PASS',
    'EMAIL_FROM',

    // WhatsApp
    'WHATSAPP_PHONE_NUMBER_ID',
    'WHATSAPP_BUSINESS_ACCOUNT_ID',
    'WHATSAPP_ACCESS_TOKEN',
    'WHATSAPP_VERIFY_TOKEN',
    'WHATSAPP_API_VERSION',

    // Razorpay
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'RAZORPAY_WEBHOOK_SECRET',
    'RAZORPAY_X_ACCOUNT_NUMBER',
    'RAZORPAY_X_BASE_URL',

    // Setu AA
    'SETU_AA_HOST',
    'SETU_CLIENT_ID',
    'SETU_CLIENT_SECRET',
    'SETU_PRODUCT_INSTANCE_ID',
    'SETU_WEBHOOK_SECRET',
    'SETU_PRIVATE_KEY',
    'AA_REDIRECT_URL',

    // Twilio
    'TWILIO_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_PHONE_NUMBER',

    // Gemini AI
    'GEMINI_API_KEY',
];

export function validateEnv() {
    const missing = [];
    const warnings = [];

    // Check required vars
    for (const envVar of requiredEnvVars) {
        if (!process.env[envVar]) {
            missing.push(envVar);
        }
    }

    // Check optional vars (just warn)
    for (const envVar of optionalEnvVars) {
        if (!process.env[envVar]) {
            warnings.push(envVar);
        }
    }

    // Log warnings
    if (warnings.length > 0) {
        console.warn(`⚠️  Optional env vars not set: ${warnings.slice(0, 5).join(', ')}${warnings.length > 5 ? ` and ${warnings.length - 5} more` : ''}`);
    }

    // Throw if required vars missing
    if (missing.length > 0) {
        throw new Error(`❌ Missing required environment variables: ${missing.join(', ')}`);
    }

    // console.log('✅ Environment validation passed');
    return true;
}

export function getEnvSummary() {
    const features = {
        email: !!(process.env.EMAIL_HOST && process.env.EMAIL_USER),
        whatsapp: !!(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN),
        s3: !!(process.env.AWS_ACCESS_KEY_ID && process.env.S3_BUCKET_NAME),
        razorpay: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        razorpayX: !!(process.env.RAZORPAY_X_ACCOUNT_NUMBER && process.env.RAZORPAY_X_BASE_URL),
        setuAA: !!(process.env.SETU_CLIENT_ID && process.env.SETU_PRODUCT_INSTANCE_ID),
        twilio: !!(process.env.TWILIO_SID && process.env.TWILIO_AUTH_TOKEN),
        gemini: !!process.env.GEMINI_API_KEY,
    };

    return {
        nodeEnv: process.env.NODE_ENV || 'development',
        port: process.env.PORT,
        features
    };
}
