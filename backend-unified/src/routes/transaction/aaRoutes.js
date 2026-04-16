/**
 * Account Aggregator Routes
 * Routes for AA consent, bank linking, and transaction sync
 */

import express from 'express';
import aaController from '../../controllers/transaction/aaController.js';

const router = express.Router();

// ==================== USER-FACING ROUTES (Authenticated) ====================

// Create consent request to link bank account
router.post('/consent/create', (req, res) => aaController.createConsent(req, res));

// Get consent status
router.get('/consent/:consentHandle/status', (req, res) => aaController.getConsentStatus(req, res));

// Get all linked bank accounts
router.get('/accounts', (req, res) => aaController.getLinkedAccounts(req, res));

// Sync transactions for a specific bank account
router.post('/accounts/:id/sync', (req, res) => aaController.syncAccount(req, res));

// Revoke consent / disconnect bank account
router.delete('/accounts/:id', (req, res) => aaController.revokeConsent(req, res));

// ==================== WEBHOOK ROUTES (Setu Callbacks) ====================

// Consent status notification webhook
router.post('/webhook/consent', (req, res) => aaController.handleConsentWebhook(req, res));

// FI data notification webhook
router.post('/webhook/fi', (req, res) => aaController.handleFIWebhook(req, res));

export default router;
