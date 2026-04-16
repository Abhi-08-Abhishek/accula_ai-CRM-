/**
 * Currency Formatting Utility
 * Replaces all hardcoded ₹ symbols with dynamic currency formatting
 * Uses company's baseCurrency setting
 */

import axios from 'axios';

// Currency locale mapping for proper formatting
const CURRENCY_LOCALES = {
    INR: 'en-IN',
    USD: 'en-US',
    EUR: 'de-DE',
    GBP: 'en-GB',
    AUD: 'en-AU',
    CAD: 'en-CA',
    SGD: 'en-SG',
    AED: 'ar-AE',
    SAR: 'ar-SA',
    JPY: 'ja-JP',
    CNY: 'zh-CN'
};

// Tax label mapping for global compliance
const TAX_LABELS = {
    INR: 'GST',
    USD: 'Sales Tax',
    GBP: 'VAT',
    EUR: 'VAT',
    AUD: 'GST',
    CAD: 'HST/GST',
    AED: 'VAT',
    SAR: 'VAT',
    SGD: 'GST'
};

// Currency symbols for log messages (fallback)
const CURRENCY_SYMBOLS = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
    AUD: 'A$',
    CAD: 'C$',
    SGD: 'S$',
    AED: 'د.إ',
    SAR: 'ر.س',
    JPY: '¥',
    CNY: '¥'
};

// Exchange rate cache (6 hours TTL)
let exchangeRateCache = {
    rates: {},
    timestamp: null,
    baseCurrency: 'INR'
};
const CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours

/**
 * Format amount as currency string
 * @param {number} amount - Amount to format
 * @param {string} currencyCode - ISO currency code (default: INR)
 * @param {object} options - Intl.NumberFormat options
 * @returns {string} Formatted currency string
 */
export const formatCurrency = (amount, currencyCode = 'INR', options = {}) => {
    const locale = CURRENCY_LOCALES[currencyCode] || 'en-IN';
    const defaultOptions = {
        style: 'currency',
        currency: currencyCode,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        ...options
    };

    try {
        return new Intl.NumberFormat(locale, defaultOptions).format(amount || 0);
    } catch (error) {
        // Fallback for unsupported currencies
        const symbol = CURRENCY_SYMBOLS[currencyCode] || currencyCode;
        return `${symbol}${(amount || 0).toLocaleString()}`;
    }
};

/**
 * Format amount with no decimals (for display)
 * @param {number} amount - Amount to format
 * @param {string} currencyCode - ISO currency code
 * @returns {string} Formatted currency string without decimals
 */
export const formatCurrencyCompact = (amount, currencyCode = 'INR') => {
    return formatCurrency(amount, currencyCode, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
};

/**
 * Get currency symbol only
 * @param {string} currencyCode - ISO currency code
 * @returns {string} Currency symbol
 */
export const getCurrencySymbol = (currencyCode = 'INR') => {
    return CURRENCY_SYMBOLS[currencyCode] || currencyCode;
};

/**
 * Get tax label based on currency/region
 * @param {string} currencyCode - ISO currency code
 * @returns {string} Tax label (VAT, GST, etc.)
 */
export const getTaxLabel = (currencyCode = 'INR') => {
    return TAX_LABELS[currencyCode] || 'Tax';
};

/**
 * Format for log messages (simpler format)
 * @param {number} amount - Amount to format
 * @param {string} currencyCode - ISO currency code
 * @returns {string} Simple formatted string for logs
 */
export const formatCurrencyForLog = (amount, currencyCode = 'INR') => {
    const symbol = CURRENCY_SYMBOLS[currencyCode] || currencyCode;
    return `${symbol}${(amount || 0).toLocaleString('en-IN')}`;
};

/**
 * Fetch latest exchange rates from API
 * @param {string} baseCurrency - Base currency for rates (default: INR)
 * @returns {Promise<Object>} Exchange rates object
 */
export const fetchExchangeRates = async (baseCurrency = 'INR') => {
    // Check cache validity
    const now = Date.now();
    if (
        exchangeRateCache.rates &&
        exchangeRateCache.baseCurrency === baseCurrency &&
        exchangeRateCache.timestamp &&
        (now - exchangeRateCache.timestamp) < CACHE_TTL
    ) {
        return exchangeRateCache.rates;
    }

    try {
        const response = await axios.get(
            `https://api.exchangerate-api.com/v4/latest/${baseCurrency}`,
            { timeout: 5000 }
        );

        // Update cache
        exchangeRateCache = {
            rates: response.data.rates,
            timestamp: now,
            baseCurrency
        };

        return response.data.rates;
    } catch (error) {
        console.warn(`Failed to fetch exchange rates: ${error.message}`);

        // Return cached rates if available (even if expired)
        if (exchangeRateCache.rates) {
            console.warn('Using expired cached rates as fallback');
            return exchangeRateCache.rates;
        }

        // Ultimate fallback - 1:1 rates
        return { [baseCurrency]: 1 };
    }
};

/**
 * Convert amount from one currency to another
 * @param {number} amount - Amount to convert
 * @param {string} fromCurrency - Source currency code
 * @param {string} toCurrency - Target currency code
 * @returns {Promise<number>} Converted amount
 */
export const convertCurrency = async (amount, fromCurrency, toCurrency) => {
    if (fromCurrency === toCurrency) {
        return amount;
    }

    try {
        const rates = await fetchExchangeRates(fromCurrency);

        if (!rates[toCurrency]) {
            throw new Error(`Exchange rate not available for ${toCurrency}`);
        }

        return amount * rates[toCurrency];
    } catch (error) {
        console.error(`Currency conversion failed: ${error.message}`);
        return amount; // Return original amount on error
    }
};

/**
 * Get exchange rate between two currencies
 * @param {string} fromCurrency - Source currency code
 * @param {string} toCurrency - Target currency code
 * @returns {Promise<number>} Exchange rate
 */
export const getExchangeRate = async (fromCurrency, toCurrency) => {
    if (fromCurrency === toCurrency) {
        return 1;
    }

    try {
        const rates = await fetchExchangeRates(fromCurrency);
        return rates[toCurrency] || 1;
    } catch (error) {
        console.error(`Failed to get exchange rate: ${error.message}`);
        return 1;
    }
};

/**
 * Get list of supported currencies
 * @returns {Array} Array of currency objects
 */
export const getSupportedCurrencies = () => {
    return Object.keys(CURRENCY_SYMBOLS).map(code => ({
        code,
        symbol: CURRENCY_SYMBOLS[code],
        locale: CURRENCY_LOCALES[code]
    }));
};

/**
 * Clear exchange rate cache (useful for testing or manual refresh)
 */
export const clearExchangeRateCache = () => {
    exchangeRateCache = {
        rates: {},
        timestamp: null,
        baseCurrency: 'INR'
    };
};

export default {
    formatCurrency,
    formatCurrencyCompact,
    getCurrencySymbol,
    formatCurrencyForLog,
    fetchExchangeRates,
    convertCurrency,
    getExchangeRate,
    getSupportedCurrencies,
    clearExchangeRateCache,
    getTaxLabel,
    CURRENCY_LOCALES,
    CURRENCY_SYMBOLS,
    TAX_LABELS
};
