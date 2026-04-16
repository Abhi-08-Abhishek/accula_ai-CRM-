/**
 * Currency Controller
 * Handles currency conversion and exchange rate operations
 */

import {
    fetchExchangeRates,
    convertCurrency as convertCurrencyUtil,
    getSupportedCurrencies as getSupportedCurrenciesUtil,
    getExchangeRate
} from '../../utils/formatCurrency.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('currencyController');

/**
 * Get exchange rates for a base currency
 * GET /api/v1/currency/rates?base=INR
 */
export const getExchangeRates = async (req, res) => {
    try {
        const { base = 'INR' } = req.query;

        logger.info(`Fetching exchange rates for base currency: ${base}`);

        const rates = await fetchExchangeRates(base);

        res.json({
            success: true,
            baseCurrency: base,
            rates,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        logger.error(`Failed to fetch exchange rates: ${error.message}`);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch exchange rates',
            error: error.message
        });
    }
};

/**
 * Convert amount between currencies
 * POST /api/v1/currency/convert
 * Body: { amount, from, to }
 */
export const convertCurrency = async (req, res) => {
    try {
        const { amount, from, to } = req.body;

        if (!amount || !from || !to) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: amount, from, to'
            });
        }

        logger.info(`Converting ${amount} ${from} to ${to}`);

        const convertedAmount = await convertCurrencyUtil(amount, from, to);
        const exchangeRate = await getExchangeRate(from, to);

        res.json({
            success: true,
            original: {
                amount: parseFloat(amount),
                currency: from
            },
            converted: {
                amount: convertedAmount,
                currency: to
            },
            exchangeRate,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        logger.error(`Currency conversion failed: ${error.message}`);
        res.status(500).json({
            success: false,
            message: 'Currency conversion failed',
            error: error.message
        });
    }
};

/**
 * Get list of supported currencies
 * GET /api/v1/currency/supported
 */
export const getSupportedCurrencies = (req, res) => {
    try {
        const currencies = getSupportedCurrenciesUtil();

        res.json({
            success: true,
            count: currencies.length,
            currencies
        });
    } catch (error) {
        logger.error(`Failed to get supported currencies: ${error.message}`);
        res.status(500).json({
            success: false,
            message: 'Failed to get supported currencies',
            error: error.message
        });
    }
};
