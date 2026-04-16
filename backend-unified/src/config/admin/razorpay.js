import Razorpay from 'razorpay';
import config from './index.js';

let razorpay = null;

// Only initialize Razorpay if credentials are provided
if (config.razorpay.keyId && config.razorpay.keySecret) {
    razorpay = new Razorpay({
        key_id: config.razorpay.keyId,
        key_secret: config.razorpay.keySecret,
    });
    // console.log('✅ Razorpay initialized successfully');
} else {
    console.warn('⚠️ Razorpay not initialized - missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET');
}

export default razorpay;
