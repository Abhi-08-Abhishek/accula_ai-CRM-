import DocumentNumberService from '../../services/document/documentNumberService.js';
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { aiInsightsService } from "../../services/gst-ai/aiInsightsService.js";
import { notifyPurchaseOrderSent, notifyPurchaseOrderCreated, notifyBillCreated } from "../../services/notification/notificationEventEmitter.js";
import { formatCurrency, getCurrencySymbol } from "../../utils/formatCurrency.js";
import auditService from "../../services/audit/AuditService.js";
import { generatePurchaseOrderPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3, generateDownloadUrl } from "../../utils/invoice/s3Upload.js";

const logger = createLogger('purchaseOrderController');

// CREATE PURCHASE ORDER
export const createPurchaseOrder = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const {
            vendorId,
            referenceNumber,
            date,
            expectedDate,
            items,
            notes,
            terms,
            deliveryAddress,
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
        } = req.body;

        if (!companyId) return res.status(400).json({ success: false, message: "No active company selected" });
        if (!vendorId) return res.status(400).json({ success: false, message: "Vendor is required" });

        // Get createdById
        let createdById = userId;
        if (!createdById) {
            const company = await prisma.company.findUnique({ where: { id: companyId }, select: { createdById: true } });
            createdById = company?.createdById;
        }

        // Verify vendor
        const vendor = await prisma.vendor.findFirst({ where: { id: vendorId, companyId } });
        if (!vendor) return res.status(404).json({ success: false, message: "Vendor not found" });

        // Get company settings for prefix and currency
        const companySettings = await prisma.company.findUnique({
            where: { id: companyId },
            select: { poNumberPrefix: true, baseCurrency: true }
        });
        const prefix = companySettings?.poNumberPrefix || 'PO-';
        const currency = companySettings?.baseCurrency || 'INR';

        // Generate PO number atomically via service
        const poNumber = await prisma.$transaction(async (tx) => {
            return await DocumentNumberService.generateNextNumber(tx, companyId, 'PURCHASE_ORDER');
        });

        // Calculate totals
        let subtotal = 0, taxAmount = 0;
        if (items?.length) {
            items.forEach(item => {
                const lineTotal = (item.quantity || 1) * (item.rate || 0);
                subtotal += lineTotal;
                taxAmount += lineTotal * ((item.taxRate || 0) / 100);
            });
        }
        const totalAmount = subtotal + taxAmount;

        const purchaseOrder = await prisma.purchaseOrder.create({
            data: {
                companyId,
                vendorId,
                poNumber,
                referenceNumber,
                date: date ? new Date(date) : new Date(),
                expectedDate: expectedDate ? new Date(expectedDate) : null,
                subtotal,
                taxAmount,
                totalAmount,
                notes,
                terms,
                deliveryAddress,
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
                items: items?.length ? {
                    create: items.map(item => ({
                        itemId: item.itemId || null,
                        title: item.title || item.description || "Item", // Support title
                        description: item.description || item.title || "Item",
                        quantity: item.quantity || 1,
                        rate: item.rate || 0,
                        taxRate: item.taxRate || 0,
                        amount: (item.quantity || 1) * (item.rate || 0) * (1 + (item.taxRate || 0) / 100),
                        hsnCode: item.hsnCode || null,
                        unit: item.unit || null
                    }))
                } : undefined
            },
            include: { vendor: true, items: true }
        });

        // Trigger Internal Notification (Async)
        notifyPurchaseOrderCreated({
            companyId,
            userId: createdById,
            purchaseOrder
        }).catch(err => logger.error("PO Creation notification failed:", err));

        res.status(201).json({ success: true, purchaseOrder });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logDocumentAction({
                    document: purchaseOrder,
                    type: 'purchaseOrder',
                    action: 'CREATE',
                    userId,
                    req
                });
            } catch (auditError) {
                console.error("❌ Audit logging failed for purchase order creation:", auditError.message);
            }
        });
    } catch (err) {
        logger.error("createPurchaseOrder error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL PURCHASE ORDERS
export const getAllPurchaseOrders = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const { status, vendorId } = req.query;

        // Build the where clause
        const where = { companyId };

        // Support comma-separated status filter (e.g., "Sent,Partial,Received")
        if (status) {
            const statuses = status.split(',').map(s => s.trim());
            if (statuses.length === 1) {
                where.status = statuses[0];
            } else {
                where.status = { in: statuses };
            }
        }

        if (vendorId) {
            where.vendorId = vendorId;
        }

        const purchaseOrders = await prisma.purchaseOrder.findMany({
            where,
            orderBy: { createdAt: "desc" },
            include: {
                vendor: { select: { id: true, name: true, vendorCode: true } },
                vendorPayments: {
                    select: { id: true, amount: true, status: true }
                }
            }
        });

        res.json({ success: true, purchaseOrders });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET PAYABLE PURCHASE ORDERS (Enterprise P2P - POs in payment queue)
export const getPayablePurchaseOrders = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const { vendorId } = req.query;

        // Enterprise P2P: Only POs that vendor has ACCEPTED should be payable
        // Workflow: Draft â†’ Sent â†’ Acknowledged (vendor accepts) â†’ Payment eligible
        const where = {
            companyId,
            status: {
                in: [
                    'Acknowledged',     // Vendor accepted - NOW ready for payment
                    'PartialReceived',  // Some goods received
                    'Received',         // All goods received
                    'ReadyForBilling',  // GRN approved, awaiting invoice
                    'Billed',           // Invoice matched
                    'PartialPaid'       // Partial payment made
                ]
            }
        };
        if (vendorId) {
            where.vendorId = vendorId;
        }

        const purchaseOrders = await prisma.purchaseOrder.findMany({
            where,
            orderBy: { createdAt: "desc" },
            include: {
                vendor: { select: { id: true, name: true, vendorCode: true, email: true } },
                vendorPayments: {
                    where: { status: { in: ['Approved', 'Success'] } },
                    select: { id: true, amount: true, status: true, paymentDate: true }
                },
                goodsReceipts: {
                    select: { id: true, grnNumber: true, status: true, totalQuantityReceived: true }
                }
            }
        });

        // Calculate outstanding amounts and enrich with payment info
        // STRICT P2P: Only show POs with GRN as payable
        const payablePOs = purchaseOrders.filter(po => {
            const paidAmount = po.vendorPayments?.reduce((sum, p) => sum + p.amount, 0) || 0;
            const outstanding = po.totalAmount - paidAmount;
            const hasGRN = po.goodsReceipts?.length > 0;

            // ONLY return POs that have outstanding balance AND have GRN
            return outstanding > 0 && hasGRN;
        }).map(po => {
            const paidAmount = po.vendorPayments?.reduce((sum, p) => sum + p.amount, 0) || 0;
            const outstanding = po.totalAmount - paidAmount;
            const hasGRN = po.goodsReceipts?.length > 0;
            const grnComplete = po.goodsReceipts?.some(grn => grn.status === 'FullyReceived' || grn.status === 'Inspected');

            return {
                ...po,
                paidAmount,
                outstandingAmount: outstanding,
                paymentProgress: paidAmount > 0 ? Math.round((paidAmount / po.totalAmount) * 100) : 0,
                hasGRN,
                grnComplete,
                readyForPayment: hasGRN // STRICT: Only ready if GRN exists
            };
        });

        res.json({
            success: true,
            purchaseOrders: payablePOs,
            total: payablePOs.length,
            summary: {
                totalOutstanding: payablePOs.reduce((sum, po) => sum + po.outstandingAmount, 0),
                withGRN: payablePOs.filter(po => po.hasGRN).length,
                pendingGRN: payablePOs.filter(po => !po.hasGRN).length
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET PURCHASE ORDER BY ID
export const getPurchaseOrderById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const purchaseOrder = await prisma.purchaseOrder.findFirst({
            where: {
                companyId,
                OR: [
                    { id: id },
                    { poNumber: id }
                ]
            },
            include: { vendor: true, items: true }
        });

        if (!purchaseOrder) return res.status(404).json({ success: false, message: "Purchase order not found" });

        // AI Analysis
        let aiAnalysis = null;
        if (req.query.aiAnalysis === 'true' && aiInsightsService.isAvailable()) {
            aiAnalysis = await aiInsightsService.generateOrderAnalysis('Purchase Order', purchaseOrder);
        }

        res.json({ success: true, purchaseOrder: { ...purchaseOrder, aiAnalysis } });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE PURCHASE ORDER
export const updatePurchaseOrder = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            referenceNumber,
            expectedDate,
            notes,
            terms,
            deliveryAddress,
            status,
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
        } = req.body;

        const existing = await prisma.purchaseOrder.findFirst({ where: { id, companyId } });
        if (!existing) return res.status(404).json({ success: false, message: "Purchase order not found" });

        // Only allow updates when in Draft status
        if (existing.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Can only update purchase orders in Draft status",
            });
        }

        const purchaseOrder = await prisma.purchaseOrder.update({
            where: { id },
            data: {
                referenceNumber,
                expectedDate: expectedDate ? new Date(expectedDate) : undefined,
                notes,
                terms,
                deliveryAddress,
                status,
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
            },
            include: { vendor: true, items: true }
        });

        res.json({ success: true, purchaseOrder });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE PURCHASE ORDER
export const deletePurchaseOrder = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.purchaseOrder.findFirst({ where: { id, companyId } });
        if (!existing) return res.status(404).json({ success: false, message: "Purchase order not found" });

        await prisma.purchaseOrder.delete({ where: { id } });
        res.json({ success: true, message: "Purchase order deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};



// SEND PO TO VENDOR (Enterprise P2P - Send email notification)
export const sendToVendor = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        // Get PO with vendor and company details (including branding)
        const po = await prisma.purchaseOrder.findFirst({
            where: { id, companyId },
            include: {
                vendor: true,
                items: true,
                company: {
                    select: {
                        name: true,
                        email: true,
                        logoUrl: true,
                        baseCurrency: true,
                        primaryColor: true,
                        appName: true,
                        noreplyEmail: true,
                        supportEmail: true
                    }
                }
            }
        });

        // Company branding settings
        const currency = po?.company?.baseCurrency || 'INR';
        const brandColor = po?.company?.primaryColor || '#4F46E5';
        const appName = po?.company?.appName || 'Accula';
        const noreplyEmail = po?.company?.noreplyEmail || process.env.EMAIL_FROM || 'noreply@accula.ai';

        if (!po) {
            return res.status(404).json({ success: false, message: "Purchase order not found" });
        }

        if (!['Draft', 'Approved', 'PendingApproval'].includes(po.status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot send PO in ${po.status} status. Only Draft or Approved POs can be sent.`
            });
        }

        // Check if vendor has email - we'll still proceed but skip email if missing
        const hasEmail = !!po.vendor?.email;

        // Update PO status to Sent
        await prisma.purchaseOrder.update({
            where: { id },
            data: {
                status: "Sent",
                vendorViewedAt: null // Reset in case of resend
            }
        });

        // Only send email if vendor has email address
        if (hasEmail) {
            const vendorPortalUrl = process.env.FRONTEND_URL;
            if (!vendorPortalUrl) {
                logger.error('FRONTEND_URL environment variable is not set');
                return res.status(500).json({ success: false, message: 'Server configuration error: FRONTEND_URL not set' });
            }
            const portalLink = `${vendorPortalUrl}/vendor-portal`;

            // Format items for email with dynamic currency
            const currencySymbol = getCurrencySymbol(currency);
            const itemsHtml = po.items.map((item, idx) => `
            <tr>
                <td style="padding: 8px; border-bottom: 1px solid #eee;">${idx + 1}</td>
                <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.description || 'Item'}</td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${formatCurrency(item.rate, currency)}</td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${formatCurrency(item.amount, currency)}</td>
            </tr>
        `).join('');

            // Send email to vendor with dynamic branding
            const emailHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; background: #f9fafb; padding: 20px;">
                <div style="background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                    <div style="background: ${brandColor}; color: white; padding: 24px;">
                        <h1 style="margin: 0; font-size: 24px;">ðŸ“‹ New Purchase Order</h1>
                        <p style="margin: 8px 0 0 0; opacity: 0.9;">From ${po.company.name}</p>
                    </div>
                    
                    <div style="padding: 24px;">
                        <p>Dear ${po.vendor.name},</p>
                        <p>You have received a new purchase order. Please review the details below:</p>
                        
                        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
                            <table style="width: 100%;">
                                <tr>
                                    <td><strong>PO Number:</strong></td>
                                    <td style="text-align: right;">${po.poNumber}</td>
                                </tr>
                                <tr>
                                    <td><strong>Date:</strong></td>
                                    <td style="text-align: right;">${new Date(po.date).toLocaleDateString('en-IN')}</td>
                                </tr>
                                ${po.expectedDate ? `
                                <tr>
                                    <td><strong>Expected Delivery:</strong></td>
                                    <td style="text-align: right;">${new Date(po.expectedDate).toLocaleDateString('en-IN')}</td>
                                </tr>
                                ` : ''}
                            </table>
                        </div>

                        <h3 style="margin-top: 24px; margin-bottom: 12px;">Order Items</h3>
                        <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 8px;">
                            <thead style="background: #f9fafb;">
                                <tr>
                                    <th style="padding: 12px 8px; text-align: left;">#</th>
                                    <th style="padding: 12px 8px; text-align: left;">Description</th>
                                    <th style="padding: 12px 8px; text-align: center;">Qty</th>
                                    <th style="padding: 12px 8px; text-align: right;">Rate</th>
                                    <th style="padding: 12px 8px; text-align: right;">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${itemsHtml}
                            </tbody>
                            <tfoot style="background: #f3f4f6;">
                                <tr>
                                    <td colspan="4" style="padding: 12px 8px; text-align: right;"><strong>Subtotal:</strong></td>
                                    <td style="padding: 12px 8px; text-align: right;"><strong>${formatCurrency(po.subtotal, currency)}</strong></td>
                                </tr>
                                ${po.taxAmount > 0 ? `
                                <tr>
                                    <td colspan="4" style="padding: 8px; text-align: right;">Tax:</td>
                                    <td style="padding: 8px; text-align: right;">${formatCurrency(po.taxAmount, currency)}</td>
                                </tr>
                                ` : ''}
                                <tr style="font-size: 18px; background: ${brandColor}; color: white;">
                                    <td colspan="4" style="padding: 12px 8px; text-align: right;"><strong>Total:</strong></td>
                                    <td style="padding: 12px 8px; text-align: right;"><strong>${formatCurrency(po.totalAmount, currency)}</strong></td>
                                </tr>
                            </tfoot>
                        </table>

                        ${po.notes ? `
                        <div style="margin-top: 24px;">
                            <h4 style="margin-bottom: 8px;">Notes:</h4>
                            <p style="background: #fffbeb; padding: 12px; border-radius: 6px; margin: 0;">${po.notes}</p>
                        </div>
                        ` : ''}

                        <div style="margin-top: 32px; text-align: center;">
                            <a href="${portalLink}" style="background: ${brandColor}; color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
                                ðŸ”“ Access Vendor Portal
                            </a>
                            <p style="margin-top: 12px; color: #6b7280; font-size: 14px;">
                                Log in to accept or decline this purchase order
                            </p>
                        </div>
                    </div>

                    <div style="background: #f9fafb; padding: 16px 24px; text-align: center; color: #6b7280; font-size: 12px;">
                        <p style="margin: 0;">This email was sent by ${po.company.name} via ${appName}</p>
                        <p style="margin: 8px 0 0 0;">If you have questions, contact ${po.company.supportEmail || po.company.email || 'the company directly'}</p>
                    </div>
                </div>
            </div>
        `;

            // Import email transporter
            const transporter = (await import('../../config/admin/email.js')).default;

            try {
                await transporter.sendMail({
                    from: noreplyEmail,
                    to: po.vendor.email,
                    subject: `ðŸ“‹ Purchase Order ${po.poNumber} from ${po.company.name}`,
                    html: emailHtml
                });

                logger.info(`PO ${po.poNumber} sent to vendor ${po.vendor.email}`);
            } catch (emailErr) {
                logger.error('Failed to send email:', emailErr);
                // Don't fail the request if email fails - PO is already updated
            }
        } // End of if (hasEmail)

        res.json({
            success: true,
            message: hasEmail
                ? `Purchase order ${po.poNumber} sent to ${po.vendor.name} (${po.vendor.email})`
                : `Purchase order ${po.poNumber} is now visible on vendor portal. Email notification skipped (no email address).`,
            emailSent: hasEmail,
            purchaseOrder: { id: po.id, poNumber: po.poNumber, status: 'Sent' }
        });

        // Trigger notification for company
        notifyPurchaseOrderSent({
            companyId,
            userId: req.auth.userId,
            employeeId: req.auth.employeeId,
            purchaseOrder: po,
            vendor: po.vendor
        }).catch(err => console.error("Notification trigger fail:", err));
    } catch (err) {
        logger.error("sendToVendor error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET COMMENTS FOR PURCHASE ORDER (Admin)
export const getPOComments = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        // Verify PO belongs to company
        const po = await prisma.purchaseOrder.findFirst({
            where: { id, companyId }
        });

        if (!po) {
            return res.status(404).json({ success: false, message: "Purchase order not found" });
        }

        // Get comments
        const comments = await prisma.pOComment.findMany({
            where: { purchaseOrderId: id },
            orderBy: { createdAt: "asc" }
        });

        res.json({ success: true, comments });
    } catch (err) {
        logger.error("getPOComments error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ADD COMMENT TO PURCHASE ORDER (Admin)
export const addPOComment = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { message } = req.body;

        if (!message || message.trim().length === 0) {
            return res.status(400).json({ success: false, message: "Comment message is required" });
        }

        // Verify PO belongs to company
        const po = await prisma.purchaseOrder.findFirst({
            where: { id, companyId },
            include: { company: { select: { name: true } } }
        });

        if (!po) {
            return res.status(404).json({ success: false, message: "Purchase order not found" });
        }

        // Get author name
        let authorName = "Admin";
        if (userId) {
            const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
            if (user) authorName = user.name;
        } else if (employeeId) {
            const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { name: true } });
            if (employee) authorName = employee.name;
        }

        // Create comment
        const comment = await prisma.pOComment.create({
            data: {
                purchaseOrderId: id,
                companyId,
                authorType: "company",
                authorId: userId || employeeId,
                authorName,
                message: message.trim()
            }
        });

        logger.info(`Comment added to PO ${po.poNumber} by ${authorName}`);
        res.json({ success: true, message: "Comment added successfully", comment });
    } catch (err) {
        logger.error("addPOComment error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// CONVERT PURCHASE ORDER TO BILL (Enterprise P2P - One-click bill creation)
export const convertToBill = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { id } = req.params;

        // Get PO with items and vendor
        const po = await prisma.purchaseOrder.findFirst({
            where: { id, companyId },
            include: {
                vendor: true,
                items: true
            }
        });

        if (!po) {
            return res.status(404).json({ success: false, message: "Purchase order not found" });
        }

        // Validate PO status - must be Acknowledged or Sent
        const validStatuses = ['Sent', 'Acknowledged', 'PartialReceived', 'Received'];
        if (!validStatuses.includes(po.status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot convert PO in ${po.status} status. PO must be in Sent, Acknowledged, or Received status.`
            });
        }

        // Check if already converted
        const existingBill = await prisma.vendorTransaction.findFirst({
            where: {
                companyId,
                vendorId: po.vendorId,
                metadata: { path: ['sourcePurchaseOrderId'], equals: po.id }
            }
        });

        if (existingBill) {
            return res.status(400).json({
                success: false,
                message: `This PO has already been converted to Bill ${existingBill.referenceNumber}`
            });
        }

        // Get createdById
        let createdBy = userId;
        if (!createdBy) {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { createdById: true }
            });
            createdBy = company?.createdById;
        }

        // Import required services
        const DocumentNumberService = (await import('../../services/document/documentNumberService.js')).default;
        const doubleEntryService = (await import('../../services/accounting/doubleEntryService.js')).default;

        // Generate bill reference number
        const billNumber = await prisma.$transaction(async (tx) => {
            return await DocumentNumberService.generateNextNumber(tx, companyId, 'BILL');
        });

        // Create Bill (VendorTransaction)
        const bill = await prisma.vendorTransaction.create({
            data: {
                vendorId: po.vendorId,
                companyId,
                transactionType: "Purchase",
                referenceNumber: billNumber,
                date: new Date(),
                dueDate: po.expectedDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
                amount: po.subtotal || po.totalAmount,
                gstAmount: po.taxAmount || 0,
                totalAmount: po.totalAmount,
                balanceAmount: po.totalAmount,
                paidAmount: 0,
                status: "AwaitingApproval",
                description: `Bill from PO ${po.poNumber}`,
                notes: po.notes,
                metadata: {
                    items: po.items.map(item => ({
                        itemId: item.itemId,
                        description: item.description,
                        quantity: item.quantity,
                        rate: item.rate,
                        gstRate: item.taxRate || 0,
                        amount: item.amount
                    })),
                    sourcePurchaseOrderId: po.id,
                    sourcePONumber: po.poNumber,
                    isSaaSInitiated: true
                },
                createdBy
            },
            include: { vendor: true }
        });

        // Update Vendor Outstanding
        await prisma.vendor.update({
            where: { id: po.vendorId, companyId },
            data: {
                outstandingAmount: { increment: po.totalAmount },
                totalPurchases: { increment: po.totalAmount },
                lastPurchaseDate: new Date()
            }
        });

        // Update PO status to Billed
        await prisma.purchaseOrder.update({
            where: { id },
            data: { status: "Billed" }
        });

        // Create double-entry ledger entries
        try {
            await doubleEntryService.createVendorBillEntry({
                id: bill.id,
                vendorId: bill.vendorId,
                totalAmount: bill.totalAmount,
                gstAmount: bill.gstAmount,
                referenceNumber: bill.referenceNumber,
                date: bill.date,
                description: bill.description
            }, companyId);
        } catch (ledgerError) {
            logger.error("Failed to create ledger entry for PO-to-Bill conversion:", ledgerError.message);
        }

        logger.info(`PO ${po.poNumber} converted to Bill ${billNumber}`);

        // Trigger Bill Notification for Vendor Acknowledgement
        notifyBillCreated({
            companyId,
            userId,
            bill,
            vendor: bill.vendor
        }).catch(err => logger.error("Bill creation notification failed:", err));

        res.status(201).json({
            success: true,
            message: `Purchase order ${po.poNumber} successfully converted to Bill ${billNumber}`,
            bill: {
                id: bill.id,
                referenceNumber: bill.referenceNumber,
                totalAmount: bill.totalAmount,
                status: bill.status
            },
            purchaseOrder: {
                id: po.id,
                poNumber: po.poNumber,
                newStatus: "Billed"
            }
        });
    } catch (err) {
        logger.error("convertToBill error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};
/**
 * DOWNLOAD PURCHASE ORDER PDF (Standardized Pre-signed URL Pattern)
 */
export const downloadPurchaseOrderPDF = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const order = await prisma.purchaseOrder.findFirst({
            where: { id, companyId },
            include: {
                vendor: true,
                items: {
                    include: { item: true }
                },
                company: true
            }
        });

        if (!order) {
            return res.status(404).json({ success: false, message: "Purchase Order not found" });
        }

        // Auto-generate PDF if missing (fallback)
        if (!order.pdfUrl) {
            try {
                const pdfBuffer = await generatePurchaseOrderPDFBuffer(order);
                const fileName = `PO_${order.poNumber}.pdf`;
                const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "purchase-orders");

                await prisma.purchaseOrder.update({
                    where: { id },
                    data: {
                        pdfUrl,
                        pdfStatus: "ready",
                        pdfGeneratedAt: new Date()
                    },
                });
                order.pdfUrl = pdfUrl;
            } catch (pdfError) {
                console.error("❌ Failed to auto-generate missing Purchase Order PDF:", pdfError.message);
                return res.status(400).json({ success: false, message: "Purchase Order PDF generation failed" });
            }
        }

        // Generate pre-signed URL (expiring in 5 minutes)
        try {
            const presignedUrl = await generateDownloadUrl(order.pdfUrl, 300);
            return res.json({
                success: true,
                downloadUrl: presignedUrl,
                poNumber: order.poNumber,
                expiresIn: 300
            });
        } catch (urlError) {
            console.error("❌ Failed to generate pre-signed URL for Purchase Order:", urlError.message);
            return res.status(500).json({ success: false, message: "Failed to generate download link" });
        }
    } catch (err) {
        logger.error("❌ downloadPurchaseOrderPDF error:", err.message);
        res.status(500).json({ success: false, message: "Error downloading purchase order PDF", error: err.message });
    }
};

export default {
    createPurchaseOrder,
    getAllPurchaseOrders,
    getPayablePurchaseOrders,
    getPurchaseOrderById,
    updatePurchaseOrder,
    deletePurchaseOrder,
    sendToVendor,
    getPOComments,
    addPOComment,
    convertToBill,
    downloadPurchaseOrderPDF
};
