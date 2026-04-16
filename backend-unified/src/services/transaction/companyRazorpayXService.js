/**
 * Company RazorpayX Service
 * Multi-tenant RazorpayX service factory that retrieves company-specific credentials
 * Supports platform credentials from .env when company hasn't configured custom ones
 */

import axios from 'axios';
import prisma from '../../utils/prisma.js';
import { decrypt, maskSensitive } from '../utils/cryptoService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('companyRazorpayX');

// Cache for company service instances (TTL: 5 minutes)
const serviceCache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

/**
 * Check if platform credentials are configured in .env
 */
function hasPlatformCredentials() {
    return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_X_ACCOUNT_NUMBER);
}

/**
 * Get platform credentials from .env
 */
function getPlatformCredentials(companyId, companyName) {
    return {
        companyId,
        companyName,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET,
        accountNumber: process.env.RAZORPAY_X_ACCOUNT_NUMBER,
        webhookSecret: process.env.RAZORPAYX_WEBHOOK_SECRET || null,
        isPlatformCredentials: true
    };
}

/**
 * Get RazorpayX credentials for a company
 * Priority: Company-specific encrypted credentials > Platform credentials from .env
 * @param {string} companyId 
 * @returns {Promise<Object>} Decrypted credentials
 */
async function getCompanyCredentials(companyId) {
    const company = await prisma.company.findUnique({
        where: { id: companyId },
        select: {
            id: true,
            name: true,
            razorpayXEnabled: true,
            razorpayXKeyId: true,
            razorpayXKeySecret: true,
            razorpayXAccountNumber: true,
            razorpayXWebhookSecret: true
        }
    });

    if (!company) {
        throw new Error(`Company not found: ${companyId}`);
    }

    // Check if company has custom credentials configured
    const hasCustomCredentials = !!(company.razorpayXKeyId && company.razorpayXKeySecret && company.razorpayXAccountNumber);

    if (hasCustomCredentials) {
        // Use company-specific encrypted credentials
        if (!company.razorpayXEnabled) {
            throw new Error(`RazorpayX is disabled for company: ${company.name}. Please enable in Settings > Payments.`);
        }

        try {
            logger.info(`Using company-specific RazorpayX credentials for: ${company.name}`);
            return {
                companyId: company.id,
                companyName: company.name,
                keyId: decrypt(company.razorpayXKeyId),
                keySecret: decrypt(company.razorpayXKeySecret),
                accountNumber: decrypt(company.razorpayXAccountNumber),
                webhookSecret: company.razorpayXWebhookSecret ? decrypt(company.razorpayXWebhookSecret) : null,
                isPlatformCredentials: false
            };
        } catch (error) {
            logger.error(`Failed to decrypt credentials for company ${companyId}:`, error.message);
            throw new Error('Failed to decrypt RazorpayX credentials. Please reconfigure in Settings.');
        }
    }

    // Fall back to platform credentials from .env
    if (hasPlatformCredentials()) {
        logger.info(`Using platform RazorpayX credentials for: ${company.name}`);
        return getPlatformCredentials(company.id, company.name);
    }

    // No credentials available
    throw new Error(`RazorpayX credentials not configured. Please configure in Settings > Payments or set platform credentials in environment.`);
}

/**
 * CompanyRazorpayXService class
 * Instance tied to a specific company's credentials
 */
class CompanyRazorpayXService {
    constructor(credentials) {
        this.companyId = credentials.companyId;
        this.companyName = credentials.companyName;
        this.baseUrl = process.env.RAZORPAY_X_BASE_URL || 'https://api.razorpay.com/v1';
        this.auth = {
            username: credentials.keyId,
            password: credentials.keySecret
        };
        this.accountNumber = credentials.accountNumber;
        this.webhookSecret = credentials.webhookSecret;
        this.createdAt = Date.now();

        logger.info(`Initialized RazorpayX service for company: ${credentials.companyName} (Key: ${maskSensitive(credentials.keyId)})`);
    }

    /**
     * Make authenticated request to RazorpayX API
     */
    async makeRequest(method, endpoint, data = null, params = null) {
        try {
            const config = {
                method,
                url: `${this.baseUrl}${endpoint}`,
                auth: this.auth,
                headers: {
                    'Content-Type': 'application/json',
                },
            };

            if (data) config.data = data;
            if (params) config.params = params;

            const response = await axios(config);
            return { success: true, data: response.data };
        } catch (error) {
            const errorDetails = {
                message: error.response?.data?.error?.description || error.message,
                code: error.response?.status,
                field: error.response?.data?.error?.field,
                source: error.response?.data?.error?.source
            };

            logger.error(`RazorpayX API Error [${this.companyName}]:`, errorDetails);
            return {
                success: false,
                error: errorDetails.message,
                errorDetails,
                code: errorDetails.code,
            };
        }
    }

    // ==================== ACCOUNT BALANCE ====================

    /**
     * Get current account balance
     */
    async getBalance() {
        return this.makeRequest('GET', '/balance', null, {
            account_number: this.accountNumber,
        });
    }

    // ==================== CONTACTS ====================

    /**
     * Create a contact (payee) for payouts
     */
    async createContact(contactData) {
        const data = {
            name: contactData.name,
            email: contactData.email,
            contact: contactData.phone,
            type: contactData.type || 'vendor',
            reference_id: contactData.referenceId,
            notes: contactData.notes || {},
        };

        return this.makeRequest('POST', '/contacts', data);
    }

    /**
     * Get contact by ID
     */
    async getContact(contactId) {
        return this.makeRequest('GET', `/contacts/${contactId}`);
    }

    // ==================== FUND ACCOUNTS ====================

    /**
     * Create a fund account for a contact
     */
    async createFundAccount(fundAccountData) {
        const data = {
            contact_id: fundAccountData.contactId,
            account_type: fundAccountData.accountType || 'bank_account',
        };

        if (data.account_type === 'vpa') {
            data.vpa = {
                address: fundAccountData.vpa
            };
        } else {
            data.bank_account = {
                name: fundAccountData.accountHolderName,
                ifsc: fundAccountData.ifsc,
                account_number: fundAccountData.accountNumber,
            };
        }

        return this.makeRequest('POST', '/fund_accounts', data);
    }

    /**
     * Get fund accounts for a contact
     */
    async getFundAccounts(contactId) {
        return this.makeRequest('GET', '/fund_accounts', null, {
            contact_id: contactId,
        });
    }

    // ==================== PAYOUTS ====================

    /**
     * Create a payout with idempotency key
     */
    async createPayout(payoutData) {
        const data = {
            account_number: this.accountNumber,
            fund_account_id: payoutData.fundAccountId,
            amount: Math.round(payoutData.amount * 100), // Convert to paise, ensure integer
            currency: 'INR',
            mode: payoutData.mode || 'IMPS',
            purpose: payoutData.purpose || 'payout',
            queue_if_low_balance: payoutData.queueIfLowBalance || false,
            reference_id: payoutData.referenceId,
            narration: payoutData.narration,
            notes: {
                ...payoutData.notes,
                companyId: this.companyId // Always include companyId for webhook routing
            },
        };

        // Add idempotency key to headers if provided
        const headers = {};
        if (payoutData.idempotencyKey) {
            headers['X-Payout-Idempotency'] = payoutData.idempotencyKey;
        }

        return this.makeRequest('POST', '/payouts', data);
    }

    /**
     * Get payout by ID
     */
    async getPayout(payoutId) {
        return this.makeRequest('GET', `/payouts/${payoutId}`);
    }

    /**
     * Get all payouts
     */
    async getPayouts(options = {}) {
        const params = {
            account_number: this.accountNumber,
            count: options.count || 50,
            skip: options.skip || 0,
        };

        return this.makeRequest('GET', '/payouts', null, params);
    }

    /**
     * Cancel a queued payout
     */
    async cancelPayout(payoutId) {
        return this.makeRequest('POST', `/payouts/${payoutId}/cancel`);
    }

    // ==================== TRANSACTIONS ====================

    /**
     * Fetch transactions
     */
    async fetchTransactions(options = {}) {
        const params = {
            account_number: this.accountNumber,
            count: options.count || 50,
            skip: options.skip || 0,
        };

        if (options.from) params.from = options.from;
        if (options.to) params.to = options.to;

        return this.makeRequest('GET', '/transactions', null, params);
    }

    // ==================== PAYMENT LINKS ====================

    /**
     * Create a payment link for invoice/bill payment
     */
    async createPaymentLink(paymentLinkData) {
        const data = {
            amount: Math.round(paymentLinkData.amount * 100), // Convert to paise
            currency: paymentLinkData.currency || 'INR',
            description: paymentLinkData.description || 'Payment',
            customer: {
                name: paymentLinkData.customerName,
                email: paymentLinkData.customerEmail,
                contact: paymentLinkData.customerPhone
            },
            notify: {
                sms: paymentLinkData.notifySms !== false,
                email: paymentLinkData.notifyEmail !== false
            },
            reminder_enable: paymentLinkData.reminderEnable !== false,
            notes: {
                ...paymentLinkData.notes,
                companyId: this.companyId
            },
            callback_url: paymentLinkData.callbackUrl,
            callback_method: 'get'
        };

        // Add reference ID if provided
        if (paymentLinkData.referenceId) {
            data.reference_id = paymentLinkData.referenceId;
        }

        // Add expiry time if provided (in seconds)
        if (paymentLinkData.expireBy) {
            data.expire_by = paymentLinkData.expireBy;
        }

        return this.makeRequest('POST', '/payment_links', data);
    }

    /**
     * Get payment link by ID
     */
    async getPaymentLink(paymentLinkId) {
        return this.makeRequest('GET', `/payment_links/${paymentLinkId}`);
    }

    /**
     * Cancel a payment link
     */
    async cancelPaymentLink(paymentLinkId) {
        return this.makeRequest('POST', `/payment_links/${paymentLinkId}/cancel`);
    }

    /**
     * Send/resend payment link notification
     */
    async notifyPaymentLink(paymentLinkId, medium = 'sms') {
        return this.makeRequest('POST', `/payment_links/${paymentLinkId}/notify_by/${medium}`);
    }

    // ==================== WEBHOOKS ====================

    /**
     * Verify webhook signature
     */
    verifyWebhookSignature(body, signature) {
        if (!this.webhookSecret) {
            logger.warn(`No webhook secret configured for company ${this.companyName}`);
            return false;
        }

        const crypto = require('crypto');
        const expectedSignature = crypto
            .createHmac('sha256', this.webhookSecret)
            .update(typeof body === 'string' ? body : JSON.stringify(body))
            .digest('hex');

        return expectedSignature === signature;
    }
}

/**
 * Get or create a RazorpayX service instance for a company
 * Uses caching with TTL for performance
 * @param {string} companyId 
 * @returns {Promise<CompanyRazorpayXService>}
 */
export async function getServiceForCompany(companyId) {
    // Check cache
    const cached = serviceCache.get(companyId);
    if (cached && Date.now() - cached.createdAt < CACHE_TTL) {
        return cached;
    }

    // Get credentials and create new instance
    const credentials = await getCompanyCredentials(companyId);
    const service = new CompanyRazorpayXService(credentials);

    // Cache the instance
    serviceCache.set(companyId, service);

    return service;
}

/**
 * Clear cached service for a company (call after credential update)
 * @param {string} companyId 
 */
export function clearServiceCache(companyId) {
    if (companyId) {
        serviceCache.delete(companyId);
    } else {
        serviceCache.clear();
    }
    logger.info(`Cleared RazorpayX service cache${companyId ? ` for company ${companyId}` : ''}`);
}

/**
 * Check if RazorpayX is properly configured for a company
 * @param {string} companyId 
 * @returns {Promise<{configured: boolean, enabled: boolean, source?: string, error?: string}>}
 */
export async function checkConfiguration(companyId) {
    try {
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: {
                razorpayXEnabled: true,
                razorpayXKeyId: true,
                razorpayXKeySecret: true,
                razorpayXAccountNumber: true
            }
        });

        if (!company) {
            return { configured: false, enabled: false, error: 'Company not found' };
        }

        const hasCompanyCredentials = !!(company.razorpayXKeyId && company.razorpayXKeySecret && company.razorpayXAccountNumber);
        const hasPlatformCreds = hasPlatformCredentials();

        // Configured if either company or platform credentials exist
        const isConfigured = hasCompanyCredentials || hasPlatformCreds;

        // If company has custom credentials, respect the enabled flag
        // If using platform credentials, always enabled
        const isEnabled = hasCompanyCredentials ? company.razorpayXEnabled : hasPlatformCreds;

        return {
            configured: isConfigured,
            enabled: isEnabled,
            source: hasCompanyCredentials ? 'company' : (hasPlatformCreds ? 'platform' : null),
            error: !isConfigured ? 'RazorpayX credentials not configured' :
                (hasCompanyCredentials && !company.razorpayXEnabled) ? 'RazorpayX is disabled' : null
        };
    } catch (error) {
        return { configured: false, enabled: false, error: error.message };
    }
}

export default {
    getServiceForCompany,
    clearServiceCache,
    checkConfiguration
};
