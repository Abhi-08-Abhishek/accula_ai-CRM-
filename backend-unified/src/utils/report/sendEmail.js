
// src/utils/sendEmail.js
import nodemailer from "nodemailer";

const createTransporter = () => {
    // Prefer explicit SMTP config
    if (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        const port = Number(process.env.EMAIL_PORT) || 587;
        const secure = process.env.EMAIL_SECURE === "true" || port === 465;

        return nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port,
            secure, // true for 465, false for other ports
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
            tls: {
                rejectUnauthorized: false, // Helps with some self-signed cert issues, though not recommended for production
            },
        });
    }

    // Fallback to nodemailer's default (may not work in all environments)
    return nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });
};

export const sendEmailWithAttachment = async (to, subject, fileBuffer, filename, htmlBody = null) => {
    const transporter = createTransporter();

    const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;

    const mailOptions = {
        from,
        to,
        subject,
        text: htmlBody ? null : "Your ledger report is attached.",
        html: htmlBody ?? `<p>Your ledger report is attached: <b>${filename}</b></p>`,
        attachments: [
            {
                filename,
                content: fileBuffer,
            },
        ],
    };

    const info = await transporter.sendMail(mailOptions);
    return info;
};

