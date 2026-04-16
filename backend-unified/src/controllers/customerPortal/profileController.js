import prisma from "../../utils/prisma.js";
import { hashPassword, comparePassword } from "../../common/utils/hashUtils.js";
import { createLogger } from "../../common/middleware/logger.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";
import { notifyCustomerProfileUpdated } from "../../services/notification/notificationEventEmitter.js";

const logger = createLogger("customerPortalProfile");

/**
 * Get full customer profile
 */
export const getCustomerProfile = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId },
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                address: true,
                city: true,
                state: true,
                pincode: true,
                country: true,
                gstin: true,
                pan: true,
                tradeName: true,
                createdAt: true,
                profileImageUrl: true,
                whatsappEnabled: true
            }
        });

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found"
            });
        }

        // Get portal access info
        const portalAccess = await prisma.customerPortalAccess.findFirst({
            where: { customerId, companyId },
            select: {
                email: true,
                lastLoginAt: true,
                loginCount: true,
                language: true,
                timezone: true
            }
        });

        if (customer.profileImageUrl) {
            customer.profileImageUrl = await getPresignedUrl(customer.profileImageUrl);
        }

        res.json({
            success: true,
            profile: {
                ...customer,
                portalEmail: portalAccess?.email,
                lastLoginAt: portalAccess?.lastLoginAt,
                loginCount: portalAccess?.loginCount,
                language: portalAccess?.language,
                timezone: portalAccess?.timezone
            }
        });
    } catch (error) {
        logger.error("Get customer profile error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch profile",
            error: error.message
        });
    }
};

/**
 * Update contact info
 */
export const updateContactInfo = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { phone, email } = req.body;

        const customer = await prisma.customer.update({
            where: { id: customerId },
            data: {
                phone: phone || undefined,
                email: email || undefined
            }
        });

        // Trigger Internal Notification (Async)
        notifyCustomerProfileUpdated({
            companyId,
            customerName: customer.name,
            updatedFields: Object.keys(req.body).filter(k => req.body[k] !== undefined)
        }).catch(err => logger.error("Profile update notification failed:", err));

        res.json({
            success: true,
            message: "Contact info updated successfully",
            data: { customer }
        });
    } catch (error) {
        logger.error("Update contact error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update contact info",
            error: error.message
        });
    }
};

/**
 * Update address
 */
export const updateAddress = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { address, city, state, pincode, country } = req.body;

        const customer = await prisma.customer.update({
            where: { id: customerId },
            data: {
                address: address || undefined,
                city: city || undefined,
                state: state || undefined,
                pincode: pincode || undefined,
                country: country || undefined
            }
        });

        // Trigger Internal Notification (Async)
        notifyCustomerProfileUpdated({
            companyId,
            customerName: customer.name,
            updatedFields: ['address', 'city', 'state', 'pincode', 'country'].filter(k => req.body[k] !== undefined)
        }).catch(err => logger.error("Address update notification failed:", err));

        res.json({
            success: true,
            message: "Address updated successfully",
            data: { customer }
        });
    } catch (error) {
        logger.error("Update address error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update address",
            error: error.message
        });
    }
};

/**
 * Change password
 */
export const changePassword = async (req, res) => {
    try {
        const { customerId, companyId, portalAccessId } = req.portalAuth;
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Current and new passwords are required"
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters"
            });
        }

        // Get current portal access
        const portalAccess = await prisma.customerPortalAccess.findFirst({
            where: { id: portalAccessId }
        });

        if (!portalAccess) {
            return res.status(404).json({
                success: false,
                message: "Portal access not found"
            });
        }

        // Verify current password
        const isValid = await comparePassword(currentPassword, portalAccess.passwordHash);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: "Current password is incorrect"
            });
        }

        // Hash new password
        const hashedPassword = await hashPassword(newPassword);

        // Update password
        await prisma.customerPortalAccess.update({
            where: { id: portalAccessId },
            data: { passwordHash: hashedPassword }
        });

        res.json({
            success: true,
            message: "Password changed successfully"
        });
    } catch (error) {
        logger.error("Change password error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to change password",
            error: error.message
        });
    }
};

/**
 * Update preferences
 */
export const updatePreferences = async (req, res) => {
    try {
        const { portalAccessId } = req.portalAuth;
        const { language, timezone } = req.body;

        await prisma.customerPortalAccess.update({
            where: { id: portalAccessId },
            data: {
                language: language || undefined,
                timezone: timezone || undefined
            }
        });

        // Update Customer model for WhatsApp preference
        if (req.body.whatsappEnabled !== undefined) {
            await prisma.customer.update({
                where: { id: req.portalAuth.customerId },
                data: { whatsappEnabled: req.body.whatsappEnabled }
            });
        }

        res.json({
            success: true,
            message: "Preferences updated successfully"
        });
    } catch (error) {
        logger.error("Update preferences error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update preferences",
            error: error.message
        });
    }
};
