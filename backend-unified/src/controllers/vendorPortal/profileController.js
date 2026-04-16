import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { hashPassword, comparePassword } from "../../common/utils/hashUtils.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";
import { notifyVendorProfileUpdated } from "../../services/notification/notificationEventEmitter.js";

const logger = createLogger("VendorProfile");


export const getVendorProfile = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;

        const vendor = await prisma.vendor.findUnique({
            where: { id: vendorPortalAccess.vendorId },
            select: {
                id: true,
                vendorCode: true,
                name: true,
                legalName: true,
                displayName: true,
                email: true,
                phone: true,
                alternatePhone: true,
                website: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                state: true,
                country: true,
                zipcode: true,
                gstin: true,
                pan: true,
                tan: true,
                msmeRegistered: true,
                msmeNumber: true,
                bankName: true,
                accountNumber: true,
                ifscCode: true,
                accountHolder: true,
                upiId: true,
                status: true,
                createdAt: true,
                profileImageUrl: true,
                whatsappEnabled: true,
            },
        });

        if (!vendor) {
            return res.status(404).json({ message: "Vendor not found" });
        }

        if (vendor.profileImageUrl) {
            vendor.profileImageUrl = await getPresignedUrl(vendor.profileImageUrl);
        }

        res.json({ profile: vendor });
    } catch (error) {
        logger.error("Error fetching vendor profile:", error);
        res.status(500).json({ message: "Failed to fetch profile" });
    }
};

/**
 * Update vendor contact information
 */
export const updateContactInfo = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { phone, alternatePhone, website } = req.body;

        const updatedVendor = await prisma.vendor.update({
            where: { id: vendorPortalAccess.vendorId },
            data: {
                phone: phone || undefined,
                alternatePhone: alternatePhone || undefined,
                website: website || undefined,
                whatsappEnabled: req.body.whatsappEnabled !== undefined ? req.body.whatsappEnabled : undefined,
            },
            select: {
                id: true,
                phone: true,
                alternatePhone: true,
                website: true,
                whatsappEnabled: true,
            },
        });

        // Trigger Internal Notification (Async)
        notifyVendorProfileUpdated({
            companyId: vendorPortalAccess.companyId,
            vendorName: vendorPortalAccess.vendorName || "Active Vendor",
            updatedFields: Object.keys(req.body).filter(k => req.body[k] !== undefined)
        }).catch(err => logger.error("Vendor profile update notification failed:", err));

        logger.info(`Vendor ${vendorPortalAccess.vendorId} updated contact info`);

        res.json({
            success: true,
            message: "Contact information updated",
            profile: updatedVendor,
        });
    } catch (error) {
        logger.error("Error updating contact info:", error);
        res.status(500).json({ message: "Failed to update contact information" });
    }
};

/**
 * Update vendor address
 */
export const updateAddress = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { addressLine1, addressLine2, city, state, country, zipcode } = req.body;

        const updatedVendor = await prisma.vendor.update({
            where: { id: vendorPortalAccess.vendorId },
            data: {
                addressLine1: addressLine1 || undefined,
                addressLine2: addressLine2 || undefined,
                city: city || undefined,
                state: state || undefined,
                country: country || undefined,
                zipcode: zipcode || undefined,
            },
            select: {
                id: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                state: true,
                country: true,
                zipcode: true,
            },
        });

        // Trigger Internal Notification (Async)
        notifyVendorProfileUpdated({
            companyId: vendorPortalAccess.companyId,
            vendorName: vendorPortalAccess.vendorName || "Active Vendor",
            updatedFields: ['address', 'city', 'state', 'zipcode'].filter(k => req.body[k] !== undefined)
        }).catch(err => logger.error("Vendor address update notification failed:", err));

        logger.info(`Vendor ${vendorPortalAccess.vendorId} updated address`);

        res.json({
            success: true,
            message: "Address updated",
            profile: updatedVendor,
        });
    } catch (error) {
        logger.error("Error updating address:", error);
        res.status(500).json({ message: "Failed to update address" });
    }
};

/**
 * Update vendor tax information (GST, PAN, etc.)
 */
export const updateTaxInfo = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { gstin, pan, tan, msmeRegistered, msmeNumber } = req.body;

        // Validate GSTIN format if provided
        if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
            return res.status(400).json({ message: "Invalid GSTIN format" });
        }

        // Validate PAN format if provided
        if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan)) {
            return res.status(400).json({ message: "Invalid PAN format" });
        }

        const updatedVendor = await prisma.vendor.update({
            where: { id: vendorPortalAccess.vendorId },
            data: {
                gstin: gstin || undefined,
                pan: pan || undefined,
                tan: tan || undefined,
                msmeRegistered: msmeRegistered !== undefined ? msmeRegistered : undefined,
                msmeNumber: msmeNumber || undefined,
            },
            select: {
                id: true,
                gstin: true,
                pan: true,
                tan: true,
                msmeRegistered: true,
                msmeNumber: true,
            },
        });

        // Trigger Internal Notification (Async)
        notifyVendorProfileUpdated({
            companyId: vendorPortalAccess.companyId,
            vendorName: vendorPortalAccess.vendorName || "Active Vendor",
            updatedFields: ['gstin', 'pan', 'tan', 'msmeRegistered', 'msmeNumber'].filter(k => req.body[k] !== undefined)
        }).catch(err => logger.error("Vendor tax info update notification failed:", err));

        logger.info(`Vendor ${vendorPortalAccess.vendorId} updated tax info`);

        res.json({
            success: true,
            message: "Tax information updated",
            profile: updatedVendor,
        });
    } catch (error) {
        logger.error("Error updating tax info:", error);
        res.status(500).json({ message: "Failed to update tax information" });
    }
};

/**
 * Update vendor banking information
 */
export const updateBankingInfo = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { bankName, accountNumber, ifscCode, accountHolder, upiId } = req.body;

        const updatedVendor = await prisma.vendor.update({
            where: { id: vendorPortalAccess.vendorId },
            data: {
                bankName: bankName || undefined,
                accountNumber: accountNumber || undefined,
                ifscCode: ifscCode || undefined,
                accountHolder: accountHolder || undefined,
                upiId: upiId || undefined,
            },
            select: {
                id: true,
                bankName: true,
                accountNumber: true,
                ifscCode: true,
                accountHolder: true,
                upiId: true,
            },
        });

        // Trigger Internal Notification (Async)
        notifyVendorProfileUpdated({
            companyId: vendorPortalAccess.companyId,
            vendorName: vendorPortalAccess.vendorName || "Active Vendor",
            updatedFields: ['bankName', 'accountNumber', 'ifscCode', 'accountHolder', 'upiId'].filter(k => req.body[k] !== undefined)
        }).catch(err => logger.error("Vendor banking info update notification failed:", err));

        logger.info(`Vendor ${vendorPortalAccess.vendorId} updated banking info`);

        res.json({
            success: true,
            message: "Banking information updated",
            profile: updatedVendor,
        });
    } catch (error) {
        logger.error("Error updating banking info:", error);
        res.status(500).json({ message: "Failed to update banking information" });
    }
};

/**
 * Change portal password
 */
export const changePassword = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { currentPassword, newPassword, confirmPassword } = req.body;

        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.status(400).json({ message: "All password fields are required" });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({ message: "New passwords do not match" });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters" });
        }

        // Get current password hash
        const portalAccess = await prisma.vendorPortalAccess.findUnique({
            where: { id: vendorPortalAccess.id },
        });

        if (!portalAccess) {
            return res.status(404).json({ message: "Portal access not found" });
        }

        // Verify current password
        const isValid = await comparePassword(currentPassword, portalAccess.passwordHash);
        if (!isValid) {
            return res.status(401).json({ message: "Current password is incorrect" });
        }

        // Hash and update new password
        const newPasswordHash = await hashPassword(newPassword);
        await prisma.vendorPortalAccess.update({
            where: { id: vendorPortalAccess.id },
            data: { passwordHash: newPasswordHash },
        });

        logger.info(`Vendor ${vendorPortalAccess.vendorId} changed password`);

        res.json({
            success: true,
            message: "Password changed successfully",
        });
    } catch (error) {
        logger.error("Error changing password:", error);
        res.status(500).json({ message: "Failed to change password" });
    }
};
