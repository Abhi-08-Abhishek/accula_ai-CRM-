import prisma from "../../utils/prisma.js";
import { generatePortalToken } from "../../common/utils/jwtUtils.js";
import { hashPassword, comparePassword } from "../../common/utils/hashUtils.js";
import { createLogger } from "../../common/middleware/logger.js";
import { notifyNewDeviceLogin } from "../../services/notification/notificationEventEmitter.js";
import { getPresignedUrl } from "../../common/services/s3Service.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";

const logger = createLogger("customerPortal");
const SESSION_EXPIRY_DAYS = 30;



export const createPortalAccess = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { customerId, email, password } = req.body;

        if (!companyId || !customerId || !email || !password) {
            return res.status(400).json({ success: false, message: "Customer ID, email, and password are required" });
        }

        // Verify customer belongs to company
        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId }
        });

        if (!customer) {
            return res.status(404).json({ success: false, message: "Customer not found" });
        }

        // Check if portal access already exists
        const existing = await prisma.customerPortalAccess.findFirst({
            where: { customerId, companyId }
        });

        if (existing) {
            return res.status(400).json({ success: false, message: "Portal access already exists for this customer" });
        }

        // Hash password
        const passwordHash = await hashPassword(password);

        const portalAccess = await prisma.customerPortalAccess.create({
            data: {
                customerId,
                companyId,
                email: email.toLowerCase(),
                passwordHash,
                isActive: true
            },
            include: {
                customer: { select: { id: true, name: true } }
            }
        });

        res.status(201).json({
            success: true,
            message: "Portal access created",
            portalAccess: {
                id: portalAccess.id,
                email: portalAccess.email,
                isActive: portalAccess.isActive,
                customer: portalAccess.customer
            }
        });
    } catch (err) {
        logger.error("createPortalAccess error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getAllPortalAccesses = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const portalAccesses = await prisma.customerPortalAccess.findMany({
            where: { companyId },
            include: {
                customer: { select: { id: true, name: true, email: true, phone: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json({
            success: true,
            portalAccesses: portalAccesses.map(pa => ({
                id: pa.id,
                email: pa.email,
                isActive: pa.isActive,
                allowOnlinePayments: pa.allowOnlinePayments,
                lastLoginAt: pa.lastLoginAt,
                loginCount: pa.loginCount,
                customer: pa.customer,
                createdAt: pa.createdAt
            }))
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};


export const togglePortalAccess = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.customerPortalAccess.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Portal access not found" });
        }

        const updated = await prisma.customerPortalAccess.update({
            where: { id },
            data: { isActive: !existing.isActive }
        });

        res.json({
            success: true,
            message: `Portal access ${updated.isActive ? 'enabled' : 'disabled'}`,
            isActive: updated.isActive
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

export const togglePaymentPermission = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.customerPortalAccess.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Portal access not found" });
        }

        const updated = await prisma.customerPortalAccess.update({
            where: { id },
            data: { allowOnlinePayments: !existing.allowOnlinePayments }
        });

        res.json({
            success: true,
            message: `Online payments ${updated.allowOnlinePayments ? 'enabled' : 'disabled'}`,
            allowOnlinePayments: updated.allowOnlinePayments
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};


export const deletePortalAccess = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.customerPortalAccess.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Portal access not found" });
        }

        await prisma.customerPortalAccess.delete({ where: { id } });

        res.json({ success: true, message: "Portal access deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};



export const portalLogin = async (req, res) => {
    try {
        const { email, password, companyId } = req.body;

        if (!email || !password || !companyId) {
            return res.status(400).json({ success: false, message: "Email, password, and company ID are required" });
        }

        // Find portal access
        const portalAccess = await prisma.customerPortalAccess.findFirst({
            where: {
                email: email.toLowerCase(),
                companyId,
                isActive: true
            },
            include: {
                customer: {
                    include: {
                        company: { select: { id: true, name: true, logoUrl: true } }
                    },
                    // Select profileImageUrl from customer
                }
            }
        });

        if (!portalAccess) {
            return res.status(401).json({ success: false, message: "Invalid credentials" });
        }

        // We need to explicitly select profileImageUrl if it's not included by default in the relation
        const fullCustomer = await prisma.customer.findUnique({
            where: { id: portalAccess.customerId },
            select: { profileImageUrl: true }
        });
        portalAccess.customer.profileImageUrl = fullCustomer?.profileImageUrl;

        // Check password
        const validPassword = await comparePassword(password, portalAccess.passwordHash);
        if (!validPassword) {
            return res.status(401).json({ success: false, message: "Invalid credentials" });
        }

        const { accessToken, refreshToken } = generatePortalToken({
            customerId: portalAccess.customerId,
            companyId: portalAccess.companyId,
            role: portalAccess.role || 'customer'
        });

        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

        await prisma.customerPortalSession.create({
            data: {
                portalAccessId: portalAccess.id,
                token: accessToken,
                userAgent: req.headers['user-agent'],
                ipAddress: req.ip,
                expiresAt
            }
        });

        // Update login stats
        await prisma.customerPortalAccess.update({
            where: { id: portalAccess.id },
            data: {
                lastLoginAt: new Date(),
                loginCount: { increment: 1 }
            }
        });

        // Trigger Security Notification (Async)
        notifyNewDeviceLogin({
            companyId: portalAccess.companyId,
            userId: null,
            employeeId: null,
            device: req.headers['user-agent'] || 'Unknown Device',
            ipAddress: req.ip,
            data: { portalAccessId: portalAccess.id, customerId: portalAccess.customerId, type: 'CUSTOMER_PORTAL' }
        }).catch(err => logger.error("Customer login notification failed:", err));

        if (portalAccess.customer.company?.logoUrl) {
            portalAccess.customer.company.logoUrl = await getPresignedUrl(portalAccess.customer.company.logoUrl);
        }

        if (portalAccess.customer.profileImageUrl) {
            portalAccess.customer.profileImageUrl = await getPresignedUrl(portalAccess.customer.profileImageUrl);
        }

        res.json({
            success: true,
            accessToken,
            refreshToken,
            expiresAt,
            customer: {
                id: portalAccess.customerId,
                name: portalAccess.customer.name,
                email: portalAccess.email,
                profileImageUrl: portalAccess.customer.profileImageUrl
            },
            company: portalAccess.customer.company
        });
    } catch (err) {
        logger.error("portalLogin error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};



export const portalLogout = async (req, res) => {
    try {
        const token = req.headers.authorization?.replace('Bearer ', '');

        if (token) {
            await prisma.customerPortalSession.deleteMany({
                where: { token }
            });
        }

        res.json({ success: true, message: "Logged out" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getPortalProfile = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId },
            include: {
                company: { select: { id: true, name: true, logoUrl: true, email: true, phone: true } },
                portalAccess: {
                    where: { companyId },
                    select: { email: true, lastLoginAt: true }
                }
            }
        });

        if (!customer) {
            return res.status(404).json({ success: false, message: "Customer not found" });
        }

        if (customer.company && customer.company.logoUrl) {
            customer.company.logoUrl = await getPresignedUrl(customer.company.logoUrl);
        }

        if (customer.profileImageUrl) {
            customer.profileImageUrl = await getPresignedUrl(customer.profileImageUrl);
        }

        res.json({
            success: true,
            customer: {
                id: customer.id,
                name: customer.name,
                email: customer.email,
                phone: customer.phone,
                address: customer.address,
                city: customer.city,
                state: customer.state,
                pincode: customer.pincode,
                gstin: customer.gstin,
                profileImageUrl: customer.profileImageUrl,
                portalEmail: customer.portalAccess[0]?.email,
                lastLogin: customer.portalAccess[0]?.lastLoginAt
            },
            company: customer.company
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getPortalInvoices = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { status, page = 1, limit = 20 } = req.query;

        // Build where clause - exclude Draft invoices from customer portal
        const where = { customerId, companyId };

        if (status && status !== 'all') {
            // If specific status requested (and it's not Draft), use it
            if (status !== 'Draft') {
                where.status = status;
            }
        } else {
            // Default: show all except draft - use actual InvoiceStatus enum values
            where.status = { in: ['Unpaid', 'PartiallyPaid', 'Paid', 'sent'] };
        }

        const [invoicesResult, total] = await Promise.all([
            prisma.invoice.findMany({
                where,
                orderBy: { issueDate: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    items: true
                }
            }),
            prisma.invoice.count({ where })
        ]);

        // Generate pre-signed URLs for each invoice in the list
        const invoices = await Promise.all(
            invoicesResult.map(async (invoice) => {
                const updatedInvoice = { ...invoice };
                if (updatedInvoice.pdfUrl) {
                    updatedInvoice.pdfUrl = await getPresignedUrl(updatedInvoice.pdfUrl);
                }
                return updatedInvoice;
            })
        );

        res.json({
            success: true,
            invoices,
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            totalPages: Math.ceil(total / parseInt(limit))
        });
    } catch (err) {
        logger.error("getPortalInvoices error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};



export const getPortalInvoice = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        // Get customer's portal access to check payment permission
        const portalAccess = await prisma.customerPortalAccess.findFirst({
            where: { customerId, companyId },
            select: { allowOnlinePayments: true }
        });

        const invoice = await prisma.invoice.findFirst({
            where: { id, customerId, companyId },
            include: {
                items: { include: { item: { select: { id: true, title: true } } } },
                company: {
                    select: {
                        name: true, email: true, phone: true, gstin: true, pan: true,
                        addressLine1: true, addressLine2: true, city: true, state: true, zipcode: true,
                        logoUrl: true, signatureUrl: true, bankName: true, accountNumber: true, ifscCode: true,
                        upiId: true
                    }
                },
                payments: { orderBy: { initiatedAt: 'desc' } }
            }
        });

        if (!invoice) {
            return res.status(404).json({ success: false, message: "Invoice not found" });
        }

        // Generate pre-signed URLs for secure assets
        if (invoice.pdfUrl) {
            invoice.pdfUrl = await getPresignedUrl(invoice.pdfUrl);
        }
        if (invoice.company?.logoUrl) {
            invoice.company.logoUrl = await getPresignedUrl(invoice.company.logoUrl);
        }
        if (invoice.company?.signatureUrl) {
            invoice.company.signatureUrl = await getPresignedUrl(invoice.company.signatureUrl);
        }

        const subtotal = invoice.subTotal || 0;
        const taxAmount = invoice.totalGST || 0;
        const items = invoice.items.map(item => ({
            ...item,
            amount: item.total // Use DB field 'total' directly as 'amount'
        }));

        res.json({
            success: true,
            invoice: {
                ...invoice,
                items,
                payments: await Promise.all(invoice.payments.map(async (p) => {
                    const mappedP = {
                        ...p,
                        paymentDate: p.completedAt || p.initiatedAt,
                        paymentMethod: p.method
                    };
                    if (mappedP.receiptUrl) {
                        mappedP.receiptUrl = await getPresignedUrl(mappedP.receiptUrl);
                    }
                    return mappedP;
                })),
                subtotal,
                taxAmount,
                balanceAmount: (invoice.totalAmount || 0) - (invoice.paidAmount || 0),
                allowOnlinePayments: portalAccess?.allowOnlinePayments || false,
                company: {
                    ...invoice.company,
                    bankAccountNumber: invoice.company?.accountNumber,
                    bankIfscCode: invoice.company?.ifscCode
                }
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};



export const getPortalPayments = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const payments = await prisma.payment.findMany({
            where: { customerId, companyId },
            include: {
                invoice: { select: { id: true, invoiceNumber: true, totalAmount: true } }
            },
            orderBy: { initiatedAt: 'desc' },
            take: 50
        });

        // Map initiatedAt to paymentDate for frontend compatibility and presign receipts
        const mappedPayments = await Promise.all(payments.map(async (p) => {
            const mappedP = {
                ...p,
                paymentDate: p.completedAt || p.initiatedAt,
                paymentMethod: p.method
            };
            if (mappedP.receiptUrl) {
                mappedP.receiptUrl = await getPresignedUrl(mappedP.receiptUrl);
            }
            return mappedP;
        }));

        res.json({ success: true, payments: mappedPayments });
    } catch (err) {
        logger.error("getPortalPayments error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


export const getPortalStatement = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { from, to } = req.query;

        const report = await ReportingEngine.getCustomerStatementData(companyId, customerId, { from, to });

        res.json({
            success: true,
            customer: report.customer,
            period: report.period,
            invoices: report.statement.filter(t => t.type === 'Invoice'),
            payments: report.statement.filter(t => t.type === 'Payment').map(p => ({
                ...p,
                paymentDate: p.date,
                paymentMethod: p.method
            })),
            summary: report.summary
        });
    } catch (err) {
        logger.error("getPortalStatement error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};



export const getPortalEstimates = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const estimates = await prisma.estimate.findMany({
            where: { customerId, companyId },
            include: { items: true },
            orderBy: { createdAt: 'desc' },
            take: 20
        });

        res.json({ success: true, estimates });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};



export const getPortalEstimate = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const estimate = await prisma.estimate.findFirst({
            where: { id, customerId, companyId },
            include: {
                items: true,
                company: {
                    select: {
                        name: true, email: true, phone: true, gstin: true,
                        addressLine1: true, addressLine2: true, city: true, state: true, zipcode: true,
                        logoUrl: true
                    }
                }
            }
        });

        if (!estimate) {
            return res.status(404).json({ success: false, message: "Estimate not found" });
        }

        // Generate pre-signed URL for logo
        if (estimate.company?.logoUrl) {
            estimate.company.logoUrl = await getPresignedUrl(estimate.company.logoUrl);
        }

        res.json({ success: true, estimate });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};



export const getPortalDashboard = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const metrics = await ReportingEngine.getCustomerDashboardMetrics(companyId, customerId);

        res.json({
            success: true,
            dashboard: metrics
        });
    } catch (err) {
        logger.error("getPortalDashboard error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};
