import DocumentNumberService from '../../services/document/documentNumberService.js';
import prisma from "../../utils/prisma.js";
import auditService from "../../services/audit/AuditService.js";
import { doubleEntryService } from "../../services/accounting/doubleEntryService.js";
import { generateVendorCreditPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3, generateDownloadUrl } from "../../utils/invoice/s3Upload.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

// Map lowercase status values to the exact PascalCase Prisma enum values
const VENDOR_CREDIT_STATUS_MAP = {
    open: "Open",
    partiallyused: "PartiallyUsed",
    closed: "Closed",
    void: "Void",
};

const normalizeVendorCreditStatus = (status) => {
    if (!status) return undefined;
    const key = status.toLowerCase().replace(/[\s_-]/g, "");
    return VENDOR_CREDIT_STATUS_MAP[key] || status;  // fallback to original if not found
};

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[VendorCredit Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// Utility logic moved to DocumentNumberService


// --------------------------------------
// CRUD Operations
// --------------------------------------

/**
 * Create a new vendor credit
 */
export const createVendorCredit = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const createdById = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            vendorId,
            billId,
            purchaseOrderId,
            referenceNumber,
            date,
            reason,
            notes,
            items,
        } = req.body;

        if (!vendorId || !items || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Vendor ID and at least one item are required",
            });
        }

        // Verify vendor belongs to company
        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId },
        });

        if (!vendor) {
            return res.status(404).json({
                success: false,
                message: "Vendor not found",
            });
        }

        // Calculate totals and process items
        let subTotal = 0;
        let taxAmount = 0;
        const processedItems = items.map((item) => {
            const quantity = parseFloat(item.quantity) || 1;
            const rate = parseFloat(item.rate) || 0;
            const taxRate = parseFloat(item.taxRate) || 0;
            const amount = quantity * rate * (1 + taxRate / 100);

            subTotal += quantity * rate;
            taxAmount += (quantity * rate * taxRate) / 100;

            return {
                description: item.description || item.title || "Item",
                quantity,
                rate,
                taxRate,
                amount,
            };
        });
        const totalAmount = subTotal + taxAmount;

        const vendorCredit = await prisma.$transaction(async (tx) => {
            const creditNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'VENDOR_CREDIT');

            return await tx.vendorCredit.create({
                data: {
                    companyId,
                    vendorId,
                    creditNumber,
                    date: date ? new Date(date) : new Date(),
                    billId,
                    purchaseOrderId,
                    referenceNumber,
                    subTotal,
                    taxAmount,
                    totalAmount,
                    usedAmount: 0,
                    balanceAmount: totalAmount,
                    reason,
                    notes,
                    createdById,
                    items: {
                        create: processedItems,
                    },
                },
                include: {
                    vendor: true,
                    items: true,
                },
            });
        });

        res.status(201).json({
            success: true,
            message: "Vendor credit created successfully",
            data: vendorCredit,
        });

        // Post-Transaction Actions
        setImmediate(async () => {
            try {
                // Fetch full vendor credit with vendor for ledger
                const fullVendorCredit = await prisma.vendorCredit.findUnique({
                    where: { id: vendorCredit.id },
                    include: { vendor: true }
                });

                // 1. Add Ledger Entry
                await doubleEntryService.createVendorCreditEntry(fullVendorCredit, companyId);

                // 2. Audit Log
                await auditService.logDocumentAction({
                    document: fullVendorCredit,
                    type: 'vendorCredit',
                    action: 'CREATE',
                    userId: req.auth?.userId || req.auth?.employeeId,
                    req
                });

                // 3. Generate PDF
                try {
                    const creditWithFullDetails = await prisma.vendorCredit.findUnique({
                        where: { id: vendorCredit.id },
                        include: {
                            vendor: true,
                            items: true,
                            company: true
                        }
                    });

                    const pdfBuffer = await generateVendorCreditPDFBuffer(creditWithFullDetails);
                    const fileName = `${creditWithFullDetails.creditNumber}.pdf`;
                    const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "vendor-credits");

                    await prisma.vendorCredit.update({
                        where: { id: vendorCredit.id },
                        data: {
                            pdfUrl,
                            pdfStatus: "ready",
                            pdfGeneratedAt: new Date()
                        }
                    });
                } catch (pdfError) {
                    console.error("⚠️ Vendor credit PDF generation failed:", pdfError.message);
                    await prisma.vendorCredit.update({
                        where: { id: vendorCredit.id },
                        data: { pdfStatus: "failed", pdfError: pdfError.message }
                    });
                }
            } catch (postError) {
                console.error("❌ Post-vendor credit creation tasks failed:", postError.message);
            }
        });
    } catch (err) {
        handleError(res, err, "Failed to create vendor credit");
    }
};

/**
 * Get all vendor credits for company
 */
export const getAllVendorCredits = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { status, vendorId, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (status && status !== 'all') {
            where.status = normalizeVendorCreditStatus(status);
        }
        if (vendorId) where.vendorId = vendorId;

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [credits, total] = await Promise.all([
            prisma.vendorCredit.findMany({
                where,
                include: {
                    vendor: { select: { id: true, name: true, email: true } },
                    items: true,
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.vendorCredit.count({ where }),
        ]);

        res.json({
            success: true,
            data: credits,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch vendor credits");
    }
};

/**
 * Get single vendor credit by ID
 */
export const getVendorCreditById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const credit = await prisma.vendorCredit.findFirst({
            where: { id, companyId },
            include: {
                vendor: true,
                items: true,
                applications: true,
            },
        });

        if (!credit) {
            return res.status(404).json({
                success: false,
                message: "Vendor credit not found",
            });
        }

        res.json({ success: true, data: credit });
    } catch (err) {
        handleError(res, err, "Failed to fetch vendor credit");
    }
};

/**
 * Apply vendor credit to a bill
 */
export const applyToVendorBill = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const appliedBy = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { billId, amount } = req.body;

        if (!billId || !amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Bill ID and positive amount are required",
            });
        }

        const credit = await prisma.vendorCredit.findFirst({
            where: { id, companyId },
        });

        if (!credit) {
            return res.status(404).json({
                success: false,
                message: "Vendor credit not found",
            });
        }

        if (credit.status === "Closed" || credit.status === "Void") {
            return res.status(400).json({
                success: false,
                message: "This vendor credit is closed or void",
            });
        }

        if (amount > credit.balanceAmount) {
            return res.status(400).json({
                success: false,
                message: `Amount exceeds available balance of ${credit.balanceAmount}`,
            });
        }

        // Create application record
        await prisma.vendorCreditApplication.create({
            data: {
                vendorCreditId: id,
                billId,
                amount,
                appliedBy,
            },
        });

        // Update credit amounts and status
        const newUsedAmount = credit.usedAmount + amount;
        const newBalanceAmount = credit.totalAmount - newUsedAmount;
        const newStatus = newBalanceAmount <= 0 ? "Closed" : "PartiallyUsed";

        const updatedCredit = await prisma.vendorCredit.update({
            where: { id },
            data: {
                usedAmount: newUsedAmount,
                balanceAmount: newBalanceAmount,
                status: newStatus,
            },
            include: {
                vendor: true,
                items: true,
                applications: true,
            },
        });

        res.json({
            success: true,
            message: `Credit of ${amount} applied to bill successfully`,
            data: updatedCredit,
        });
    } catch (err) {
        handleError(res, err, "Failed to apply vendor credit to bill");
    }
};

/**
 * Void vendor credit
 */
export const voidVendorCredit = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const credit = await prisma.vendorCredit.findFirst({
            where: { id, companyId },
        });

        if (!credit) {
            return res.status(404).json({
                success: false,
                message: "Vendor credit not found",
            });
        }

        if (credit.usedAmount > 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot void a vendor credit that has been partially or fully used",
            });
        }

        const updated = await prisma.vendorCredit.update({
            where: { id },
            data: { status: "Void" },
        });

        res.json({
            success: true,
            message: "Vendor credit voided successfully",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to void vendor credit");
    }
};

/**
 * Get vendor credit summary
 */
export const getVendorCreditSummary = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const [open, partiallyUsed, closed, voided] = await Promise.all([
            prisma.vendorCredit.aggregate({
                where: { companyId, status: "Open" },
                _sum: { balanceAmount: true },
                _count: true,
            }),
            prisma.vendorCredit.aggregate({
                where: { companyId, status: "PartiallyUsed" },
                _sum: { balanceAmount: true },
                _count: true,
            }),
            prisma.vendorCredit.count({ where: { companyId, status: "Closed" } }),
            prisma.vendorCredit.count({ where: { companyId, status: "Void" } }),
        ]);

        const totalBalance =
            (open._sum.balanceAmount || 0) + (partiallyUsed._sum.balanceAmount || 0);

        res.json({
            success: true,
            data: {
                totalBalance,
                openCredits: {
                    count: open._count,
                    amount: open._sum.balanceAmount || 0,
                },
                partiallyUsedCredits: {
                    count: partiallyUsed._count,
                    amount: partiallyUsed._sum.balanceAmount || 0,
                },
                closedCredits: closed,
                voidedCredits: voided,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get vendor credit summary");
    }
};

/**
 * Download vendor credit PDF
 */
export const downloadVendorCredit = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const credit = await prisma.vendorCredit.findUnique({
            where: { id }
        });

        if (!credit) {
            return res.status(404).json({ success: false, message: "Vendor credit not found" });
        }

        if (credit.companyId !== companyId) {
            return res.status(403).json({ success: false, message: "Forbidden" });
        }

        // Auto-generate PDF if missing
        if (!credit.pdfUrl) {
            try {
                const creditWithFullDetails = await prisma.vendorCredit.findUnique({
                    where: { id },
                    include: {
                        vendor: true,
                        items: true,
                        company: true
                    }
                });

                const pdfBuffer = await generateVendorCreditPDFBuffer(creditWithFullDetails);
                const fileName = `${credit.creditNumber}.pdf`;
                const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "vendor-credits");

                await prisma.vendorCredit.update({
                    where: { id },
                    data: {
                        pdfUrl,
                        pdfStatus: "ready",
                        pdfGeneratedAt: new Date()
                    }
                });
                credit.pdfUrl = pdfUrl;
            } catch (pdfError) {
                console.error("❌ Failed to auto-generate missing PDF:", pdfError.message);
                return res.status(400).json({ success: false, message: "PDF generation failed" });
            }
        }

        // Generate pre-signed URL
        const presignedUrl = await generateDownloadUrl(credit.pdfUrl, 300);

        res.json({
            success: true,
            downloadUrl: presignedUrl,
            fileName: `${credit.creditNumber}.pdf`
        });
    } catch (err) {
        handleError(res, err, "Failed to download vendor credit");
    }
};

export default {
    createVendorCredit,
    getAllVendorCredits,
    getVendorCreditById,
    applyToVendorBill,
    voidVendorCredit,
    getVendorCreditSummary,
    downloadVendorCredit,
};
