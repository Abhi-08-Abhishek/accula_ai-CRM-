/**
 * Currency Routes
 * API endpoints for currency operations
 */

import express from 'express';
import {
    getExchangeRates,
    convertCurrency,
    getSupportedCurrencies
} from '../../controllers/currency/currencyController.js';
import { buildContext } from '../../middleware/invoice/permissionMiddleware.js';

const router = express.Router();

// Apply authentication middleware
router.use(buildContext);

/**
 * Get exchange rates for a base currency
 * GET /api/v1/currency/rates?base=INR
 */
router.get('/rates', getExchangeRates);

/**
 * Convert amount between currencies
 * POST /api/v1/currency/convert
 * Body: { amount, from, to }
 */
router.post('/convert', convertCurrency);

/**
 * Get list of supported currencies
 * GET /api/v1/currency/supported
 */
router.get('/supported', getSupportedCurrencies);

export default router;
