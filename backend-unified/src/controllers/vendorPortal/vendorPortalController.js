import prisma from "../../utils/prisma.js";
import { generateVendorStatementPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { createLogger } from "../../common/middleware/logger.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";
import { hashPassword, comparePassword } from "../../common/utils/hashUtils.js";
import { generateVendorPortalToken } from "../../common/utils/jwtUtils.js";
import { notifyNewDeviceLogin } from "../../services/notification/notificationEventEmitter.js";
import jwt from "jsonwebtoken";

const logger = createLogger("vendor-portal-controller");
const SESSION_EXPIRY_DAYS = 30;

// ============================================
// ADMIN ENDPOINTS (Company manages vendor portal access)
// ============================================

export const createVendorPortalAccess = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { vendorId, email, password } = req.body;

        if (!companyId || !vendorId || !email || !password) {
            return res.status(400).json({ success: false, message: "Vendor ID, email, and password are required" });
        }

        // Verify vendor belongs to company
        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId }
        });

        if (!vendor) {
            return res.status(404).json({ success: false, message: "Vendor not found" });
        }

        // Check if portal access already exists
        const existing = await prisma.vendorPortalAccess.findFirst({
            where: { vendorId, companyId }
        });

        if (existing) {
            return res.status(400).json({ success: false, message: "Portal access already exists for this vendor" });
        }

        // Hash password
        const passwordHash = await hashPassword(password);

        const portalAccess = await prisma.vendorPortalAccess.create({
            data: {
                vendorId,
                companyId,
                email: email.toLowerCase(),
                passwordHash,
                isActive: true
            },
            include: {
                vendor: { select: { id: true, name: true, vendorCode: true } }
            }
        });

        res.status(201).json({
            success: true,
            message: "Portal access created",
            portalAccess: {
                id: portalAccess.id,
                email: portalAccess.email,
                isActive: portalAccess.isActive,
                vendor: portalAccess.vendor
            }
        });
    } catch (err) {
        logger.error("createVendorPortalAccess error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getAllVendorPortalAccesses = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const portalAccesses = await prisma.vendorPortalAccess.findMany({
            where: { companyId },
            include: {
                vendor: { select: { id: true, name: true, vendorCode: true, email: true, phone: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json({ success: true, portalAccesses });
    } catch (err) {
        logger.error("getAllVendorPortalAccesses error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const toggleVendorPortalAccess = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const portalAccess = await prisma.vendorPortalAccess.findFirst({
            where: { id, companyId }
        });

        if (!portalAccess) {
            return res.status(404).json({ success: false, message: "Portal access not found" });
        }

        const updated = await prisma.vendorPortalAccess.update({
            where: { id },
            data: { isActive: !portalAccess.isActive },
            include: {
                vendor: { select: { id: true, name: true } }
            }
        });

        res.json({
            success: true,
            message: updated.isActive ? "Portal access enabled" : "Portal access disabled",
            portalAccess: updated
        });
    } catch (err) {
        logger.error("toggleVendorPortalAccess error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const deleteVendorPortalAccess = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const portalAccess = await prisma.vendorPortalAccess.findFirst({
            where: { id, companyId }
        });

        if (!portalAccess) {
            return res.status(404).json({ success: false, message: "Portal access not found" });
        }

        await prisma.vendorPortalAccess.delete({ where: { id } });

        res.json({ success: true, message: "Portal access deleted" });
    } catch (err) {
        logger.error("deleteVendorPortalAccess error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


// ============================================
// AUTH ENDPOINTS (Vendor login/logout)
// ============================================

export const vendorPortalLogin = async (req, res) => {
    try {
        const { companyId, email, password } = req.body;

        if (!companyId || !email || !password) {
            return res.status(400).json({ success: false, message: "Company ID, email, and password are required" });
        }

        // Find portal access
        const portalAccess = await prisma.vendorPortalAccess.findFirst({
            where: {
                email: email.toLowerCase(),
                companyId,
                isActive: true
            },
            include: {
                vendor: { select: { id: true, name: true, vendorCode: true, profileImageUrl: true } },
                company: { select: { id: true, name: true, logoUrl: true } }
            }
        });

        if (!portalAccess) {
            return res.status(401).json({ success: false, message: "Invalid credentials or access disabled" });
        }

        // Verify password
        const isMatch = await comparePassword(password, portalAccess.passwordHash);

        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Invalid credentials" });
        }

        // Generate tokens
        const { accessToken, refreshToken } = generateVendorPortalToken({
            vendorId: portalAccess.vendorId,
            companyId: portalAccess.companyId,
            role: portalAccess.role
        });

        // Create session
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

        await prisma.vendorPortalSession.create({
            data: {
                portalAccessId: portalAccess.id,
                token: accessToken,
                userAgent: req.headers['user-agent'],
                ipAddress: req.ip,
                expiresAt
            }
        });

        // Update last login
        await prisma.vendorPortalAccess.update({
            where: { id: portalAccess.id },
            data: {
                lastLoginAt: new Date(),
                loginCount: { increment: 1 }
            }
        });

        // Trigger Security Notification (Async)
        notifyNewDeviceLogin({
            companyId: portalAccess.companyId,
            userId: null, // Vendor portal uses portalAccessId/vendorId
            employeeId: null,
            device: req.headers['user-agent'] || 'Unknown Device',
            ipAddress: req.ip,
            // Add extra info to target the right user in notificationService if needed
            data: { portalAccessId: portalAccess.id, vendorId: portalAccess.vendorId, type: 'VENDOR_PORTAL' }
        }).catch(err => logger.error("Vendor login notification failed:", err));

        if (portalAccess.company?.logoUrl) {
            portalAccess.company.logoUrl = await getPresignedUrl(portalAccess.company.logoUrl);
        }

        if (portalAccess.vendor?.profileImageUrl) {
            portalAccess.vendor.profileImageUrl = await getPresignedUrl(portalAccess.vendor.profileImageUrl);
        }

        res.json({
            success: true,
            accessToken,
            refreshToken,
            expiresAt,
            vendor: portalAccess.vendor,
            company: portalAccess.company
        });
    } catch (err) {
        logger.error("vendorPortalLogin error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const vendorPortalLogout = async (req, res) => {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.replace('Bearer ', '');
            await prisma.vendorPortalSession.deleteMany({ where: { token } });
        }

        res.json({ success: true, message: "Logged out successfully" });
    } catch (err) {
        logger.error("vendorPortalLogout error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


// ============================================
// VENDOR-FACING ENDPOINTS
// ============================================

export const getVendorPortalProfile = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;

        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId },
            select: {
                id: true,
                vendorCode: true,
                name: true,
                legalName: true,
                profileImageUrl: true,
                email: true,
                phone: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                state: true,
                country: true,
                zipcode: true,
                gstin: true,
                pan: true,
                bankName: true,
                accountNumber: true,
                ifscCode: true
            }
        });

        if (!vendor) {
            return res.status(404).json({ success: false, message: "Vendor not found" });
        }

        const company = await prisma.company.findFirst({
            where: { id: companyId },
            select: { id: true, name: true, logoUrl: true, email: true, phone: true }
        });

        if (company?.logoUrl) {
            company.logoUrl = await getPresignedUrl(company.logoUrl);
        }

        if (vendor?.profileImageUrl) {
            vendor.profileImageUrl = await getPresignedUrl(vendor.profileImageUrl);
        }

        res.json({ success: true, vendor, company });
    } catch (err) {
        logger.error("getVendorPortalProfile error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getVendorPortalDashboard = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;

        const [metrics, vendor] = await Promise.all([
            ReportingEngine.getVendorDashboardMetrics(companyId, vendorId),
            prisma.vendor.findFirst({
                where: { id: vendorId, companyId },
                select: { name: true }
            })
        ]);

        res.json({
            success: true,
            dashboard: {
                vendorName: vendor?.name,
                totalPOAmount: metrics.summary.totalPOValue,
                poCount: metrics.summary.totalPOs,
                pendingPOAmount: metrics.summary.pendingPOValue,
                pendingPOCount: metrics.summary.pendingPOs,
                awaitingBillsCount: metrics.summary.awaitingBillsCount || 0,
                totalTransactionAmount: metrics.summary.totalPayments + metrics.summary.pendingPayments,
                transactionCount: metrics.summary.totalPOs, // Use PO count as fallback or add specific unique transaction count
                recentPurchaseOrders: metrics.recentPurchaseOrders || [],
                monthlyStats: metrics.charts.trendData.map(d => ({ month: d.month, value: d.amount })),
                poValueTrend: metrics.summary.poValueTrend,
                poStatusData: metrics.charts.statusData || []
            }
        });
    } catch (err) {
        logger.error("getVendorPortalDashboard error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getVendorPortalPurchaseOrders = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { status, page = 1, limit = 20 } = req.query;

        // Vendors should not see Draft POs - only POs that have been sent to them
        const where = { vendorId, companyId, status: { not: 'Draft' } };
        if (status && status !== 'all') {
            where.status = status;
        }

        const [purchaseOrders, total] = await Promise.all([
            prisma.purchaseOrder.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    items: true
                }
            }),
            prisma.purchaseOrder.count({ where })
        ]);

        res.json({
            success: true,
            purchaseOrders,
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            totalPages: Math.ceil(total / parseInt(limit))
        });
    } catch (err) {
        logger.error("getVendorPortalPurchaseOrders error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getVendorPortalPurchaseOrder = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { id } = req.params;

        const purchaseOrder = await prisma.purchaseOrder.findFirst({
            where: { id, vendorId, companyId },
            include: {
                items: true,
                company: {
                    select: {
                        id: true, name: true, email: true, phone: true,
                        addressLine1: true, addressLine2: true, city: true,
                        state: true, zipcode: true, gstin: true, logoUrl: true
                    }
                },
                billSubmissions: {
                    where: {
                        status: { not: 'Rejected' },
                        companyId
                    },
                    select: {
                        id: true,
                        totalAmount: true,
                        status: true,
                        billNumber: true,
                        billDate: true
                    }
                }
            }
        });

        if (!purchaseOrder) {
            return res.status(404).json({ success: false, message: "Purchase order not found" });
        }

        // Calculate billing stats
        const billedAmount = purchaseOrder.billSubmissions.reduce((sum, bill) => sum + bill.totalAmount, 0);
        const balanceRemaining = Math.max(0, purchaseOrder.totalAmount - billedAmount);

        res.json({
            success: true,
            purchaseOrder: {
                ...purchaseOrder,
                billedAmount,
                balanceRemaining
            }
        });
    } catch (err) {
        logger.error("getVendorPortalPurchaseOrder error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getVendorPortalTransactions = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { page = 1, limit = 20 } = req.query;

        const where = { vendorId, companyId };

        const [transactions, total] = await Promise.all([
            prisma.vendorTransaction.findMany({
                where,
                orderBy: { date: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit)
            }),
            prisma.vendorTransaction.count({ where })
        ]);

        res.json({
            success: true,
            transactions,
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            totalPages: Math.ceil(total / parseInt(limit))
        });
    } catch (err) {
        logger.error("getVendorPortalTransactions error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getVendorPortalStatement = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { from, to } = req.query;

        const data = await ReportingEngine.getVendorStatementData(companyId, vendorId, { from, to });
        if (data.error) return res.status(404).json({ success: false, message: data.error });

        res.json({
            success: true,
            ...data
        });
    } catch (err) {
        logger.error("getVendorPortalStatement error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// DOWNLOAD VENDOR PORTAL STATEMENT PDF
export const downloadVendorPortalStatement = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { from, to } = req.query;

        const data = await ReportingEngine.getVendorStatementData(companyId, vendorId, { from, to });
        if (data.error) return res.status(404).json({ success: false, message: data.error });

        const { vendor, company, statement, closingBalance: balance, summary } = data;

        const pdfBuffer = await generateVendorStatementPDFBuffer({
            vendor,
            company,
            statement,
            period: { from, to },
            openingBalance: 0,
            closingBalance: balance,
            summary
        });

        const fileName = `Account_Statement_${new Date().toISOString().split('T')[0]}.pdf`;

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(pdfBuffer);
    } catch (err) {
        logger.error("downloadVendorPortalStatement error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};
