import prisma from "../../utils/prisma.js";
import InventoryService from "../../services/inventory/inventoryService.js";
import { aiInsightsService } from "../../services/gst-ai/aiInsightsService.js";
import {
    notifySalesOrderCreated,
    notifySalesOrderConfirmed,
    notifySalesOrderConverted,
    notifyInvoiceCreated,
} from "../../services/notification/notificationEventEmitter.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";
import tcsService from "../../services/tax/tcsService.js";
import OrderService from "../../services/order/OrderService.js";
import auditService from "../../services/audit/AuditService.js";
import { generateSalesOrderPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3, generateDownloadUrl } from "../../utils/invoice/s3Upload.js";


// Utility Functions moved to DocumentNumberService or handled inline in transaction
const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[SalesOrder Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};


/**
 * Create a new sales order
 */
export const createSalesOrder = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const createdById = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            customerId, items, issueDate, orderDate, dueDate, expectedDeliveryDate,
            referenceNumber, estimateId, currency, exchangeRate, shippingMethod,
            shippingCost, expectedDelivery, notes, terms,
            // ===== Transport Details =====
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName,
            // ===== Shipping Address =====
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone,
            brokerId, brokerage, cd
        } = req.body;

        if (!customerId || !items || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Customer ID and at least one item are required",
            });
        }

        // Verify customer belongs to company
        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId },
        });

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found",
            });
        }

        // Calculate totals
        let subTotal = 0;
        let totalCGST = 0;
        let totalSGST = 0;
        let totalIGST = 0;
        let totalDiscount = 0;
        const processedItems = items.map((item) => {
            const qty = item.quantity || 1;
            const rate = item.rate || 0;
            const discount = Number(item.discount || 0);
            const itemBaseTotal = qty * rate;
            const taxableAmount = itemBaseTotal - discount;

            subTotal += itemBaseTotal;
            totalDiscount += discount;

            const gstRate = item.gstRate ?? 18;
            const gstAmount = (taxableAmount * gstRate) / 100;

            // For now, split GST as CGST/SGST (intra-state)
            totalCGST += gstAmount / 2;
            totalSGST += gstAmount / 2;

            return {
                itemId: item.itemId || null,
                title: item.title || item.description || "Item",
                description: item.description || null,
                quantity: qty,
                rate: rate,
                gstRate,
                total: taxableAmount, // Total after discount, before GST
                hsnCode: item.hsnCode || null,
                unit: item.unit || null,
                discount: discount,
            };
        });

        const totalGST = totalCGST + totalSGST + totalIGST;
        const shipping = shippingCost || 0;
        const baseTotalAmount = subTotal - totalDiscount + totalGST + shipping;

        // TCS Calculation for Sales Order
        let tcsAmount = 0;
        let tcsSectionUsed = null;
        let tcsRateUsed = 0;

        if (customer?.tcsApplicable && customer?.tcsSection) {
            const now = orderDate ? new Date(orderDate) : new Date();
            const startOfFY = now.getMonth() >= 3
                ? new Date(now.getFullYear(), 3, 1)
                : new Date(now.getFullYear() - 1, 3, 1);

            const aggregateData = await prisma.invoice.aggregate({
                where: {
                    customerId: customerId,
                    companyId,
                    issueDate: { gte: startOfFY },
                    status: { notIn: ['draft'] }
                },
                _sum: { totalAmount: true }
            });
            const annualAggregate = aggregateData._sum.totalAmount || 0;

            const tcsResult = tcsService.calculateTCS({
                amount: baseTotalAmount,
                tcsSection: customer.tcsSection,
                tcsRate: customer.tcsRate,
                hasPan: !!customer.pan,
                annualAggregate
            });

            tcsAmount = tcsResult.tcsAmount;
            tcsSectionUsed = tcsResult.tcsSection;
            tcsRateUsed = tcsResult.tcsRate;
        }

        const finalTotalAmount = baseTotalAmount + tcsAmount;

        // Use transaction to ensure atomic order number generation
        const salesOrder = await prisma.$transaction(async (tx) => {
            const orderNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'SALES_ORDER');

            const newSO = await tx.salesOrder.create({
                data: {
                    companyId,
                    customerId,
                    orderNumber,
                    orderDate: orderDate ? new Date(orderDate) : (issueDate ? new Date(issueDate) : new Date()),
                    dueDate: dueDate ? new Date(dueDate) : null,
                    expectedDelivery: expectedDelivery ? new Date(expectedDelivery) : (expectedDeliveryDate ? new Date(expectedDeliveryDate) : null),
                    referenceNumber,
                    estimateId,
                    status: "Draft",
                    subTotal,
                    cgst: totalCGST,
                    sgst: totalSGST,
                    igst: totalIGST,
                    totalGST,
                    totalAmount: finalTotalAmount,
                    tcsAmount,
                    tcsSection: tcsSectionUsed,
                    tcsRate: tcsRateUsed,
                    currency: currency || "INR",
                    exchangeRate: exchangeRate || 1.0,
                    shippingMethod,
                    shippingCost: shipping,
                    notes,
                    terms,
                    createdById,
                    // ===== Transport Details =====
                    vehicleNumber,
                    driverName,
                    driverLicense,
                    driverMobile,
                    truckOwner,
                    engineNumber,
                    chassisNumber,
                    transporterName,
                    transporterPhone,
                    biltyNumber,
                    saleOrderNumber,
                    reverseCharge: reverseCharge || false,
                    salesPersonName,
                    // ===== Shipping Address =====
                    shippingName,
                    shippingAddress,
                    shippingCity,
                    shippingState,
                    shippingPincode,
                    shippingGstin,
                    shippingPhone,
                    brokerId,
                    brokerage: brokerage ? parseFloat(brokerage) : 0,
                    cd: cd ? parseFloat(cd) : 0,
                    items: {
                        create: processedItems,
                    },
                },
                include: {
                    customer: true,
                    items: true,
                },
            });

            // If this SO was created from an Estimate, mark the estimate as converted
            if (estimateId) {
                await tx.estimate.update({
                    where: { id: estimateId },
                    data: {
                        status: "Converted",
                        convertedAt: new Date()
                    }
                });
            }

            return newSO;
        });

        // CREATE NOTIFICATION for sales order created
        try {
            const userId = req.auth?.userId;
            const employeeId = req.auth?.employeeId;
            await notifySalesOrderCreated({
                companyId,
                userId,
                employeeId,
                salesOrder,
                customer: salesOrder.customer,
            });
        } catch (notifError) {
            console.error('Failed to create sales order notification:', notifError);
        }

        res.status(201).json({
            success: true,
            message: "Sales order created successfully",
            data: salesOrder,
        });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logDocumentAction({
                    document: salesOrder,
                    type: 'salesOrder',
                    action: 'CREATE',
                    userId: req.auth?.userId || req.auth?.employeeId,
                    req
                });
            } catch (auditError) {
                console.error("❌ Audit logging failed for sales order creation:", auditError.message);
            }
        });
    } catch (err) {
        handleError(res, err, "Failed to create sales order");
    }
};

/**
 * Get all sales orders for company
 */
export const getAllSalesOrders = async (req, res) => {
    try {
        const companyId = req.auth.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { status, customerId, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (status) {
            if (status.includes(',')) {
                where.status = { in: status.split(',') };
            } else {
                where.status = status;
            }
        }
        if (customerId) where.customerId = customerId;

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [salesOrders, total] = await Promise.all([
            prisma.salesOrder.findMany({
                where,
                include: {
                    customer: {
                        select: { id: true, name: true, email: true },
                    },
                    items: true,
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.salesOrder.count({ where }),
        ]);

        res.json({
            success: true,
            data: salesOrders,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch sales orders");
    }
};

/**
 * Get single sales order by ID
 */
export const getSalesOrderById = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const salesOrder = await prisma.salesOrder.findFirst({
            where: {
                companyId,
                OR: [
                    { id: id },
                    { orderNumber: id }
                ]
            },
            include: {
                customer: true,
                items: {
                    include: {
                        item: true,
                    },
                },
            },
        });

        if (!salesOrder) {
            return res.status(404).json({
                success: false,
                message: "Sales order not found",
            });
        }

        // AI Analysis
        let aiAnalysis = null;
        if (req.query.aiAnalysis === 'true' && aiInsightsService.isAvailable()) {
            aiAnalysis = await aiInsightsService.generateOrderAnalysis('Sales Order', salesOrder);
        }

        res.json({ success: true, data: { ...salesOrder, aiAnalysis } });
    } catch (err) {
        handleError(res, err, "Failed to fetch sales order");
    }
};

/**
 * Update sales order
 */
export const updateSalesOrder = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const existingOrder = await prisma.salesOrder.findFirst({
            where: { id, companyId },
        });

        if (!existingOrder) {
            return res.status(404).json({
                success: false,
                message: "Sales order not found",
            });
        }

        // Only allow updates when in Draft status
        if (existingOrder.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Can only update sales orders in Draft status",
            });
        }

        const {
            customerId, items, dueDate, referenceNumber, shippingMethod,
            shippingCost, expectedDelivery, notes, terms,
            // ===== Transport Details =====
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName,
            // ===== Shipping Address =====
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone,
            brokerId, brokerage, cd
        } = req.body;

        // Recalculate if items provided
        let updateData = {
            dueDate: dueDate ? new Date(dueDate) : existingOrder.dueDate,
            referenceNumber,
            shippingMethod,
            shippingCost: shippingCost ?? existingOrder.shippingCost,
            expectedDelivery: expectedDelivery
                ? new Date(expectedDelivery)
                : existingOrder.expectedDelivery,
            notes,
            terms,
            // ===== Transport Details =====
            vehicleNumber,
            driverName,
            driverLicense,
            driverMobile,
            truckOwner,
            engineNumber,
            chassisNumber,
            transporterName,
            transporterPhone,
            biltyNumber,
            saleOrderNumber,
            reverseCharge,
            salesPersonName,
            // ===== Shipping Address =====
            shippingName,
            shippingAddress,
            shippingCity,
            shippingState,
            shippingPincode,
            shippingGstin,
            shippingPhone,
        };

        if (customerId) {
            const customer = await prisma.customer.findFirst({
                where: { id: customerId, companyId },
            });
            if (!customer) {
                return res.status(404).json({
                    success: false,
                    message: "Customer not found",
                });
            }
            updateData.customerId = customerId;
        }

        if (items && items.length > 0) {
            // Recalculate totals
            let subTotal = 0;
            let totalCGST = 0;
            let totalSGST = 0;
            let totalDiscount = 0;
            const processedItems = items.map((item) => {
                const qty = item.quantity || 1;
                const rate = item.rate || 0;
                const discount = Number(item.discount || 0);
                const itemBaseTotal = qty * rate;
                const taxableAmount = itemBaseTotal - discount;

                subTotal += itemBaseTotal;
                totalDiscount += discount;

                const gstRate = item.gstRate ?? 18;
                const gstAmount = (taxableAmount * gstRate) / 100;
                totalCGST += gstAmount / 2;
                totalSGST += gstAmount / 2;

                return {
                    itemId: item.itemId || null,
                    title: item.title || item.description || "Item",
                    description: item.description || null,
                    quantity: qty,
                    rate: rate,
                    gstRate,
                    total: taxableAmount, // Total after discount, before GST
                    hsnCode: item.hsnCode || null,
                    unit: item.unit || null,
                    discount: discount,
                };
            });

            const totalGST = totalCGST + totalSGST;
            const shipping = updateData.shippingCost || 0;
            const baseTotalAmount = subTotal - totalDiscount + totalGST + shipping;

            // TCS Calculation for Updates
            let tcsAmount = 0;
            let tcsSectionUsed = null;
            let tcsRateUsed = 0;

            const targetCustomerId = updateData.customerId || existingOrder.customerId;
            const dbCustomer = await prisma.customer.findUnique({
                where: { id: targetCustomerId }
            });

            if (dbCustomer?.tcsApplicable && dbCustomer?.tcsSection) {
                const now = existingOrder.orderDate || new Date();
                const startOfFY = now.getMonth() >= 3
                    ? new Date(now.getFullYear(), 3, 1)
                    : new Date(now.getFullYear() - 1, 3, 1);

                const aggregateData = await prisma.invoice.aggregate({
                    where: {
                        customerId: targetCustomerId,
                        companyId,
                        issueDate: { gte: startOfFY },
                        status: { notIn: ['draft'] }
                    },
                    _sum: { totalAmount: true }
                });
                const annualAggregate = aggregateData._sum.totalAmount || 0;

                const tcsResult = tcsService.calculateTCS({
                    amount: baseTotalAmount,
                    tcsSection: dbCustomer.tcsSection,
                    tcsRate: dbCustomer.tcsRate,
                    hasPan: !!dbCustomer.pan,
                    annualAggregate
                });

                tcsAmount = tcsResult.tcsAmount;
                tcsSectionUsed = tcsResult.tcsSection;
                tcsRateUsed = tcsResult.tcsRate;
            }

            updateData = {
                ...updateData,
                subTotal,
                cgst: totalCGST,
                sgst: totalSGST,
                totalGST,
                totalAmount: baseTotalAmount + tcsAmount,
                tcsAmount,
                tcsSection: tcsSectionUsed,
                tcsRate: tcsRateUsed,
            };

            // Delete existing items and create new ones
            await prisma.salesOrderItem.deleteMany({
                where: { salesOrderId: id },
            });

            await prisma.salesOrderItem.createMany({
                data: processedItems.map((item) => ({
                    ...item,
                    salesOrderId: id,
                })),
            });
        }

        const updatedOrder = await prisma.salesOrder.update({
            where: { id },
            data: updateData,
            include: {
                customer: true,
                items: true,
            },
        });

        res.json({
            success: true,
            message: "Sales order updated successfully",
            data: updatedOrder,
        });
    } catch (err) {
        handleError(res, err, "Failed to update sales order");
    }
};

/**
 * Delete sales order
 */
export const deleteSalesOrder = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const salesOrder = await prisma.salesOrder.findFirst({
            where: { id, companyId },
        });

        if (!salesOrder) {
            return res.status(404).json({
                success: false,
                message: "Sales order not found",
            });
        }

        // Only allow deletion of Draft orders
        if (salesOrder.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Can only delete sales orders in Draft status",
            });
        }

        await prisma.salesOrder.delete({ where: { id } });

        res.json({
            success: true,
            message: "Sales order deleted successfully",
        });
    } catch (err) {
        handleError(res, err, "Failed to delete sales order");
    }
};

// --------------------------------------
// Status & Workflow Operations
// --------------------------------------

/**
 * Confirm sales order (change status from Draft to Confirmed)
 */
export const confirmSalesOrder = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const salesOrder = await prisma.salesOrder.findFirst({
            where: { id, companyId },
        });

        if (!salesOrder) {
            return res.status(404).json({
                success: false,
                message: "Sales order not found",
            });
        }

        if (salesOrder.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft orders can be confirmed",
            });
        }

        const updatedOrder = await prisma.salesOrder.update({
            where: { id },
            data: { status: "Confirmed" },
            include: { customer: true, items: true },
        });

        // CREATE NOTIFICATION for sales order confirmed
        try {
            const userId = req.auth?.userId;
            const employeeId = req.auth?.employeeId;
            await notifySalesOrderConfirmed({
                companyId,
                userId,
                employeeId,
                salesOrder: updatedOrder,
                customer: updatedOrder.customer,
            });
        } catch (notifError) {
            console.error('Failed to create sales order confirmed notification:', notifError);
        }

        res.json({
            success: true,
            message: "Sales order confirmed successfully",
            data: updatedOrder,
        });
    } catch (err) {
        handleError(res, err, "Failed to confirm sales order");
    }
};

/**
 * Convert sales order to invoice - PRODUCTION GRADE
 * Standardized invoice number format: INV-YEAR-XXX
 */
export const convertToInvoice = async (req, res) => {
    const { id } = req.params;
    const companyId = req.auth.companyId;

    try {
        if (!companyId) {
            return res.status(401).json({ success: false, code: 'AUTH_NO_COMPANY', message: "Unauthorized: Company context required" });
        }

        const result = await OrderService.convertToInvoice(id, companyId, {
            userId: req.auth.userId,
            employeeId: req.auth.employeeId,
            requestId: req.headers['x-request-id']
        });

        res.status(200).json({
            success: true,
            message: "Sales order converted to invoice successfully",
            data: {
                invoiceId: result.invoice.id,
                invoiceNumber: result.invoice.invoiceNumber,
                salesOrderId: result.salesOrder.id,
                newStatus: result.salesOrder.status
            }
        });
    } catch (error) {
        console.error('[SalesOrder->Invoice Controller Error]', error);
        res.status(400).json({
            success: false,
            code: 'CONVERSION_FAILED',
            message: error.message || "Failed to convert sales order to invoice"
        });
    }
};

/**
 * Get sales order summary/stats for dashboard
 */
export const getSalesOrderSummary = async (req, res) => {
    try {
        const companyId = req.auth.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const [draft, confirmed, processing, completed, cancelled] = await Promise.all([
            prisma.salesOrder.count({ where: { companyId, status: "Draft" } }),
            prisma.salesOrder.count({ where: { companyId, status: "Confirmed" } }),
            prisma.salesOrder.count({ where: { companyId, status: "Processing" } }),
            prisma.salesOrder.count({ where: { companyId, status: "Completed" } }),
            prisma.salesOrder.count({ where: { companyId, status: "Cancelled" } }),
        ]);

        const openOrdersValue = await prisma.salesOrder.aggregate({
            where: { companyId, status: { in: ["Draft", "Confirmed", "Processing"] } },
            _sum: { totalAmount: true },
        });

        res.json({
            success: true,
            data: {
                statusCounts: { draft, confirmed, processing, completed, cancelled, total: draft + confirmed + processing + completed + cancelled },
                openOrdersValue: openOrdersValue._sum.totalAmount || 0,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch sales order summary");
    }
};

/**
 * DOWNLOAD SALES ORDER PDF (Standardized Pre-signed URL Pattern)
 */
export const downloadSalesOrderPDF = async (req, res) => {
    try {
        const { companyId } = req.auth || req.context;
        const { id } = req.params;

        const order = await prisma.salesOrder.findFirst({
            where: { id, companyId },
            include: {
                customer: true,
                items: {
                    include: { item: true }
                },
                company: true
            }
        });

        if (!order) {
            return res.status(404).json({ success: false, message: "Sales Order not found" });
        }

        // Auto-generate PDF if missing (fallback)
        if (!order.pdfUrl) {
            try {
                const pdfBuffer = await generateSalesOrderPDFBuffer(order);
                const fileName = `SO_${order.orderNumber}.pdf`;
                const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "sales-orders");

                await prisma.salesOrder.update({
                    where: { id },
                    data: {
                        pdfUrl,
                        pdfStatus: "ready",
                        pdfGeneratedAt: new Date()
                    },
                });
                order.pdfUrl = pdfUrl;
            } catch (pdfError) {
                console.error("❌ Failed to auto-generate missing Sales Order PDF:", pdfError.message);
                return res.status(400).json({ success: false, message: "Sales Order PDF generation failed" });
            }
        }

        // Generate pre-signed URL (expiring in 5 minutes)
        try {
            const presignedUrl = await generateDownloadUrl(order.pdfUrl, 300);
            return res.json({
                success: true,
                downloadUrl: presignedUrl,
                orderNumber: order.orderNumber,
                expiresIn: 300
            });
        } catch (urlError) {
            console.error("❌ Failed to generate pre-signed URL for Sales Order:", urlError.message);
            return res.status(500).json({ success: false, message: "Failed to generate download link" });
        }
    } catch (err) {
        console.error("❌ downloadSalesOrderPDF error:", err.message);
        res.status(500).json({ success: false, message: "Error downloading sales order PDF", error: err.message });
    }
};

export default {
    createSalesOrder,
    getAllSalesOrders,
    getSalesOrderById,
    updateSalesOrder,
    deleteSalesOrder,
    confirmSalesOrder,
    convertToInvoice,
    getSalesOrderSummary,
    downloadSalesOrderPDF
};
