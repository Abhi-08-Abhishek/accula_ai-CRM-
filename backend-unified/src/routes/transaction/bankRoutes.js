/**
 * Bank Routes
 * Routes for RazorpayX banking operations
 */

import { Router } from 'express';
import bankController from '../../controllers/transaction/bankController.js';

const router = Router();

// Transaction sync
router.get('/sync', bankController.syncTransactions);
router.get('/balance', bankController.getBalance);

// Payouts
router.post('/payouts', bankController.createPayout);
router.get('/payouts', bankController.getPayouts);

// Contacts & Fund Accounts
router.post('/contacts', bankController.createContact);
router.post('/fund-accounts', bankController.createFundAccount);

export default router;
