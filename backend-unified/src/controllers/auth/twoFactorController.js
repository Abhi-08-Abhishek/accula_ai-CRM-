import prisma from "../../utils/prisma.js";
import crypto from "crypto";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[TwoFactorAuth Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// Generate TOTP secret (32 chars base32)
const generateSecret = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let secret = '';
    const randomBytes = crypto.randomBytes(20);
    for (let i = 0; i < 32; i++) {
        secret += chars[randomBytes[i % 20] % 32];
    }
    return secret;
};

// Generate backup codes
const generateBackupCodes = (count = 10) => {
    const codes = [];
    for (let i = 0; i < count; i++) {
        const code = crypto.randomBytes(4).toString('hex').toUpperCase();
        codes.push(`${code.slice(0, 4)}-${code.slice(4)}`);
    }
    return codes;
};

// Simple TOTP verification (in production, use a proper TOTP library)
const verifyTOTP = (secret, token, window = 1) => {
    // This is a simplified implementation
    // In production, use libraries like 'speakeasy' or 'otplib'
    const time = Math.floor(Date.now() / 30000);

    for (let i = -window; i <= window; i++) {
        const expectedToken = generateTOTPToken(secret, time + i);
        if (expectedToken === token) {
            return true;
        }
    }
    return false;
};

// Generate TOTP token (simplified - use proper library in production)
const generateTOTPToken = (secret, time) => {
    const hmac = crypto.createHmac('sha1', Buffer.from(secret, 'base32'));
    const timeBuffer = Buffer.alloc(8);
    timeBuffer.writeBigInt64BE(BigInt(time));
    hmac.update(timeBuffer);
    const hash = hmac.digest();

    const offset = hash[hash.length - 1] & 0xf;
    const code = (hash.readUInt32BE(offset) & 0x7fffffff) % 1000000;
    return code.toString().padStart(6, '0');
};

// --------------------------------------
// 2FA Setup & Management
// --------------------------------------

/**
 * Initialize 2FA setup - generates secret
 */
export const setup2FA = async (req, res) => {
    try {
        const userId = req.auth?.userId;

        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Check if already has 2FA
        const existing = await prisma.twoFactorAuth.findUnique({
            where: { userId },
        });

        if (existing?.isEnabled) {
            return res.status(400).json({
                success: false,
                message: "2FA is already enabled for this account",
            });
        }

        const secret = generateSecret();

        // Create or update 2FA record
        await prisma.twoFactorAuth.upsert({
            where: { userId },
            create: {
                userId,
                secret,
                isEnabled: false,
            },
            update: {
                secret,
                isEnabled: false,
            },
        });

        // Get user email for QR code
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { email: true },
        });

        // Generate provisioning URI for authenticator apps
        const issuer = 'Accula';
        const otpAuthUrl = `otpauth://totp/${issuer}:${user?.email}?secret=${secret}&issuer=${issuer}`;

        res.json({
            success: true,
            message: "2FA setup initiated. Scan QR code with authenticator app.",
            data: {
                secret,
                otpAuthUrl,
                // In production, generate actual QR code image or use frontend library
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to setup 2FA");
    }
};

/**
 * Verify and enable 2FA
 */
export const verify2FA = async (req, res) => {
    try {
        const userId = req.auth?.userId;
        const { token } = req.body;

        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        if (!token || token.length !== 6) {
            return res.status(400).json({
                success: false,
                message: "Valid 6-digit token is required",
            });
        }

        const twoFA = await prisma.twoFactorAuth.findUnique({
            where: { userId },
        });

        if (!twoFA) {
            return res.status(400).json({
                success: false,
                message: "2FA setup not initiated. Please setup first.",
            });
        }

        // Verify token
        const isValid = verifyTOTP(twoFA.secret, token);

        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification code",
            });
        }

        // Generate backup codes
        const backupCodes = generateBackupCodes();

        await prisma.twoFactorAuth.update({
            where: { userId },
            data: {
                isEnabled: true,
                backupCodes,
                setupAt: new Date(),
            },
        });

        res.json({
            success: true,
            message: "2FA enabled successfully",
            data: {
                backupCodes,
                warning: "Save these backup codes securely. They will not be shown again.",
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to verify 2FA");
    }
};

/**
 * Validate 2FA token during login
 */
export const validate2FA = async (req, res) => {
    try {
        const { userId, token, backupCode } = req.body;

        if (!userId) {
            return res.status(400).json({
                success: false,
                message: "User ID is required",
            });
        }

        const twoFA = await prisma.twoFactorAuth.findUnique({
            where: { userId },
        });

        if (!twoFA || !twoFA.isEnabled) {
            return res.status(400).json({
                success: false,
                message: "2FA is not enabled for this account",
            });
        }

        let isValid = false;

        if (token) {
            // Verify TOTP token
            isValid = verifyTOTP(twoFA.secret, token);
        } else if (backupCode) {
            // Verify backup code
            const normalizedCode = backupCode.toUpperCase().replace(/\s/g, '');
            if (twoFA.backupCodes.includes(normalizedCode)) {
                isValid = true;

                // Remove used backup code
                const remainingCodes = twoFA.backupCodes.filter(c => c !== normalizedCode);
                await prisma.twoFactorAuth.update({
                    where: { userId },
                    data: {
                        backupCodes: remainingCodes,
                        usedBackupCodes: { push: normalizedCode },
                    },
                });
            }
        }

        if (!isValid) {
            // Log failed attempt
            await prisma.loginAttempt.create({
                data: {
                    userId,
                    email: '',
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('user-agent'),
                    success: false,
                    failReason: '2FA validation failed',
                },
            });

            return res.status(401).json({
                success: false,
                message: "Invalid verification code",
            });
        }

        // Update last used
        await prisma.twoFactorAuth.update({
            where: { userId },
            data: { lastUsedAt: new Date() },
        });

        res.json({
            success: true,
            message: "2FA validation successful",
        });
    } catch (err) {
        handleError(res, err, "Failed to validate 2FA");
    }
};

/**
 * Disable 2FA
 */
export const disable2FA = async (req, res) => {
    try {
        const userId = req.auth?.userId;
        const { token, password } = req.body;

        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const twoFA = await prisma.twoFactorAuth.findUnique({
            where: { userId },
        });

        if (!twoFA || !twoFA.isEnabled) {
            return res.status(400).json({
                success: false,
                message: "2FA is not enabled",
            });
        }

        // Verify current token
        if (!token || !verifyTOTP(twoFA.secret, token)) {
            return res.status(401).json({
                success: false,
                message: "Invalid verification code",
            });
        }

        await prisma.twoFactorAuth.update({
            where: { userId },
            data: {
                isEnabled: false,
                secret: generateSecret(), // Regenerate secret
                backupCodes: [],
                usedBackupCodes: [],
            },
        });

        res.json({
            success: true,
            message: "2FA disabled successfully",
        });
    } catch (err) {
        handleError(res, err, "Failed to disable 2FA");
    }
};

/**
 * Regenerate backup codes
 */
export const regenerateBackupCodes = async (req, res) => {
    try {
        const userId = req.auth?.userId;
        const { token } = req.body;

        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const twoFA = await prisma.twoFactorAuth.findUnique({
            where: { userId },
        });

        if (!twoFA || !twoFA.isEnabled) {
            return res.status(400).json({
                success: false,
                message: "2FA is not enabled",
            });
        }

        // Verify current token
        if (!token || !verifyTOTP(twoFA.secret, token)) {
            return res.status(401).json({
                success: false,
                message: "Invalid verification code",
            });
        }

        const backupCodes = generateBackupCodes();

        await prisma.twoFactorAuth.update({
            where: { userId },
            data: {
                backupCodes,
                usedBackupCodes: [],
            },
        });

        res.json({
            success: true,
            message: "Backup codes regenerated",
            data: {
                backupCodes,
                warning: "Save these backup codes securely. Old codes are now invalid.",
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to regenerate backup codes");
    }
};

/**
 * Get 2FA status
 */
export const get2FAStatus = async (req, res) => {
    try {
        const userId = req.auth?.userId;

        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const twoFA = await prisma.twoFactorAuth.findUnique({
            where: { userId },
            select: {
                isEnabled: true,
                setupAt: true,
                lastUsedAt: true,
                backupCodes: true,
            },
        });

        res.json({
            success: true,
            data: {
                isEnabled: twoFA?.isEnabled || false,
                setupAt: twoFA?.setupAt,
                lastUsedAt: twoFA?.lastUsedAt,
                remainingBackupCodes: twoFA?.backupCodes?.length || 0,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get 2FA status");
    }
};

export default {
    setup2FA,
    verify2FA,
    validate2FA,
    disable2FA,
    regenerateBackupCodes,
    get2FAStatus,
};
