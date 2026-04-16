/**
 * Public Vendor Payment Routes
 * These routes are accessible without authentication
 * Used for vendor payment pages accessed via secure token
 */
import express from 'express';
import vendorPaymentService from '../../services/vendor/vendorPaymentService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('publicVendorPayment');
const router = express.Router();

/**
 * GET /vendor-payments/pay/:token
 * Get payment details by token for vendor payment page
 * PUBLIC - No authentication required
 */
router.get('/pay/:token', async (req, res) => {
    try {
        const { token } = req.params;

        if (!token) {
            return res.status(400).json({
                success: false,
                message: 'Payment token is required'
            });
        }

        const result = await vendorPaymentService.getPaymentDetailsByToken(token);

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Get payment by token error:', error);
        res.status(404).json({
            success: false,
            message: error.message || 'Payment not found'
        });
    }
});

/**
 * POST /vendor-payments/success
 * Handle Razorpay payment success callback
 * PUBLIC - No authentication required (signature verified internally)
 */
router.post('/success', async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: 'Missing payment verification data'
            });
        }

        const payment = await vendorPaymentService.handlePaymentSuccess({
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        });

        res.json({
            success: true,
            message: 'Payment verified successfully',
            payment
        });
    } catch (error) {
        logger.error('Payment verification error:', error);
        res.status(400).json({
            success: false,
            message: error.message || 'Payment verification failed'
        });
    }
});

export default router;
