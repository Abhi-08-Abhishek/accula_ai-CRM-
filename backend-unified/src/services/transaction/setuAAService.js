
import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { createLogger } from '../../common/middleware/logger.js';
dotenv.config();
const logger = createLogger('setuAAService');


class SetuAAService {
    constructor() {

        this.baseUrl = process.env.SETU_AA_HOST;
        this.clientId = process.env.SETU_CLIENT_ID;
        this.clientSecret = process.env.SETU_CLIENT_SECRET;
        this.productInstanceId = process.env.SETU_PRODUCT_INSTANCE_ID;

        logger.info("Setu AA Service Initialized");
        logger.info(`- Base URL: ${this.baseUrl}`);
        logger.info(`- Client ID: ${this.clientId ? this.clientId.substring(0, 4) + '...' : 'MISSING'}`);
        logger.info(`- Product ID: ${this.productInstanceId}`);
    }

    /**
     * Get auth headers for Setu API
     */
    getHeaders() {
        return {
            'Content-Type': 'application/json',
            'x-client-id': this.clientId,
            'x-client-secret': this.clientSecret,
            'x-product-instance-id': this.productInstanceId,
        };
    }

    /**
     * Make authenticated request to Setu API
     */
    async makeRequest(method, endpoint, data = null) {
        try {
            const config = {
                method,
                url: `${this.baseUrl}${endpoint}`,
                headers: this.getHeaders(),
            };

            if (data) config.data = data;

            const response = await axios(config);
            return { success: true, data: response.data };
        } catch (error) {
            logger.error('Setu AA API Error:', error.response?.data || error.message);
            return {
                success: false,
                error: error.response?.data?.errorMsg || error.message,
                code: error.response?.status,
            };
        }
    }

    // ==================== CONSENT FLOW ====================

    /**
     * Create a consent request
     * @param {Object} options
     * @param {string} options.mobileNumber - User's mobile number
     * @param {string} options.redirectUrl - URL to redirect after consent
     * @param {Date} options.dataFrom - Data fetch start date
     * @param {Date} options.dataTo - Data fetch end date
     */
    async createConsentRequest(options) {
        const now = new Date();
        const dataFrom = options.dataFrom || new Date(now.setMonth(now.getMonth() - 12));
        const dataTo = options.dataTo || new Date();
        const consentExpiry = new Date();
        consentExpiry.setMonth(consentExpiry.getMonth() + 6); // 6 months validity

        const consentRequest = {
            consentDuration: {
                unit: 'MONTH',
                value: 6,
            },
            vua: `${options.mobileNumber}@onemoney-aa`, // Virtual User Address
            dataRange: {
                from: this.formatDate(dataFrom),
                to: this.formatDate(dataTo),
            },
            context: [
                {
                    key: 'accounttype',
                    value: 'SAVINGS',
                },
            ],
            redirectUrl: options.redirectUrl || process.env.AA_REDIRECT_URL,
        };

        const result = await this.makeRequest('POST', '/consents', consentRequest);

        if (result.success) {
            return {
                success: true,
                data: {
                    consentHandle: result.data.id,
                    redirectUrl: result.data.url,
                    status: result.data.status,
                    consentStart: new Date(),
                    consentExpiry,
                    dataFetchFrom: dataFrom,
                    dataFetchTo: dataTo,
                },
            };
        }

        return result;
    }

    /**
     * Get consent status
     */
    async getConsentStatus(consentHandle) {
        return this.makeRequest('GET', `/consents/${consentHandle}`);
    }

    /**
     * Get consent by consent ID (after approval)
     */
    async getConsentById(consentId) {
        return this.makeRequest('GET', `/consents/${consentId}`);
    }

    // ==================== DATA FETCH FLOW ====================

    /**
     * Create a data session to fetch FI data
     */
    async createDataSession(consentId, dataRange) {
        const sessionRequest = {
            consentId,
            dataRange: {
                from: this.formatDate(dataRange.from),
                to: this.formatDate(dataRange.to),
            },
            format: 'json',
        };

        return this.makeRequest('POST', '/sessions', sessionRequest);
    }

    /**
     * Fetch FI data for a session
     */
    async fetchSessionData(sessionId) {
        return this.makeRequest('GET', `/sessions/${sessionId}`);
    }

    /**
     * Get FI data from a completed session
     */
    async getFIData(sessionId, fipId, linkRefNumber) {
        return this.makeRequest('GET', `/sessions/${sessionId}/fip/${fipId}/accounts/${linkRefNumber}`);
    }

    // ==================== DATA PROCESSING ====================

    /**
     * Transform AA transaction data to app format
     */
    transformTransactions(fiData, bankAccountId) {
        const transactions = [];

        if (!fiData?.account?.transactions?.transaction) {
            return transactions;
        }

        const txnList = fiData.account.transactions.transaction;

        for (const tx of txnList) {
            transactions.push({
                externalId: tx.txnId,
                date: new Date(tx.valueDate || tx.transactionTimestamp),
                description: tx.narration || 'Bank transaction',
                amount: Math.abs(parseFloat(tx.amount)),
                type: tx.type === 'CREDIT' ? 'Deposit' : 'Withdrawal',
                category: this.categorizeTransaction(tx.narration),
                balance: tx.currentBalance ? parseFloat(tx.currentBalance) : null,
                source: 'account_aggregator',
                metadata: {
                    mode: tx.mode,
                    reference: tx.reference,
                    bankAccountId,
                },
            });
        }

        return transactions;
    }

    /**
     * Auto-categorize transaction based on narration
     */
    categorizeTransaction(narration) {
        if (!narration) return 'uncategorized';

        const text = narration.toLowerCase();

        const categories = {
            salary: ['salary', 'payroll', 'wages', 'stipend'],
            upi: ['upi', 'gpay', 'phonepe', 'paytm'],
            transfer: ['neft', 'rtgs', 'imps', 'transfer'],
            utilities: ['electricity', 'water', 'gas', 'bill'],
            emi: ['emi', 'loan', 'repay'],
            investment: ['mutual fund', 'mf', 'sip', 'investment'],
            atm: ['atm', 'cash withdrawal'],
            pos: ['pos', 'card', 'swipe'],
            refund: ['refund', 'reversal'],
            interest: ['interest', 'int credit'],
        };

        for (const [category, keywords] of Object.entries(categories)) {
            if (keywords.some(keyword => text.includes(keyword))) {
                return category;
            }
        }

        return 'other';
    }

    // ==================== HELPER METHODS ====================

    /**
     * Format date for AA API (ISO format)
     */
    formatDate(date) {
        return new Date(date).toISOString().split('T')[0] + 'T00:00:00.000Z';
    }

    /**
     * Validate webhook signature
     */
    validateWebhookSignature(payload, signature) {
        const webhookSecret = process.env.SETU_WEBHOOK_SECRET;
        if (!webhookSecret) return true; // Skip if not configured

        const hmac = crypto.createHmac('sha256', webhookSecret);
        hmac.update(JSON.stringify(payload));
        const calculatedSignature = hmac.digest('base64');

        return calculatedSignature === signature;
    }

    /**
     * Parse account info from FI data
     */
    parseAccountInfo(fiData) {
        const account = fiData?.account;
        if (!account) return null;

        const profile = account.profile || {};
        const summary = account.summary || {};

        return {
            bankName: profile.holders?.[0]?.name || 'Unknown Bank',
            accountNumber: this.maskAccountNumber(account.maskedAccNumber || account.linkedAccRef),
            accountType: account.type || 'savings',
            ifsc: profile.holders?.[0]?.address?.ifsc,
            currentBalance: summary.currentBalance ? parseFloat(summary.currentBalance) : null,
            fipId: fiData.fipId,
            linkRefNumber: account.linkedAccRef,
        };
    }

    /**
     * Mask account number for display
     */
    maskAccountNumber(accNumber) {
        if (!accNumber) return 'XXXX';
        const str = accNumber.toString();
        if (str.length <= 4) return str;
        return 'XXXX' + str.slice(-4);
    }
}

// Export singleton instance
export default new SetuAAService();
