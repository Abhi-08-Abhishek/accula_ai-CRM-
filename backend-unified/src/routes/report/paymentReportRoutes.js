import express from 'express';
import {
    getPaymentFlowSummary,
    getCustomerPaymentReport,
    getVendorPaymentReport,
    getReconciliationReport,
    getCashFlowReport,
    exportPaymentReport
} from '../../controllers/report/paymentReportController.js';

const router = express.Router();

// ============================================
// PAYMENT FLOW REPORTS (Real-time)
// ============================================

// Payment flow summary dashboard - GET /api/reports/payment-flow/summary
router.get('/payment-flow/summary', getPaymentFlowSummary);

// Customer payments report - GET /api/reports/payment-flow/customer-payments
router.get('/payment-flow/customer-payments', getCustomerPaymentReport);

// Vendor payments report - GET /api/reports/payment-flow/vendor-payments
router.get('/payment-flow/vendor-payments', getVendorPaymentReport);

// Bank reconciliation report - GET /api/reports/payment-flow/reconciliation
router.get('/payment-flow/reconciliation', getReconciliationReport);

// Cash flow time-series report - GET /api/reports/payment-flow/cash-flow
router.get('/payment-flow/cash-flow', getCashFlowReport);

// Export payment reports - GET /api/reports/payment-flow/export
router.get('/payment-flow/export', exportPaymentReport);

export default router;
