import prisma from "../../utils/prisma.js";
import { userToken } from "../../common/utils/jwtUtils.js";
import { hashPassword, comparePassword } from "../../common/utils/hashUtils.js";
import { createLogger } from "../../common/middleware/logger.js";
import { logAuditEvent } from "../../common/middleware/auditMiddleware.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";
import crypto from "crypto";
import transporter from "../../config/admin/email.js";
import { passwordResetRequestTemplate, passwordResetSuccessTemplate } from "../../templates/auth/passwordResetTemplates.js";
import { createNotification } from "../../services/notification/notificationService.js";

const logger = createLogger("user-controller");


/**
 * Helper to sanitize user object (remove sensitive fields)
 */
const sanitizeUser = (user) => {
  if (!user) return null;
  const { password, ...safeUser } = user;
  return safeUser;
};

/**
 * Generate secure random token for password reset
 */
const generateResetToken = () => crypto.randomBytes(32).toString('hex');

export const registerUser = async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const userExists = await prisma.user.findUnique({ where: { email } });
    if (userExists) {
      return res.status(400).json({ success: false, message: "User already exists" });
    }

    // Hash password before saving
    const hashed = await hashPassword(password);

    const user = await prisma.user.create({
      data: { name, email, password: hashed },
    });

    const { accessToken, refreshToken } = userToken(user);

    // Log registration event
    await logAuditEvent({
      req,
      action: 'register',
      resource: 'auth',
      resourceId: user.id,
      status: 'success',
      metadata: { email: user.email, name: user.name }
    });

    logger.info("User registered successfully", { userId: user.id, email: user.email });

    res.status(201).json({
      success: true,
      message: "Registration successful",
      accessToken,
      refreshToken,
      user: sanitizeUser(user)
    });
  } catch (err) {
    logger.error("Registration failed", { email, error: err.message });
    res.status(500).json({ success: false, message: err.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }

    const { accessToken, refreshToken } = userToken(user);

    // Log login event
    await logAuditEvent({
      req,
      action: 'login',
      resource: 'auth',
      resourceId: user.id,
      status: 'success',
      metadata: { email: user.email, companyId: user.activeCompanyId }
    });

    logger.info("User logged in", { userId: user.id, email: user.email });

    // Create login notification if user has an active company
    if (user.activeCompanyId) {
      try {
        const userAgent = req.headers['user-agent'] || 'Unknown Device';
        const ipAddress = req.ip || req.connection?.remoteAddress || 'Unknown IP';

        await createNotification({
          companyId: user.activeCompanyId,
          userId: user.id,
          type: 'SECURITY_LOGIN_NEW_DEVICE',
          title: 'New Login Detected',
          message: `You logged in from ${userAgent.includes('Mobile') ? 'a mobile device' : 'a browser'}`,
          actionUrl: '/settings/security',
          actionLabel: 'Review Activity',
          data: { device: userAgent, ipAddress }
        });
      } catch (notifError) {
        logger.error('Failed to create login notification:', notifError);
        // Don't block login on notification failure
      }
    }

    if (user.profileImageUrl) {
      user.profileImageUrl = await getPresignedUrl(user.profileImageUrl);
    }

    res.json({
      success: true,
      accessToken,
      refreshToken,
      user: sanitizeUser(user)
    });
  } catch (err) {
    // Log failed login attempt
    await logAuditEvent({
      req,
      action: 'login',
      resource: 'auth',
      status: 'failed',
      metadata: { email: req.body?.email, reason: 'error' }
    });
    logger.error("Login failed", { error: err.message });
    res.status(500).json({ success: false, message: err.message });
  }
};


export const getProfile = async (req, res) => {
  try {
    const userId = req.auth?.userId || req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authenticated" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { activeCompany: true },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (user.activeCompany?.logoUrl) {
      user.activeCompany.logoUrl = await getPresignedUrl(user.activeCompany.logoUrl);
    }

    if (user.profileImageUrl) {
      user.profileImageUrl = await getPresignedUrl(user.profileImageUrl);
    }

    res.json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    logger.error("Get profile failed", { error: err.message });
    res.status(500).json({ success: false, message: err.message });
  }
};


export const checkAuth = async (req, res) => {
  try {
    const userId = req.auth?.userId || req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authenticated" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { activeCompany: true },
    });

    if (user.activeCompany?.logoUrl) {
      user.activeCompany.logoUrl = await getPresignedUrl(user.activeCompany.logoUrl);
    }

    if (user.profileImageUrl) {
      user.profileImageUrl = await getPresignedUrl(user.profileImageUrl);
    }

    res.status(200).json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    logger.error("Auth check failed", { error: err.message });
    res.status(500).json({ success: false, message: "Internal server error" });
  }
}


export const logoutUser = async (req, res) => {
  try {
    // Log logout event
    await logAuditEvent({
      req,
      action: 'logout',
      resource: 'auth',
      resourceId: req.auth?.userId,
      status: 'success'
    });

    // remove token cookie
    res.clearCookie("token", { httpOnly: true, secure: true, sameSite: 'strict' });
    res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (err) {
    logger.error("Logout failed", { error: err.message });
    res.status(500).json({ success: false, message: "Logout failed" });
  }
};

// ==================== PASSWORD RESET FUNCTIONS ====================

/**
 * Request password reset - sends email with reset link
 * Security: Returns success even for non-existent emails to prevent enumeration
 */
export const requestPasswordReset = async (req, res) => {
  const { email } = req.body;

  try {
    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    // Always return success to prevent email enumeration attacks
    if (!user) {
      logger.info("Password reset requested for non-existent email", { email: normalizedEmail });
      return res.status(200).json({
        success: true,
        message: "If an account exists with this email, you will receive a password reset link."
      });
    }

    // Invalidate existing tokens for this user
    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id, used: false },
      data: { used: true }
    });

    // Generate new token with 1 hour expiry
    const token = generateResetToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: { token, userId: user.id, expiresAt }
    });

    // Generate reset link
    const frontendUrl = process.env.FRONTEND_URL;
    const resetLink = `${frontendUrl}/reset-password?token=${token}`;

    // Send email using template
    const emailHtml = passwordResetRequestTemplate({
      userName: user.name,
      resetLink,
      companyName: 'Accula'
    });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: "Reset Your Password - Accula",
      html: emailHtml
    });

    logger.info("Password reset email sent", { userId: user.id, email: user.email });

    res.status(200).json({
      success: true,
      message: "If an account exists with this email, you will receive a password reset link."
    });

  } catch (err) {
    logger.error("Password reset request failed", { email, error: err.message });
    res.status(500).json({ success: false, message: "Failed to process password reset request" });
  }
};

/**
 * Verify reset token is valid
 */
export const verifyResetToken = async (req, res) => {
  const { token } = req.params;

  try {
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token },
      include: { user: { select: { id: true, email: true, name: true } } }
    });

    if (!resetToken) {
      return res.status(400).json({ success: false, message: "Invalid or expired reset link" });
    }

    if (resetToken.used) {
      return res.status(400).json({ success: false, message: "This reset link has already been used" });
    }

    if (new Date() > resetToken.expiresAt) {
      return res.status(400).json({ success: false, message: "This reset link has expired" });
    }

    res.status(200).json({
      success: true,
      message: "Token is valid",
      user: { email: resetToken.user.email, name: resetToken.user.name }
    });

  } catch (err) {
    logger.error("Token verification failed", { error: err.message });
    res.status(500).json({ success: false, message: "Failed to verify reset token" });
  }
};

/**
 * Reset password with token
 */
export const resetPassword = async (req, res) => {
  const { token, password } = req.body;

  try {
    if (!token || !password) {
      return res.status(400).json({ success: false, message: "Token and password are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters long" });
    }

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token },
      include: { user: true }
    });

    if (!resetToken) {
      return res.status(400).json({ success: false, message: "Invalid or expired reset link" });
    }

    if (resetToken.used) {
      return res.status(400).json({ success: false, message: "This reset link has already been used" });
    }

    if (new Date() > resetToken.expiresAt) {
      return res.status(400).json({ success: false, message: "This reset link has expired" });
    }

    // Hash new password and update in transaction
    const hashedPassword = await hashPassword(password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetToken.userId },
        data: { password: hashedPassword }
      }),
      prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { used: true }
      })
    ]);

    logger.info("Password reset successful", { userId: resetToken.userId });

    // Send confirmation email
    try {
      const confirmationHtml = passwordResetSuccessTemplate({
        userName: resetToken.user.name,
        companyName: 'Accula'
      });

      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: resetToken.user.email,
        subject: "Password Changed Successfully - Accula",
        html: confirmationHtml
      });
    } catch (emailErr) {
      logger.warn("Failed to send password change confirmation email", { error: emailErr.message });
    }

    res.status(200).json({ success: true, message: "Password has been reset successfully" });

  } catch (err) {
    logger.error("Password reset failed", { error: err.message });
    res.status(500).json({ success: false, message: "Failed to reset password" });
  }
};
