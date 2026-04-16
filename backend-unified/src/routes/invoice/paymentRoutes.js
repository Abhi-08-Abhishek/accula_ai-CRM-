import express from 'express';
import {
    createPaymentLink,
    getPaymentDetails,
    verifyPayment,
    handleWebhook,
    getAllPayments,
    recordManualPayment,
    getInvoicePayments,
    approvePayment,
    rejectPayment,
} from '../../controllers/invoice/paymentController.js'
import { buildContext } from '../../middleware/invoice/permissionMiddleware.js';

import {
    paymentRecordLimiter,
    paymentApprovalLimiter,
    paymentLinkLimiter,
    paymentVerifyLimiter
} from '../../middleware/rateLimiter.js';

const router = express.Router();

// ============================================================
// AUTHENTICATED ROUTES (for company users/employees)
// ============================================================

// Create payment link for an invoice
router.post('/invoices/:invoiceId/payment-link',
    buildContext,
    paymentLinkLimiter,                      // Rate limiting: 30 req/min
    createPaymentLink
);

// Get all payments for company
router.get('/payments',
    buildContext,
    getAllPayments
);

// Record manual/cash payment
router.post('/payments/record',
    buildContext,
    paymentRecordLimiter,                     // Rate limiting: 10 req/min (stricter for financial security)
    recordManualPayment
);

// Approve pending payment (customer-submitted)
router.post('/payments/:paymentId/approve',
    buildContext,
    paymentApprovalLimiter,                   // Rate limiting: 20 req/min
    approvePayment
);

// Reject pending payment (customer-submitted)
router.post('/payments/:paymentId/reject',
    buildContext,
    paymentApprovalLimiter,                   // Rate limiting: 20 req/min
    rejectPayment
);

// Get payments for a specific invoice
router.get('/invoices/:invoiceId/payments', buildContext, getInvoicePayments);

// ============================================================
// PUBLIC ROUTES (for customers)
// ============================================================

// Get payment details by token (for customer payment portal)
router.get('/pay/:token', getPaymentDetails);

// Verify payment after successful transaction
router.post('/verify-payment',
    paymentVerifyLimiter,                     // Rate limiting: 5 req/min (stricter for public endpoint)
    verifyPayment
);

// Razorpay webhook endpoint (no rate limiting - handled by Razorpay signature verification)
router.post('/webhook/razorpay', handleWebhook);

export default router;

