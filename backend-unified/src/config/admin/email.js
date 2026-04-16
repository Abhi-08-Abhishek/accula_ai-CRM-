import nodemailer from 'nodemailer';
import config from './index.js';

let transporter = null;

// Only initialize email transporter if credentials are provided
if (config.email.host && config.email.user) {
    transporter = nodemailer.createTransport({
        host: config.email.host,
        port: config.email.port,
        secure: config.email.secure,
        auth: {
            user: config.email.user,
            pass: config.email.password,
        },
    });

    // Verify connection
    transporter.verify((error, success) => {
        if (error) {
            console.error('❌ Email configuration error:', error.message);
        } else {
            // console.log('✅ Email server is ready to send messages');
        }
    });
} else {
    console.warn('⚠️ Email transporter not initialized - missing EMAIL_HOST or EMAIL_USER');
}

export default transporter;

