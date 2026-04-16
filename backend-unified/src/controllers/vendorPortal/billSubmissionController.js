import prisma from "../../utils/prisma.js";
import { createVendorNotification } from "./notificationController.js";
import { notifyVendorBillReceived } from "../../services/notification/notificationEventEmitter.js";
import documentService from "../../utils/document/documentUploadService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("BillSubmissionController");

/**
 * Submit a bill for approval
 */
const submitBill = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const {
            billNumber,
            billDate,
            dueDate,
            totalAmount,
            purchaseOrderId,
            notes,
            lineItems
        } = req.body;

        // Validate required fields
        if (!billDate || !totalAmount) {
            return res.status(400).json({
                success: false,
                message: 'Bill date and total amount are required'
            });
        }

        let purchaseOrder = null;
        // If PO is referenced, verify it belongs to this vendor and check balance
        if (purchaseOrderId) {
            purchaseOrder = await prisma.purchaseOrder.findFirst({
                where: {
                    id: purchaseOrderId,
                    vendorId,
                    companyId
                },
                include: {
                    billSubmissions: {
                        where: {
                            status: { not: 'Rejected' }
                        },
                        select: { totalAmount: true }
                    }
                }
            });

            if (!purchaseOrder) {
                return res.status(404).json({
                    success: false,
                    message: 'Purchase order not found'
                });
            }

            // Calculate remaining balance
            const alreadyBilled = purchaseOrder.billSubmissions.reduce((sum, b) => sum + b.totalAmount, 0);
            const pendingAmount = parseFloat(totalAmount);
            const remainingBalance = purchaseOrder.totalAmount - alreadyBilled;

            // Allow a small buffer (e.g., 1.00) for rounding differences, or enforce strict check
            if (pendingAmount > remainingBalance + 1) {
                return res.status(400).json({
                    success: false,
                    message: `Bill amount (${pendingAmount}) exceeds remaining PO balance (${remainingBalance.toFixed(2)})`
                });
            }
        }

        // Auto-generate bill number if not provided
        let finalBillNumber = billNumber;
        if (!finalBillNumber) {
            const randomSuffix = Math.floor(1000 + Math.random() * 9000);
            if (purchaseOrder) {
                finalBillNumber = `INV-${purchaseOrder.poNumber}-${randomSuffix}`;
            } else {
                finalBillNumber = `INV-${randomSuffix}`;
            }
        }

        // Check for duplicate bill number
        const existingBill = await prisma.vendorBillSubmission.findUnique({
            where: {
                companyId_billNumber: {
                    companyId,
                    billNumber: finalBillNumber
                }
            }
        });

        if (existingBill) {
            return res.status(400).json({
                success: false,
                message: 'A bill with this number already exists'
            });
        }

        // Handle file attachments for S3
        let attachments = [];
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                try {
                    const uploadResult = await documentService.uploadDocument(file.buffer, {
                        companyId,
                        entityType: 'vendor',
                        entityId: vendorId,
                        uploadedBy: vendorId,
                        uploadedByType: 'vendor',
                        originalFilename: file.originalname,
                        contentType: file.mimetype,
                        documentType: 'bill_attachment',
                        purchaseOrderId
                    });

                    attachments.push({
                        fileName: file.originalname,
                        fileUrl: uploadResult.url,
                        fileType: file.mimetype,
                        s3Key: uploadResult.key,
                        documentRef: uploadResult.documentRef
                    });
                } catch (uploadError) {
                    logger.error(`Failed to upload attachment ${file.originalname} to S3:`, uploadError);
                }
            }
        }

        // Create bill submission
        const billSubmission = await prisma.vendorBillSubmission.create({
            data: {
                vendorId,
                companyId,
                billNumber: finalBillNumber,
                billDate: new Date(billDate),
                dueDate: dueDate ? new Date(dueDate) : null,
                totalAmount: parseFloat(totalAmount),
                purchaseOrderId: purchaseOrderId || null,
                notes: notes || null,
                lineItems: lineItems ? JSON.parse(lineItems) : null,
                attachments: attachments.length > 0 ? attachments : null,
                status: 'Pending'
            },
            include: {
                purchaseOrder: {
                    select: { poNumber: true }
                }
            }
        });

        // Create notification for admin (would need admin notification system)
        // For now, we'll skip admin notification

        res.status(201).json({
            success: true,
            message: 'Bill submitted for approval',
            data: { billSubmission }
        });

        // Trigger notification for company
        const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
        notifyVendorBillReceived({
            companyId,
            bill: billSubmission,
            vendor
        }).catch(err => console.error("Notification trigger fail:", err));
    } catch (error) {
        console.error('Submit bill error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to submit bill',
            error: error.message
        });
    }
};

/**
 * Get vendor's bill submissions
 */
const getBillSubmissions = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { status, page = 1, limit = 20 } = req.query;

        const where = { vendorId, companyId };
        if (status && status !== 'all') {
            where.status = status;
        }

        const [bills, total] = await Promise.all([
            prisma.vendorBillSubmission.findMany({
                where,
                orderBy: { submittedAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    purchaseOrder: {
                        select: { id: true, poNumber: true }
                    }
                }
            }),
            prisma.vendorBillSubmission.count({ where })
        ]);

        res.json({
            success: true,
            data: {
                bills,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        console.error('Get bill submissions error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch bill submissions',
            error: error.message
        });
    }
};

/**
 * Get bill submission details
 */
const getBillDetails = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;

        const bill = await prisma.vendorBillSubmission.findFirst({
            where: {
                id,
                vendorId,
                companyId
            },
            include: {
                purchaseOrder: {
                    select: {
                        id: true,
                        poNumber: true,
                        date: true,
                        totalAmount: true,
                        status: true
                    }
                }
            }
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: 'Bill submission not found'
            });
        }

        // Generate presigned URLs for attachments
        if (bill.attachments && Array.isArray(bill.attachments)) {
            bill.attachments = await Promise.all(bill.attachments.map(async (att) => {
                if (att.fileUrl) {
                    const secureUrl = await documentService.getDocumentPresignedUrl(att.fileUrl, 3600);
                    return { ...att, secureUrl };
                }
                return att;
            }));
        }

        res.json({
            success: true,
            data: { bill }
        });
    } catch (error) {
        console.error('Get bill details error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch bill details',
            error: error.message
        });
    }
};

/**
 * Update a pending bill submission
 */
const updateBillSubmission = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;
        const { dueDate, notes, lineItems } = req.body;

        // Find the bill
        const bill = await prisma.vendorBillSubmission.findFirst({
            where: {
                id,
                vendorId,
                companyId,
                status: 'Pending'
            }
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: 'Bill submission not found or cannot be edited'
            });
        }

        // Update allowed fields
        const updatedBill = await prisma.vendorBillSubmission.update({
            where: { id },
            data: {
                dueDate: dueDate ? new Date(dueDate) : bill.dueDate,
                notes: notes !== undefined ? notes : bill.notes,
                lineItems: lineItems ? JSON.parse(lineItems) : bill.lineItems
            }
        });

        res.json({
            success: true,
            message: 'Bill updated successfully',
            data: { bill: updatedBill }
        });
    } catch (error) {
        console.error('Update bill error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update bill',
            error: error.message
        });
    }
};

/**
 * Delete a pending bill submission
 */
const deleteBillSubmission = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;

        const bill = await prisma.vendorBillSubmission.findFirst({
            where: {
                id,
                vendorId,
                companyId,
                status: 'Pending'
            }
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: 'Bill submission not found or cannot be deleted'
            });
        }

        await prisma.vendorBillSubmission.delete({
            where: { id }
        });

        res.json({
            success: true,
            message: 'Bill submission deleted'
        });
    } catch (error) {
        console.error('Delete bill error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete bill',
            error: error.message
        });
    }
};

export {
    submitBill,
    getBillSubmissions,
    getBillDetails,
    updateBillSubmission,
    deleteBillSubmission
};
