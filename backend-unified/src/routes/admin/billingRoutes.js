import express from 'express';
import billingController from '../../controllers/admin/billingController.js';
import { tenantAuth } from '../../middleware/admin/tenantAuth.js';

const router = express.Router();

// All routes require tenant authentication
router.use(tenantAuth);

// Billing routes (mounted at /api/billing)
// Create payment order
router.post('/create-order', billingController.createOrder);

// Verify payment
router.post('/verify-payment', billingController.verifyPayment);

// Get invoices
router.get('/invoices', billingController.getInvoices);
router.get('/invoices/:id', billingController.getInvoiceById);
router.get('/invoices/:id/download', billingController.downloadInvoice);

// Retry payment
router.post('/retry-payment/:invoiceId', billingController.retryPayment);

export default router;
