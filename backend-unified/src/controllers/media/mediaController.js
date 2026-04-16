// controllers/media/mediaController.js - Media Upload Controller
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import {
    uploadProfileImage,
    uploadCompanyLogo,
    uploadCompanyBanner,
    deleteMedia,
    validateImage,
} from "../../utils/media/mediaUploadService.js";

const logger = createLogger("mediaController");

/**
 * Upload company logo
 */
export const uploadCompanyLogoHandler = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        // Validate
        const validation = validateImage(file);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.errors.join(', ') });
        }

        // Get current logo URL to delete later
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { logoUrl: true }
        });

        // Upload new logo
        const result = await uploadCompanyLogo(file, companyId);

        // Update company record
        await prisma.company.update({
            where: { id: companyId },
            data: { logoUrl: result.url }
        });

        // Delete old logo if exists
        if (company?.logoUrl) {
            await deleteMedia(company.logoUrl);
        }

        logger.info(`Company logo updated: ${companyId}`);

        res.json({
            success: true,
            message: "Logo uploaded successfully",
            logoUrl: result.url
        });
    } catch (error) {
        logger.error("Upload company logo error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Upload company banner
 */
export const uploadCompanyBannerHandler = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        // Validate
        const validation = validateImage(file);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.errors.join(', ') });
        }

        // Get current banner URL to delete later
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { bannerUrl: true }
        });

        // Upload new banner
        const result = await uploadCompanyBanner(file, companyId);

        // Update company record
        await prisma.company.update({
            where: { id: companyId },
            data: { bannerUrl: result.url }
        });

        // Delete old banner if exists
        if (company?.bannerUrl) {
            await deleteMedia(company.bannerUrl);
        }

        logger.info(`Company banner updated: ${companyId}`);

        res.json({
            success: true,
            message: "Banner uploaded successfully",
            bannerUrl: result.url
        });
    } catch (error) {
        logger.error("Upload company banner error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Upload vendor profile image
 */
export const uploadVendorImage = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id: vendorId } = req.params;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        // Verify vendor belongs to company
        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId }
        });

        if (!vendor) {
            return res.status(404).json({ success: false, message: "Vendor not found" });
        }

        // Upload image
        const result = await uploadProfileImage(file, companyId, 'vendors', vendorId);

        // Delete old image if exists
        if (vendor.profileImageUrl) {
            await deleteMedia(vendor.profileImageUrl);
        }

        // Update vendor record
        await prisma.vendor.update({
            where: { id: vendorId },
            data: { profileImageUrl: result.url }
        });

        logger.info(`Vendor image updated: ${vendorId}`);

        res.json({
            success: true,
            message: "Image uploaded successfully",
            profileImageUrl: result.url
        });
    } catch (error) {
        logger.error("Upload vendor image error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Upload customer profile image
 */
export const uploadCustomerImage = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id: customerId } = req.params;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        // Verify customer belongs to company
        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId }
        });

        if (!customer) {
            return res.status(404).json({ success: false, message: "Customer not found" });
        }

        // Upload image
        const result = await uploadProfileImage(file, companyId, 'customers', customerId);

        // Delete old image if exists
        if (customer.profileImageUrl) {
            await deleteMedia(customer.profileImageUrl);
        }

        // Update customer record
        await prisma.customer.update({
            where: { id: customerId },
            data: { profileImageUrl: result.url }
        });

        logger.info(`Customer image updated: ${customerId}`);

        res.json({
            success: true,
            message: "Image uploaded successfully",
            profileImageUrl: result.url
        });
    } catch (error) {
        logger.error("Upload customer image error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Upload employee profile image
 */
export const uploadEmployeeImage = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id: employeeId } = req.params;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        // Verify employee belongs to company
        const employee = await prisma.employee.findFirst({
            where: { id: employeeId, companyId }
        });

        if (!employee) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }

        // Upload image
        const result = await uploadProfileImage(file, companyId, 'employees', employeeId);

        // Delete old image if exists
        if (employee.profileImageUrl) {
            await deleteMedia(employee.profileImageUrl);
        }

        // Update employee record
        await prisma.employee.update({
            where: { id: employeeId },
            data: { profileImageUrl: result.url }
        });

        logger.info(`Employee image updated: ${employeeId}`);

        res.json({
            success: true,
            message: "Image uploaded successfully",
            profileImageUrl: result.url
        });
    } catch (error) {
        logger.error("Upload employee image error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Delete media by URL
 */
export const deleteMediaHandler = async (req, res) => {
    try {
        const { url } = req.body;

        if (!url) {
            return res.status(400).json({ success: false, message: "URL is required" });
        }

        const result = await deleteMedia(url);

        res.json(result);
    } catch (error) {
        logger.error("Delete media error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Vendor Portal: Upload own profile image
 */
export const uploadVendorPortalImage = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAccess;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        // Get current image
        const vendor = await prisma.vendor.findUnique({
            where: { id: vendorId },
            select: { profileImageUrl: true }
        });

        // Upload image
        const result = await uploadProfileImage(file, companyId, 'vendors', vendorId);

        // Delete old image if exists
        if (vendor?.profileImageUrl) {
            await deleteMedia(vendor.profileImageUrl);
        }

        // Update vendor record
        await prisma.vendor.update({
            where: { id: vendorId },
            data: { profileImageUrl: result.url }
        });

        logger.info(`Vendor portal image updated: ${vendorId}`);

        res.json({
            success: true,
            message: "Profile image uploaded successfully",
            profileImageUrl: result.url
        });
    } catch (error) {
        logger.error("Upload vendor portal image error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Customer Portal: Upload own profile image
 */
export const uploadCustomerPortalImage = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        // Get current image
        const customer = await prisma.customer.findUnique({
            where: { id: customerId },
            select: { profileImageUrl: true }
        });

        // Upload image
        const result = await uploadProfileImage(file, companyId, 'customers', customerId);

        // Delete old image if exists
        if (customer?.profileImageUrl) {
            await deleteMedia(customer.profileImageUrl);
        }

        // Update customer record
        await prisma.customer.update({
            where: { id: customerId },
            data: { profileImageUrl: result.url }
        });

        logger.info(`Customer portal image updated: ${customerId}`);

        res.json({
            success: true,
            message: "Profile image uploaded successfully",
            profileImageUrl: result.url
        });
    } catch (error) {
        logger.error("Upload customer portal image error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};
