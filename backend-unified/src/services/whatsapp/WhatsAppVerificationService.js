import { createLogger } from '../../common/middleware/logger.js';
import crypto from 'crypto';
import prisma from '../../utils/prisma.js';

const logger = createLogger('whatsapp-verification-service');

/**
 * Multi-tenant Verification Service for sensitive WhatsApp actions
 * Database-backed for SaaS persistence without Redis
 */
export class WhatsAppVerificationService {
    constructor() {
        this.otpExpiryMs = 15 * 60 * 1000; // 15 minutes
    }

    /**
     * Generate a 4-digit OTP for a specific action
     */
    async initiateVerification(companyId, phone, actionType, actionData) {
        const otp = crypto.randomInt(1000, 9999).toString();

        // Clean up any existing codes for this user/action to prevent clutter
        await prisma.verificationCode.deleteMany({
            where: {
                companyId,
                phone,
                actionType
            }
        }).catch(() => { });

        const verification = await prisma.verificationCode.create({
            data: {
                companyId,
                phone,
                otp,
                actionType,
                actionData: actionData || {},
                expiresAt: new Date(Date.now() + this.otpExpiryMs)
            }
        });

        logger.info(`🔐 [VERIFY] Generated OTP ${otp} for ${phone} in company ${companyId}`);
        return otp;
    }

    /**
     * Verify the provided OTP
     */
    async verify(companyId, phone, code) {
        const pending = await prisma.verificationCode.findFirst({
            where: {
                companyId,
                phone,
                otp: code,
                verified: false,
                expiresAt: { gt: new Date() }
            },
            orderBy: { createdAt: 'desc' }
        });

        if (!pending) {
            // Check if it exists but expired
            const expired = await prisma.verificationCode.findFirst({
                where: { companyId, phone, otp: code }
            });

            if (expired) {
                if (expired.expiresAt < new Date()) {
                    return { success: false, message: "Verification code has expired." };
                }
                return { success: false, message: "Incorrect verification code." };
            }
            return { success: false, message: "No pending verification found." };
        }

        // Mark as verified but we usually just delete or use it immediately
        await prisma.verificationCode.update({
            where: { id: pending.id },
            data: { verified: true }
        });

        // Cleanup: Delete the used verification code
        await prisma.verificationCode.delete({ where: { id: pending.id } });

        return {
            success: true,
            actionType: pending.actionType,
            actionData: pending.actionData
        };
    }

    /**
     * Get details of a pending action
     */
    async getPendingAction(companyId, phone) {
        return await prisma.verificationCode.findFirst({
            where: {
                companyId,
                phone,
                verified: false,
                expiresAt: { gt: new Date() }
            },
            orderBy: { createdAt: 'desc' }
        });
    }
}

export const whatsAppVerificationService = new WhatsAppVerificationService();
export default whatsAppVerificationService;
