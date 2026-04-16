/**
 * Payment Settings Controller
 * Handles notification settings and vendor payment restrictions
 */

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("paymentSettings");

/**
 * Get payment settings for company
 */
export const getPaymentSettings = async (req, res) => {
    try {
        const { companyId } = req.auth;

        // Get or create automation config
        let config = await prisma.paymentAutomationConfig.findUnique({
            where: { companyId }
        });

        if (!config) {
            // Create default config
            config = await prisma.paymentAutomationConfig.create({
                data: {
                    companyId,
                    autoApproveEnabled: true,
                    autoApproveMaxAmount: 50000,
                    maxPayoutsPerDay: 100,
                    notifyOnPayoutSuccess: true,
                    notifyOnPayoutFailure: true,
                    notifyVendorOnSuccess: true,
                    notifyVendorOnFailure: true,
                    alertEmails: []
                }
            });
        }

        // Get company details for the email
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { email: true }
        });

        res.json({
            success: true,
            settings: {
                companyId: config.companyId,
                notifications: {
                    emailOnSuccess: config.notifyOnPayoutSuccess,
                    emailOnFailure: config.notifyOnPayoutFailure,
                    emailRecipients: config.alertEmails || [],
                    notifyVendorOnSuccess: config.notifyVendorOnSuccess,
                    notifyVendorOnFailure: config.notifyVendorOnFailure,
                    companyEmail: company?.email || null
                },
                automation: {
                    autoApproveEnabled: config.autoApproveEnabled,
                    autoApproveMaxAmount: config.autoApproveMaxAmount,
                    maxPayoutsPerDay: config.maxPayoutsPerDay
                }
            }
        });

    } catch (error) {
        logger.error("Get payment settings error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Update payment settings
 */
export const updatePaymentSettings = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { emailOnSuccess, emailOnFailure, emailRecipients, notifyVendorOnSuccess, notifyVendorOnFailure } = req.body;

        const config = await prisma.paymentAutomationConfig.upsert({
            where: { companyId },
            create: {
                companyId,
                notifyOnPayoutSuccess: emailOnSuccess ?? true,
                notifyOnPayoutFailure: emailOnFailure ?? true,
                notifyVendorOnSuccess: notifyVendorOnSuccess ?? true,
                notifyVendorOnFailure: notifyVendorOnFailure ?? true,
                alertEmails: emailRecipients || [],
            },
            update: {
                notifyOnPayoutSuccess: emailOnSuccess,
                notifyOnPayoutFailure: emailOnFailure,
                notifyVendorOnSuccess: notifyVendorOnSuccess,
                notifyVendorOnFailure: notifyVendorOnFailure,
                alertEmails: emailRecipients || [],
            }
        });

        res.json({
            success: true,
            message: "Settings updated successfully",
            settings: config
        });

    } catch (error) {
        logger.error("Update payment settings error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Get all vendors with their payment restrictions
 */
export const getAllVendorRestrictions = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const vendors = await prisma.vendor.findMany({
            where: { companyId },
            select: {
                id: true,
                name: true,
                vendorCode: true,
                email: true,
                restrictions: {
                    select: {
                        allowedMethods: true,
                        maxPaymentAmount: true,
                        requireApprovalAbove: true,
                        notes: true
                    }
                }
            },
            orderBy: { name: 'asc' }
        });

        // Ensure defaults if no restriction record exists
        const vendorsWithRestrictions = vendors.map(v => ({
            id: v.id,
            name: v.name,
            vendorCode: v.vendorCode,
            email: v.email,
            restrictions: v.restrictions || {
                allowedMethods: [],
                maxPaymentAmount: null,
                requireApprovalAbove: null,
                notes: ''
            }
        }));

        res.json({
            success: true,
            vendors: vendorsWithRestrictions
        });

    } catch (error) {
        logger.error("Get vendor restrictions error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Update vendor payment restrictions
 */
export const updateVendorRestrictions = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { vendorId } = req.params;
        const { allowedMethods, maxPaymentAmount, requireApprovalAbove, notes } = req.body;

        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId }
        });

        if (!vendor) {
            return res.status(404).json({ success: false, message: "Vendor not found" });
        }

        const restriction = await prisma.vendorPaymentRestriction.upsert({
            where: { vendorId },
            create: {
                vendorId,
                companyId,
                allowedMethods: allowedMethods || [],
                maxPaymentAmount: maxPaymentAmount ? parseFloat(maxPaymentAmount) : null,
                requireApprovalAbove: requireApprovalAbove ? parseFloat(requireApprovalAbove) : null,
                notes: notes || ''
            },
            update: {
                allowedMethods: allowedMethods || [],
                maxPaymentAmount: maxPaymentAmount ? parseFloat(maxPaymentAmount) : null,
                requireApprovalAbove: requireApprovalAbove ? parseFloat(requireApprovalAbove) : null,
                notes: notes || ''
            }
        });

        res.json({
            success: true,
            message: "Vendor restrictions updated successfully",
            vendor: {
                id: vendor.id,
                name: vendor.name,
                restrictions: restriction
            }
        });

    } catch (error) {
        logger.error("Update vendor restrictions error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};
