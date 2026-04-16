import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("order-service");
import InventoryService from "../inventory/inventoryService.js";
import DocumentNumberService from "../document/documentNumberService.js";
import doubleEntryService from "../accounting/doubleEntryService.js";
import {
    notifySalesOrderConverted,
    notifyInvoiceCreated,
} from "../notification/notificationEventEmitter.js";
import { generateInvoicePDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3 } from "../../utils/invoice/s3Upload.js";
import { autoScheduleInvoiceReminders } from "../reminder/autoScheduleService.js";

/**
 * Service to handle Sales Order lifecycle and conversions
 */
class OrderService {
    /**
     * Converts a Sales Order to an Invoice
     * Handles: validations, inventory, GST, advance deposits, and ledger entries.
     */
    async convertToInvoice(salesOrderId, companyId, options = {}) {
        const { userId, employeeId, requestId = `REQ-${Date.now()}` } = options;

        const log = (level, message, data = {}) => {
            const logEntry = { timestamp: new Date().toISOString(), requestId, salesOrderId, companyId, message, ...data };
            if (level === 'error') console.error('[OrderService:convertToInvoice]', JSON.stringify(logEntry));
            else logger.info(`[OrderService:convertToInvoice] ${JSON.stringify(logEntry)}`);
        };

        log('info', 'Starting conversion process');

        // 1. Fetch sales order with items
        const salesOrder = await prisma.salesOrder.findFirst({
            where: { id: salesOrderId, companyId },
            include: {
                customer: { select: { id: true, name: true, email: true, gstin: true, state: true } },
                items: { include: { item: { select: { id: true, title: true, sku: true, quantity: true } } } }
            }
        });

        if (!salesOrder) {
            throw new Error("Sales order not found");
        }

        // 2. Status validation
        const validStatuses = ['Confirmed', 'Processing'];
        if (!validStatuses.includes(salesOrder.status)) {
            throw new Error(`Cannot invoice order in ${salesOrder.status} status`);
        }

        if (!salesOrder.items || salesOrder.items.length === 0) {
            throw new Error("Sales order has no items to invoice");
        }

        // 3. Calculate remaining quantities to invoice
        const itemsToInvoice = salesOrder.items.map(item => ({
            ...item,
            remainingQuantity: item.quantity - (item.quantityInvoiced || 0),
            canInvoice: (item.quantity - (item.quantityInvoiced || 0)) > 0
        })).filter(item => item.canInvoice);

        if (itemsToInvoice.length === 0) {
            throw new Error("All items have already been invoiced");
        }

        // 4. Calculate advance deposits
        const advancePayments = await prisma.payment.findMany({
            where: {
                salesOrderId: salesOrderId,
                status: 'Success',
                type: 'ADVANCE_DEPOSIT'
            }
        });

        const totalAdvance = advancePayments.reduce((sum, p) => sum + p.amount, 0);
        log('info', `Found ${advancePayments.length} advance payments totaling ₹${totalAdvance}`);

        // 5. Database Transaction
        const result = await prisma.$transaction(async (tx) => {
            // Generate invoice number
            const invoiceNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'INVOICE', 3);

            // Calculate invoice totals
            let subTotal = 0; // Sum of itemBaseTotal (qty * rate)
            let totalDiscount = 0; // Sum of discounts applied to items
            let totalCGST = 0;
            let totalSGST = 0;
            let totalIGST = 0;

            const invoiceItems = itemsToInvoice.map(item => {
                const qty = item.remainingQuantity;
                const discount = Number(item.discount || 0);
                const itemBaseTotal = qty * item.rate; // Total before discount
                const taxableAmount = itemBaseTotal - discount; // Amount on which GST is calculated

                subTotal += itemBaseTotal;
                totalDiscount += discount;

                const gstRate = item.gstRate ?? 18;
                const gstAmount = (taxableAmount * gstRate) / 100;
                const isInterState = salesOrder.isInterState || false;
                if (isInterState) {
                    totalIGST += gstAmount;
                } else {
                    totalCGST += gstAmount / 2;
                    totalSGST += gstAmount / 2;
                }

                return {
                    itemId: item.itemId,
                    title: item.title || item.description || "Item",
                    description: item.description || item.title || "Item",
                    quantity: qty,
                    rate: item.rate,
                    gstRate: gstRate,
                    discount: discount,
                    total: taxableAmount, // Total after discount, before GST
                    hsnCode: item.hsnCode || null,
                    unit: item.unit || null
                };
            });

            const totalGST = totalCGST + totalSGST + totalIGST;
            const totalAmount = subTotal - totalDiscount + totalGST;

            // Create invoice
            const invoice = await tx.invoice.create({
                data: {
                    companyId,
                    customerId: salesOrder.customerId,
                    invoiceNumber,
                    issueDate: new Date(),
                    dueDate: salesOrder.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                    subTotal,
                    cgst: totalCGST,
                    sgst: totalSGST,
                    igst: totalIGST,
                    totalGST,
                    totalAmount,
                    currency: salesOrder.currency || "INR",
                    exchangeRate: salesOrder.exchangeRate || 1.0,
                    notes: [salesOrder.notes, `Converted from Sales Order: ${salesOrder.orderNumber}`].filter(Boolean).join('\n\n'),
                    status: totalAdvance >= totalAmount ? 'Paid' : (totalAdvance > 0 ? 'PartiallyPaid' : 'Unpaid'),
                    paidAmount: totalAdvance,
                    depositApplied: totalAdvance,
                    // ===== Transport Details Propagation =====
                    vehicleNumber: salesOrder.vehicleNumber || null,
                    driverName: salesOrder.driverName || null,
                    driverLicense: salesOrder.driverLicense || null,
                    driverMobile: salesOrder.driverMobile || null,
                    truckOwner: salesOrder.truckOwner || null,
                    engineNumber: salesOrder.engineNumber || null,
                    chassisNumber: salesOrder.chassisNumber || null,
                    transporterName: salesOrder.transporterName || null,
                    transporterPhone: salesOrder.transporterPhone || null,
                    biltyNumber: salesOrder.biltyNumber || null,
                    saleOrderNumber: salesOrder.orderNumber || salesOrder.saleOrderNumber || null,
                    reverseCharge: salesOrder.reverseCharge || false,
                    salesPersonName: salesOrder.salesPersonName || null,
                    // ===== Shipping Address Propagation =====
                    shippingName: salesOrder.shippingName || null,
                    shippingAddress: salesOrder.shippingAddress || null,
                    shippingCity: salesOrder.shippingCity || null,
                    shippingState: salesOrder.shippingState || null,
                    shippingPincode: salesOrder.shippingPincode || null,
                    shippingGstin: salesOrder.shippingGstin || null,
                    shippingPhone: salesOrder.shippingPhone || null,
                    items: { create: invoiceItems }
                },
                include: { customer: { select: { id: true, name: true, email: true } }, items: true }
            });

            // Liquidate advance payments
            if (advancePayments.length > 0) {
                await tx.payment.updateMany({
                    where: { id: { in: advancePayments.map(p => p.id) } },
                    data: {
                        invoiceId: invoice.id,
                        type: 'INVOICE_PAYMENT'
                    }
                });
            }

            // Update Sales Order Item quantities
            for (const item of itemsToInvoice) {
                await tx.salesOrderItem.update({
                    where: { id: item.id },
                    data: { quantityInvoiced: { increment: item.remainingQuantity } }
                });
            }

            // Deduct stock
            for (const item of itemsToInvoice) {
                if (item.itemId) {
                    await InventoryService.recordMovement(tx, {
                        itemId: item.itemId,
                        quantity: -Number(item.remainingQuantity),
                        type: 'Sale',
                        referenceType: 'invoice',
                        referenceId: invoiceNumber,
                        companyId,
                        notes: `Stock deducted during conversion from Sales Order ${salesOrder.orderNumber}`
                    });
                }
            }

            // Update Sales Order status
            const updatedItems = await tx.salesOrderItem.findMany({ where: { salesOrderId } });
            const allInvoiced = updatedItems.every(item => item.quantityInvoiced >= item.quantity);
            const newStatus = allInvoiced ? 'Completed' : 'Processing';

            const updatedSalesOrder = await tx.salesOrder.update({
                where: { id: salesOrderId },
                data: { status: newStatus },
                select: { id: true, orderNumber: true, status: true }
            });

            return { invoice, salesOrder: updatedSalesOrder, invoiceNumber };
        }, { maxWait: 10000, timeout: 30000 });

        // Generate PDF synchronously in background (post-transaction)
        setImmediate(async () => {
            try {
                const fullInvoice = await prisma.invoice.findUnique({
                    where: { id: result.invoice.id },
                    include: { customer: true, items: true, company: true },
                });
                const pdfBuffer = await generateInvoicePDFBuffer(fullInvoice);
                const fileName = `${result.invoice.invoiceNumber}.pdf`;
                const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

                await prisma.invoice.update({
                    where: { id: result.invoice.id },
                    data: {
                        pdfUrl,
                        pdfStatus: "ready",
                        pdfGeneratedAt: new Date()
                    },
                });
                log('info', `PDF generated and uploaded for converted invoice: ${pdfUrl}`);
            } catch (pdfError) {
                log('error', `PDF generation failed for converted invoice: ${pdfError.message}`);
                await prisma.invoice.update({
                    where: { id: result.invoice.id },
                    data: { pdfStatus: "failed", pdfError: pdfError.message },
                });
            }
        });

        // 6. Post-transaction tasks (Ledger & Notifications)
        setImmediate(async () => {
            try {
                // Create Ledger Entry
                await doubleEntryService.createSalesInvoiceEntry(result.invoice, companyId);

                // Trigger Notifications
                await notifySalesOrderConverted({
                    companyId,
                    userId,
                    employeeId,
                    salesOrder: result.salesOrder,
                    invoice: { id: result.invoice.id, invoiceNumber: result.invoiceNumber },
                });

                await notifyInvoiceCreated({
                    companyId,
                    userId,
                    employeeId,
                    invoice: result.invoice
                });

                // ✅ AUTO-SCHEDULE REMINDERS for converted invoice
                if (result.invoice.status !== 'Paid') {
                    try {
                        const scheduleResult = await autoScheduleInvoiceReminders(result.invoice.id, companyId, {
                            preset: 'GENTLE_ESCALATION',
                            channel: 'whatsapp'
                        });

                        if (scheduleResult.success) {
                            log('info', `Auto-scheduled reminders for converted invoice ${result.invoiceNumber}`);
                        } else {
                            log('warn', `Skipped auto-scheduling for converted invoice ${result.invoiceNumber}: ${scheduleResult.message}`);
                        }
                    } catch (reminderError) {
                        log('error', `Failed to auto-schedule reminders for converted invoice: ${reminderError.message}`);
                    }
                }

                log('info', 'Post-conversion tasks completed');
            } catch (err) {
                log('error', `Async post-conversion tasks failed: ${err.message}`);
            }
        });

        return result;
    }
}

export default new OrderService();
