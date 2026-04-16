// src/services/notification/notificationEventEmitter.js
// Event-driven notification triggers for multi-tenant SaaS
import { createNotification, broadcastNotification } from "./notificationService.js";
import { createLogger } from "../../common/middleware/logger.js";
import prisma from "../../utils/prisma.js";
import { aiInsightsService } from "../gst-ai/aiInsightsService.js";

const logger = createLogger("notificationEvents");

/**
 * Helper to notify all company admins/members about an event.
 * Used for vendor-triggered actions.
 */
async function notifyCompany(params) {
    return broadcastNotification({
        ...params,
        targetType: "USERS", // Primary targets are company users
    }).catch(err => logger.error("notifyCompany failed:", err));
}

/**
 * Internal helper to narrate an event if AI is available
 */
async function _narrate(companyId, eventType, eventData, defaultTitle, defaultMessage) {
    try {
        const narration = await aiInsightsService.narrateEvent(companyId, eventType, eventData);
        return {
            title: narration?.title || defaultTitle,
            message: narration?.message || defaultMessage
        };
    } catch (err) {
        logger.warn(`Narration failed for ${eventType}: ${err.message}`);
        return { title: defaultTitle, message: defaultMessage };
    }
}

// ============================================================
// INVOICE NOTIFICATIONS
// ============================================================

export async function notifyInvoiceCreated({ companyId, userId, employeeId, invoice }) {
    const { title, message } = await _narrate(
        companyId,
        'INVOICE_CREATED',
        { invoiceNumber: invoice.invoiceNumber, amount: invoice.totalAmount },
        "Invoice Created",
        `Invoice ${invoice.invoiceNumber} for ₹${invoice.totalAmount?.toLocaleString()} has been created.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "INVOICE_CREATED",
        title,
        message,
        actionUrl: `/invoices/${invoice.id}`,
        actionLabel: "View Invoice",
        referenceType: "INVOICE",
        referenceId: invoice.id,
        data: { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, amount: invoice.totalAmount },
        source: "invoiceService",
    });
}

export async function notifyInvoiceSent({ companyId, userId, employeeId, invoice, customer }) {
    const { title, message } = await _narrate(
        companyId,
        'INVOICE_SENT',
        { invoiceNumber: invoice.invoiceNumber, amount: invoice.totalAmount, customerName: customer?.name },
        "Invoice Sent",
        `Hello ${customer?.name || 'there'}, your invoice ${invoice.invoiceNumber} for ₹${invoice.totalAmount?.toLocaleString()} has been generated.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        customerId: customer?.id,
        type: "INVOICE_SENT",
        title,
        message,
        actionUrl: `/invoices/${invoice.id}`,
        actionLabel: "View Invoice",
        referenceType: "INVOICE",
        referenceId: invoice.id,
        data: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            customerId: customer?.id,
            buttons: [
                { id: `InvoiceConfirm_${invoice.id}`, text: "Confirm Receipt" },
                { id: `InvoicePay_${invoice.id}`, text: "Pay Now" },
                { id: `InvoiceDispute_${invoice.id}`, text: "Dispute" }
            ],
            footer: "Reply with 'Confirm', 'Pay' or 'Dispute'"
        },
        source: "invoiceService",
        priority: "NORMAL",
        sendWhatsApp: true, // Proactive WhatsApp alert
    });
}

export async function notifyBillCreated({ companyId, userId, employeeId, bill, vendor }) {
    const { title, message } = await _narrate(
        companyId,
        'BILL_RECORDED',
        { referenceNumber: bill.referenceNumber, amount: bill.totalAmount, vendorName: vendor.name },
        "Bill Recorded",
        `Bill ${bill.referenceNumber} for ₹${bill.totalAmount?.toLocaleString()} has been recorded from ${vendor.name}.`
    );

    // 1. Notify Company (Admins)
    const adminNotif = await createNotification({
        companyId,
        userId,
        employeeId,
        type: "INVOICE_CREATED",
        title,
        message,
        actionUrl: `/procurement/bills/${bill.id}`,
        actionLabel: "View Bill",
        referenceType: "BILL",
        referenceId: bill.id,
        sendWhatsApp: true,
        data: {
            billId: bill.id,
            amount: bill.totalAmount,
            buttons: [
                { id: `BillVerify_${bill.id}`, text: "Verify Bill" },
                { id: `BillPay_${bill.id}`, text: "Approve Payment" }
            ],
            footer: "Reply with 'Verify' or 'Approve'"
        },
        source: "billService",
    });

    // 2. Notify Vendor (Confirmation)
    const { title: vTitle, message: vMessage } = await _narrate(
        companyId,
        'BILL_AWAITING_APPROVAL',
        { referenceNumber: bill.referenceNumber, amount: bill.totalAmount, companyName: vendor.company?.name },
        "New Bill Awaiting Approval",
        `A new bill ${bill.referenceNumber} for ₹${bill.totalAmount?.toLocaleString()} has been issued. Please review and acknowledge it.`
    );

    await createNotification({
        companyId,
        vendorId: vendor.id,
        type: "GENERAL",
        title: vTitle,
        message: vMessage,
        actionUrl: `/bills/${bill.id}`,
        actionLabel: "Acknowledge Bill",
        referenceType: "BILL",
        referenceId: bill.id,
        sendWhatsApp: true,
        data: {
            billId: bill.id,
            buttons: [
                { id: `BillApprove_${bill.id}`, text: "Approve" },
                { id: `BillDispute_${bill.id}`, text: "Dispute" }
            ],
            footer: "Reply with 'Approve' or 'Dispute'"
        },
        source: "billService",
    });

    return adminNotif;
}

export async function notifyInvoicePaid({ companyId, userId, employeeId, invoice, payment }) {
    const { title, message } = await _narrate(
        companyId,
        'INVOICE_PAID',
        { invoiceNumber: invoice.invoiceNumber, amount: payment.amount },
        "Payment Received",
        `Invoice ${invoice.invoiceNumber} has been paid in full. Amount received: ₹${payment.amount?.toLocaleString()}`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "INVOICE_PAID",
        title,
        message,
        actionUrl: `/invoices/${invoice.id}`,
        actionLabel: "View Invoice",
        referenceType: "INVOICE",
        referenceId: invoice.id,
        data: { invoiceId: invoice.id, paymentId: payment.id, amount: payment.amount },
        source: "paymentService",
        priority: "HIGH",
        sendEmail: true,
    });
}

export async function notifyInvoiceOverdue({ companyId, userId, employeeId, invoice, daysOverdue }) {
    const { title, message } = await _narrate(
        companyId,
        'INVOICE_OVERDUE',
        { invoiceNumber: invoice.invoiceNumber, daysOverdue, balanceDue: invoice.balanceDue },
        "Invoice Overdue",
        `Invoice ${invoice.invoiceNumber} is ${daysOverdue} days overdue. Outstanding amount: ₹${invoice.balanceDue?.toLocaleString()}`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "INVOICE_OVERDUE",
        title,
        message,
        actionUrl: `/invoices/${invoice.id}`,
        actionLabel: "Send Reminder",
        referenceType: "INVOICE",
        referenceId: invoice.id,
        data: { invoiceId: invoice.id, daysOverdue, balanceDue: invoice.balanceDue },
        source: "reminderService",
        priority: "HIGH",
        sendEmail: true,
    });
}

// ============================================================
// SALES ORDER NOTIFICATIONS
// ============================================================

export async function notifySalesOrderCreated({ companyId, userId, employeeId, salesOrder, customer }) {
    const { title, message } = await _narrate(
        companyId,
        'SALES_ORDER_CREATED',
        { orderNumber: salesOrder.orderNumber, amount: salesOrder.totalAmount, customerName: customer?.name },
        "Sales Order Created",
        `Sales Order ${salesOrder.orderNumber} for ₹${salesOrder.totalAmount?.toLocaleString()} has been created for ${customer?.name || 'customer'}.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "SALES_ORDER_CREATED",
        title,
        message,
        actionUrl: `/sales-orders/${salesOrder.id}`,
        actionLabel: "View Order",
        referenceType: "SALES_ORDER",
        referenceId: salesOrder.id,
        data: { salesOrderId: salesOrder.id, orderNumber: salesOrder.orderNumber, customerId: customer?.id },
        source: "salesOrderService",
    });
}

export async function notifySalesOrderConfirmed({ companyId, userId, employeeId, salesOrder, customer }) {
    const { title, message } = await _narrate(
        companyId,
        'SALES_ORDER_CONFIRMED',
        { orderNumber: salesOrder.orderNumber, customerName: customer?.name },
        "Sales Order Confirmed",
        `Sales Order ${salesOrder.orderNumber} has been confirmed. Ready for invoicing.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "SALES_ORDER_CONFIRMED",
        title,
        message,
        actionUrl: `/sales-orders/${salesOrder.id}`,
        actionLabel: "Convert to Invoice",
        referenceType: "SALES_ORDER",
        referenceId: salesOrder.id,
        data: { salesOrderId: salesOrder.id, orderNumber: salesOrder.orderNumber },
        source: "salesOrderService",
        priority: "NORMAL",
    });
}

export async function notifySalesOrderConverted({ companyId, userId, employeeId, salesOrder, invoice }) {
    const { title, message } = await _narrate(
        companyId,
        'SALES_ORDER_CONVERTED',
        { orderNumber: salesOrder.orderNumber, invoiceNumber: invoice.invoiceNumber },
        "Order Converted to Invoice",
        `Sales Order ${salesOrder.orderNumber} has been converted to Invoice ${invoice.invoiceNumber}.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "SALES_ORDER_CONVERTED",
        title,
        message,
        actionUrl: `/invoices/${invoice.id}`,
        actionLabel: "View Invoice",
        referenceType: "INVOICE",
        referenceId: invoice.id,
        data: { salesOrderId: salesOrder.id, invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber },
        source: "salesOrderService",
    });
}

export async function notifyReminderSent({ companyId, userId, employeeId, invoice, customer }) {
    const { title, message } = await _narrate(
        companyId,
        'REMINDER_LOGGED',
        { invoiceNumber: invoice.invoiceNumber, customerName: customer.name },
        "Payment Reminder Sent",
        `A payment reminder for Invoice ${invoice.invoiceNumber} has been sent to ${customer.name}.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "INVOICE_REMINDER_SENT",
        title,
        message,
        actionUrl: `/invoices/${invoice.id}`,
        actionLabel: "View Invoice",
        referenceType: "INVOICE",
        referenceId: invoice.id,
        data: { invoiceId: invoice.id, customerId: customer.id },
        source: "reminderService",
    });
}

// ============================================================
// PAYMENT NOTIFICATIONS
// ============================================================

export async function notifyPaymentReceived({ companyId, userId, employeeId, payment, customer }) {
    const { title, message } = await _narrate(
        companyId,
        'PAYMENT_RECEIVED',
        { amount: payment.amount, customerName: customer.name },
        "Payment Received",
        `Payment of ₹${payment.amount?.toLocaleString()} received from ${customer.name}.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        customerId: customer.id,
        type: "PAYMENT_RECEIVED",
        title,
        message,
        actionUrl: `/payments/${payment.id}`,
        actionLabel: "View Payment",
        referenceType: "PAYMENT",
        referenceId: payment.id,
        data: { paymentId: payment.id, customerId: customer.id, amount: payment.amount },
        source: "paymentService",
        sendEmail: true,
        sendWhatsApp: true, // Confirm via WhatsApp
    });
}

export async function notifyPaymentFailed({ companyId, userId, employeeId, payment, reason }) {
    const { title, message } = await _narrate(
        companyId,
        'PAYMENT_FAILED',
        { amount: payment.amount, reason },
        "Payment Failed",
        `Payment of ₹${payment.amount?.toLocaleString()} failed. Reason: ${reason}`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "PAYMENT_FAILED",
        title,
        message,
        actionUrl: `/payments/${payment.id}`,
        actionLabel: "View Details",
        referenceType: "PAYMENT",
        referenceId: payment.id,
        data: { paymentId: payment.id, reason },
        source: "paymentService",
        priority: "URGENT",
        sendEmail: true,
        sendPush: true,
    });
}

// ============================================================
// CUSTOMER NOTIFICATIONS
// ============================================================

export async function notifyCustomerAdded({ companyId, userId, employeeId, customer }) {
    const { title, message } = await _narrate(
        companyId,
        'CUSTOMER_ADDED',
        { customerName: customer.name },
        "New Customer Added",
        `${customer.name} has been added as a new customer.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "CUSTOMER_ADDED",
        title,
        message,
        actionUrl: `/customers/${customer.id}`,
        actionLabel: "View Customer",
        referenceType: "CUSTOMER",
        referenceId: customer.id,
        data: { customerId: customer.id, customerName: customer.name },
        source: "customerService",
    });
}

export async function notifyCustomerUpdated({ companyId, userId, employeeId, customer }) {
    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "CUSTOMER_UPDATED",
        title: "Customer Updated",
        message: `${customer.name}'s profile has been updated.`,
        actionUrl: `/customers/${customer.id}`,
        actionLabel: "View Customer",
        referenceType: "CUSTOMER",
        referenceId: customer.id,
        data: { customerId: customer.id },
        source: "customerService",
    });
}

// ============================================================
// VENDOR NOTIFICATIONS
// ============================================================

export async function notifyVendorAdded({ companyId, userId, employeeId, vendor }) {
    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "VENDOR_ADDED",
        title: "New Vendor Added",
        message: `${vendor.name} has been added as a new vendor.`,
        actionUrl: `/vendors/${vendor.id}`,
        actionLabel: "View Vendor",
        referenceType: "VENDOR",
        referenceId: vendor.id,
        data: { vendorId: vendor.id, vendorName: vendor.name },
        source: "vendorService",
    });
}

export async function notifyVendorUpdated({ companyId, userId, employeeId, vendor }) {
    const { title, message } = await _narrate(
        companyId,
        'VENDOR_PROFILE_UPDATED',
        { vendorName: vendor.name },
        "Vendor Updated",
        `${vendor.name}'s profile has been updated.`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "VENDOR_PROFILE_UPDATED",
        title,
        message,
        actionUrl: `/vendors/${vendor.id}`,
        actionLabel: "View Vendor",
        referenceType: "VENDOR",
        referenceId: vendor.id,
        data: { vendorId: vendor.id },
        source: "vendorService",
    });
}

export async function notifyVendorBillReceived({ companyId, userId, employeeId, bill, vendor }) {
    const { title, message } = await _narrate(
        companyId,
        'VENDOR_BILL_RECEIVED',
        { referenceNumber: bill.referenceNumber, amount: bill.totalAmount, vendorName: vendor.name },
        "New Bill Received",
        `New bill ${bill.referenceNumber} for ₹${bill.totalAmount?.toLocaleString()} received from ${vendor.name}.`
    );

    // 1. Notify Company (Admins/Employees)
    const adminNotif = await notifyCompany({
        companyId,
        type: "VENDOR_BILL_RECEIVED",
        title,
        message,
        actionUrl: `/bills/${bill.id}`,
        data: { billId: bill.id, vendorId: vendor.id },
    });

    // 2. Notify Vendor (Confirmation)
    const { title: vTitle, message: vMessage } = await _narrate(
        companyId,
        'BILL_SUBMITTED_SUCCESS',
        { referenceNumber: bill.referenceNumber, companyName: vendor.company?.name },
        "Bill Submitted Successfully",
        `Your bill ${bill.billNumber || bill.referenceNumber} has been successfully submitted.`
    );

    await createNotification({
        companyId,
        vendorId: vendor.id,
        type: "GENERAL",
        title: vTitle,
        message: vMessage,
        actionUrl: `/bills/${bill.id}`,
        actionLabel: "View Bill",
        referenceType: "BILL",
        referenceId: bill.id,
        data: { billId: bill.id },
        source: "vendorPortalService",
    });

    return adminNotif;
}

export async function notifyPurchaseOrderSent({ companyId, userId, employeeId, purchaseOrder, vendor }) {
    // 1. Notify Admin/Employee
    const { title, message } = await _narrate(
        companyId,
        'VENDOR_PO_SENT',
        { poNumber: purchaseOrder.poNumber, vendorName: vendor.name },
        "Purchase Order Sent",
        `Purchase Order ${purchaseOrder.poNumber} has been sent to ${vendor.name}.`
    );

    const adminNotif = await createNotification({
        companyId,
        userId,
        employeeId,
        type: "VENDOR_PO_SENT",
        title,
        message,
        actionUrl: `/purchase-orders/${purchaseOrder.id}`,
        actionLabel: "View PO",
        referenceType: "PURCHASE_ORDER",
        referenceId: purchaseOrder.id,
        data: { poId: purchaseOrder.id, vendorId: vendor.id },
        source: "purchaseOrderService",
    });

    // 2. Notify Vendor
    const { title: vTitle, message: vMessage } = await _narrate(
        companyId,
        'PO_ISSUED',
        { poNumber: purchaseOrder.poNumber, amount: purchaseOrder.totalAmount, companyName: vendor.company?.name },
        "New Purchase Order",
        `You have received a new Purchase Order: ${purchaseOrder.poNumber}. Total: ₹${purchaseOrder.totalAmount?.toLocaleString()}`
    );

    await createNotification({
        companyId,
        vendorId: vendor.id,
        type: "PO_ISSUED",
        title: vTitle,
        message: vMessage,
        actionUrl: `/purchase-orders/${purchaseOrder.id}`,
        actionLabel: "Review PO",
        referenceType: "PURCHASE_ORDER",
        referenceId: purchaseOrder.id,
        sendWhatsApp: true,
        data: {
            poId: purchaseOrder.id,
            buttons: [
                { id: `POAccept_${purchaseOrder.id}`, text: "Accept" },
                { id: `PODecline_${purchaseOrder.id}`, text: "Decline" }
            ],
            footer: "Reply with 'Accept' or 'Decline'"
        },
        source: "purchaseOrderService",
    });

    return adminNotif;
}

export async function notifyPurchaseOrderCreated({ companyId, userId, employeeId, purchaseOrder }) {
    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "VENDOR_PO_SENT",
        title: "Purchase Order Created",
        message: `Purchase Order ${purchaseOrder.poNumber} has been successfully created.`,
        actionUrl: `/purchase-orders/${purchaseOrder.id}`,
        actionLabel: "View PO",
        referenceType: "PURCHASE_ORDER",
        referenceId: purchaseOrder.id,
        data: { poId: purchaseOrder.id },
        source: "purchaseOrderService",
    });
}

// ============================================
// DOCUMENT NOTIFICATIONS
// ============================================

export async function notifyDocumentUploaded({ companyId, userId, employeeId, document, vendorName }) {
    return notifyCompany({
        companyId,
        type: "VENDOR_DOCUMENT_UPLOADED",
        title: "New Document Uploaded",
        message: `Vendor ${vendorName} has uploaded a new document: ${document.fileName}.`,
        actionUrl: `/vendors/${document.vendorId}/documents`,
        data: { vendorId: document.vendorId, docId: document.id },
    });
}

export async function notifyCustomerDocumentUploaded({ companyId, userId, employeeId, document, customerName }) {
    return notifyCompany({
        companyId,
        type: "CUSTOMER_DOCUMENT_UPLOADED",
        title: "New Customer Document",
        message: `Customer ${customerName} has uploaded a new document: ${document.fileName}.`,
        actionUrl: `/customers/${document.customerId}/documents`,
        data: { customerId: document.customerId, docId: document.id },
    });
}

// ============================================
// SHIPMENT NOTIFICATIONS
// ============================================

export async function notifyShipmentCreated({ companyId, userId, employeeId, shipment, vendorName }) {
    return notifyCompany({
        companyId,
        type: "VENDOR_SHIPMENT_CREATED",
        title: "New Shipment Created",
        message: `Vendor ${vendorName} has created shipment ${shipment.shipmentNumber} for PO ${shipment.purchaseOrder?.poNumber || 'N/A'}.`,
        actionUrl: `/procurement/shipments/${shipment.id}`,
        data: { shipmentId: shipment.id, poId: shipment.purchaseOrderId },
    });
}

export async function notifyShipmentUpdated({ companyId, userId, employeeId, shipment, vendorName, status }) {
    const { title, message } = await _narrate(
        companyId,
        'SHIPMENT_STATUS_UPDATE',
        { shipmentNumber: shipment.shipmentNumber, vendorName, status },
        "Shipment Status Updated",
        `Shipment ${shipment.shipmentNumber} status updated to ${status} by ${vendorName}.`
    );

    return notifyCompany({
        companyId,
        type: "VENDOR_SHIPMENT_UPDATED",
        title,
        message,
        actionUrl: `/procurement/shipments/${shipment.id}`,
        data: { shipmentId: shipment.id, status },
    });
}

// ============================================
// PROFILE NOTIFICATIONS
// ============================================

export async function notifyVendorProfileUpdated({ companyId, userId, employeeId, vendorName, updatedFields }) {
    const { title, message } = await _narrate(
        companyId,
        'VENDOR_PROFILE_UPDATED',
        { vendorName, updatedFields: updatedFields.join(', ') },
        "Vendor Profile Updated",
        `Vendor ${vendorName} has updated their profile information (${updatedFields.join(', ')}).`
    );

    return notifyCompany({
        companyId,
        type: "VENDOR_PROFILE_UPDATED",
        title,
        message,
        actionUrl: `/vendors/profiles/review`, // Hypothetical review page
    });
}

export async function notifyCustomerProfileUpdated({ companyId, userId, employeeId, customerName, updatedFields }) {
    const { title, message } = await _narrate(
        companyId,
        'CUSTOMER_PROFILE_UPDATED',
        { customerName, updatedFields: updatedFields.join(', ') },
        "Customer Profile Updated",
        `Customer ${customerName} has updated their profile information (${updatedFields.join(', ')}).`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "CUSTOMER_PROFILE_UPDATED",
        title,
        message,
        actionUrl: `/customers/profiles/review`,
        actionLabel: "Review Changes",
        source: "customerPortalService",
    });
}

// ============================================
// TICKET NOTIFICATIONS
// ============================================

export async function notifyTicketCreated({ companyId, userId, employeeId, ticket, customerName }) {
    const { title, message } = await _narrate(
        companyId,
        'CUSTOMER_TICKET_CREATED',
        { ticketSubject: ticket.subject, priority: ticket.priority, customerName },
        "New Support Ticket",
        `Customer ${customerName} has opened a new support ticket: ${ticket.subject} (Priority: ${ticket.priority}).`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "CUSTOMER_TICKET_CREATED",
        title,
        message,
        actionUrl: `/support/tickets/${ticket.id}`,
        actionLabel: "Respond to Ticket",
        referenceType: "TICKET",
        referenceId: ticket.id,
        data: { ticketId: ticket.id },
        source: "customerPortalService",
    });
}

export async function notifyTicketReplied({ companyId, userId, employeeId, ticket, customerName, messageSnippet }) {
    const { title, message } = await _narrate(
        companyId,
        'CUSTOMER_TICKET_REPLIED',
        { ticketNumber: ticket.ticketNumber, customerName, messageSnippet: messageSnippet.substring(0, 50) },
        "New Ticket Reply",
        `New reply from ${customerName} on ticket ${ticket.ticketNumber}: "${messageSnippet.substring(0, 50)}..."`
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "CUSTOMER_TICKET_REPLIED",
        title,
        message,
        actionUrl: `/support/tickets/${ticket.id}`,
        actionLabel: "View Reply",
        referenceType: "TICKET",
        referenceId: ticket.id,
        data: { ticketId: ticket.id },
        source: "customerPortalService",
    });
}

// ============================================
// CONTRACT NOTIFICATIONS
// ============================================

export async function notifyContractAcknowledged({ companyId, userId, employeeId, contract, entityName, type = 'CUSTOMER' }) {
    const params = {
        companyId,
        type: type === 'CUSTOMER' ? "CUSTOMER_CONTRACT_ACKNOWLEDGED" : "VENDOR_CONTRACT_ACKNOWLEDGED",
        title: "Contract Acknowledged",
        message: `${entityName} has acknowledged contract ${contract.contractNumber}: ${contract.title}.`,
        actionUrl: type === 'CUSTOMER' ? `/sales/contracts/${contract.id}` : `/procurement/contracts/${contract.id}`,
        data: { contractId: contract.id },
    };

    if (userId || employeeId) {
        return createNotification({ ...params, userId, employeeId });
    } else {
        return notifyCompany(params);
    }
}

export async function notifyPurchaseOrderAccepted({ companyId, userId, employeeId, purchaseOrder, vendor }) {
    const { title, message } = await _narrate(
        companyId,
        'VENDOR_PO_ACCEPTED',
        { poNumber: purchaseOrder.poNumber, vendorName: vendor.name },
        "Purchase Order Accepted",
        `${vendor.name} has accepted Purchase Order ${purchaseOrder.poNumber}.`
    );

    // Notify Admin/Company about the acceptance - vendor doesn't need notification (they know they accepted it)
    const adminNotif = await createNotification({
        companyId,
        userId,
        employeeId,
        type: "VENDOR_PO_ACCEPTED",
        title,
        message,
        actionUrl: `/purchase-orders/${purchaseOrder.id}`,
        actionLabel: "View PO",
        referenceType: "PURCHASE_ORDER",
        referenceId: purchaseOrder.id,
        sendWhatsApp: true,
        data: {
            poId: purchaseOrder.id,
            vendorId: vendor.id,
            buttons: [
                { id: `POApprove_${purchaseOrder.id}`, text: "Final Approval" }
            ]
        },
        source: "vendorPortalService",
        priority: "HIGH",
        sendEmail: true,
    });

    return adminNotif;
}

export async function notifyPurchaseOrderDeclined({ companyId, userId, employeeId, purchaseOrder, vendor, reason }) {
    // 1. Notify Admin
    const adminNotif = await createNotification({
        companyId,
        userId,
        employeeId,
        type: "VENDOR_PO_DECLINED",
        title: "Purchase Order Declined",
        message: `${vendor.name} has declined Purchase Order ${purchaseOrder.poNumber}. Reason: ${reason || "Not specified"}`,
        actionUrl: `/purchase-orders/${purchaseOrder.id}`,
        actionLabel: "View PO",
        referenceType: "PURCHASE_ORDER",
        referenceId: purchaseOrder.id,
        data: { poId: purchaseOrder.id, vendorId: vendor.id, reason },
        source: "vendorPortalService",
        priority: "URGENT",
        sendEmail: true,
    });

    // 2. Notify Vendor
    await createNotification({
        companyId,
        vendorId: vendor.id,
        type: "PO_UPDATED",
        title: "PO Declined",
        message: `You have declined Purchase Order: ${purchaseOrder.poNumber}. Reason: ${reason || "Not specified"}`,
        actionUrl: `/purchase-orders/${purchaseOrder.id}`,
        actionLabel: "View PO",
        referenceType: "PURCHASE_ORDER",
        referenceId: purchaseOrder.id,
        data: { poId: purchaseOrder.id, reason },
        source: "vendorPortalService",
    });

    return adminNotif;
}

export async function notifyVendorBillAcknowledged({ companyId, billId, referenceNumber, vendorName, amount }) {
    return notifyCompany({
        companyId,
        type: "VENDOR_BILL_ACKNOWLEDGED",
        title: "Bill Acknowledged",
        message: `Bill ${referenceNumber} for ₹${amount?.toLocaleString()} has been acknowledged by ${vendorName}.`,
        actionUrl: `/procurement/bills/${billId}`,
        data: { billId, amount },
    });
}

export async function notifyVendorBillDisputed({ companyId, billId, referenceNumber, vendorName, amount, reason }) {
    return notifyCompany({
        companyId,
        type: "VENDOR_BILL_DISPUTED",
        title: "Bill Disputed",
        message: `Bill ${referenceNumber} for ₹${amount?.toLocaleString()} has been disputed by ${vendorName}. Reason: ${reason}`,
        actionUrl: `/procurement/bills/${billId}`,
        data: { billId, amount, reason },
        priority: "HIGH",
    });
}

export async function notifyPOCommentAdded({ companyId, userId, employeeId, purchaseOrder, authorName, message }) {
    const params = {
        companyId,
        type: "VENDOR_PO_UPDATED",
        title: "New Comment on PO",
        message: `${authorName} added a comment on ${purchaseOrder.poNumber}: "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}"`,
        actionUrl: `/purchase-orders/${purchaseOrder.id}`,
        data: { poId: purchaseOrder.id, authorName },
    };

    if (userId || employeeId) {
        return createNotification({ ...params, userId, employeeId });
    } else {
        return notifyCompany(params);
    }
}

// ============================================================
// TEAM NOTIFICATIONS
// ============================================================

export async function notifyTeamMemberAdded({ companyId, targetUserId, targetEmployeeId, addedBy, team }) {
    const { title, message } = await _narrate(
        companyId,
        'TEAM_MEMBER_ADDED',
        { teamName: team.name, addedBy: addedBy.name },
        "Added to Team",
        `You have been added to the "${team.name}" team by ${addedBy.name}.`
    );

    return createNotification({
        companyId,
        userId: targetUserId,
        employeeId: targetEmployeeId,
        type: "TEAM_MEMBER_ADDED",
        title,
        message,
        actionUrl: `/teams/${team.id}`,
        actionLabel: "View Team",
        referenceType: "TEAM",
        referenceId: team.id,
        data: { teamId: team.id, addedById: addedBy.id },
        source: "teamService",
        sendEmail: true,
    });
}

export async function notifyTeamMemberRemoved({ companyId, targetUserId, targetEmployeeId, removedBy, team }) {
    return createNotification({
        companyId,
        userId: targetUserId,
        employeeId: targetEmployeeId,
        type: "TEAM_MEMBER_REMOVED",
        title: "Removed from Team",
        message: `You have been removed from the "${team.name}" team by ${removedBy.name}.`,
        referenceType: "TEAM",
        referenceId: team.id,
        data: { teamId: team.id, removedById: removedBy.id },
        source: "teamService",
    });
}

// ============================================================
// SECURITY NOTIFICATIONS
// ============================================================

export async function notifyNewDeviceLogin({ companyId, userId, employeeId, device, location, ipAddress, data = {} }) {
    const vendorId = data?.vendorId || null;
    const customerId = data?.customerId || null;

    // 1. Personal Alert (User/Employee/Vendor/Customer)
    const { title, message } = await _narrate(
        companyId,
        'SECURITY_LOGIN_NEW_DEVICE',
        { device, location, ipAddress },
        "New Device Login",
        `Login detected from a new device: ${device}${location ? ` in ${location}` : ""}.`
    );

    const personalNotif = await createNotification({
        companyId,
        userId,
        employeeId,
        vendorId,
        customerId,
        type: "SECURITY_LOGIN_NEW_DEVICE",
        title,
        message,
        actionUrl: userId ? "/settings/security" : "/profile",
        actionLabel: "Review Activity",
        data: { ...data, device, location, ipAddress },
        source: "authService",
        priority: "HIGH",
        sendEmail: true,
        sendPush: true,
    });

    // 2. If it's a vendor, ALSO notify company admins
    if (vendorId) {
        const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { name: true } });
        await notifyCompany({
            companyId,
            type: "SECURITY_LOGIN_NEW_DEVICE",
            title: "Vendor Portal Login",
            message: `Vendor "${vendor?.name || 'Unknown'}" has logged into the portal.`,
            actionUrl: `/vendors/${vendorId}`,
            data: { vendorId, device, ipAddress }
        });
    }

    // 3. If it's a customer, ALSO notify company admins
    if (customerId) {
        const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { name: true } });
        await notifyCompany({
            companyId,
            type: "SECURITY_LOGIN_NEW_DEVICE",
            title: "Customer Portal Login",
            message: `Customer "${customer?.name || 'Unknown'}" has logged into the portal.`,
            actionUrl: `/customers/${customerId}`,
            data: { customerId, device, ipAddress }
        });
    }

    return personalNotif;
}

export async function notifyPasswordChanged({ companyId, userId, employeeId }) {
    const { title, message } = await _narrate(
        companyId,
        'SECURITY_PASSWORD_CHANGED',
        {},
        "Password Changed",
        "Your password has been successfully changed."
    );

    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "SECURITY_PASSWORD_CHANGED",
        title,
        message,
        actionUrl: "/settings/security",
        actionLabel: "Security Settings",
        source: "authService",
        priority: "HIGH",
        sendEmail: true,
    });
}

export async function notify2FAEnabled({ companyId, userId, employeeId }) {
    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "SECURITY_2FA_ENABLED",
        title: "Two-Factor Authentication Enabled",
        message: "Two-factor authentication has been enabled for your account. Your account is now more secure.",
        actionUrl: "/settings/security",
        actionLabel: "Security Settings",
        source: "authService",
        sendEmail: true,
    });
}

// ============================================================
// SUBSCRIPTION NOTIFICATIONS
// ============================================================

export async function notifySubscriptionExpiring({ companyId, userId, daysRemaining, planName }) {
    const { title, message } = await _narrate(
        companyId,
        'SUBSCRIPTION_EXPIRING',
        { planName, daysRemaining },
        "Subscription Expiring Soon",
        `Your ${planName} subscription will expire in ${daysRemaining} days. Renew now to avoid service interruption.`
    );

    return createNotification({
        companyId,
        userId,
        type: "SUBSCRIPTION_EXPIRING",
        title,
        message,
        actionUrl: "/settings/subscription",
        actionLabel: "Renew Now",
        data: { daysRemaining, planName },
        source: "subscriptionService",
        priority: "HIGH",
        sendEmail: true,
        sendPush: true,
    });
}

export async function notifySubscriptionRenewed({ companyId, userId, planName, nextBillingDate }) {
    return createNotification({
        companyId,
        userId,
        type: "SUBSCRIPTION_RENEWED",
        title: "Subscription Renewed",
        message: `Your ${planName} subscription has been renewed. Next billing date: ${nextBillingDate}.`,
        actionUrl: "/settings/subscription",
        actionLabel: "View Details",
        data: { planName, nextBillingDate },
        source: "subscriptionService",
        sendEmail: true,
    });
}

// ============================================================
// DOCUMENT NOTIFICATIONS
// ============================================================

export async function notifyDocumentExpiring({ companyId, userId, employeeId, document, daysRemaining }) {
    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "DOCUMENT_EXPIRING",
        title: "Document Expiring Soon",
        message: `"${document.name}" will expire in ${daysRemaining} days. Please renew it before expiry.`,
        actionUrl: `/documents/${document.id}`,
        actionLabel: "View Document",
        referenceType: "DOCUMENT",
        referenceId: document.id,
        data: { documentId: document.id, daysRemaining },
        source: "documentService",
        priority: daysRemaining <= 7 ? "HIGH" : "NORMAL",
        sendEmail: daysRemaining <= 7,
    });
}

// ============================================================
// REPORT NOTIFICATIONS
// ============================================================

export async function notifyDailyDigestReady({ companyId, userId, date }) {
    return createNotification({
        companyId,
        userId,
        type: "DAILY_DIGEST_READY",
        title: "Daily Digest Ready",
        message: `Your daily business digest for ${date} is ready to view.`,
        actionUrl: "/daily-digest",
        actionLabel: "View Digest",
        data: { date },
        source: "dailyDigestService",
    });
}

export async function notifyBudgetWarning({ companyId, userId, employeeId, budget, percentageUsed }) {
    return createNotification({
        companyId,
        userId,
        employeeId,
        type: "BUDGET_WARNING",
        title: "Budget Warning",
        message: `Budget "${budget.name}" has reached ${percentageUsed}% of allocated amount. Consider reviewing your spending.`,
        actionUrl: `/budgets/${budget.id}`,
        actionLabel: "View Budget",
        referenceType: "BUDGET",
        referenceId: budget.id,
        data: { budgetId: budget.id, percentageUsed },
        source: "budgetService",
        priority: "HIGH",
        sendEmail: true,
    });
}

// ============================================================
// SYSTEM NOTIFICATIONS
// ============================================================

export async function notifyWelcome({ companyId, userId, userName }) {
    const { title, message } = await _narrate(
        companyId,
        'WELCOME_USER',
        { userName },
        `Welcome to the platform, ${userName}!`,
        "Get started by exploring the dashboard or completing your company profile."
    );

    return createNotification({
        companyId,
        userId,
        type: "WELCOME_MESSAGE",
        title,
        message,
        actionUrl: "/dashboard",
        actionLabel: "Go to Dashboard",
        source: "onboardingService",
    });
}

export async function notifySystemMaintenance({ companyId, scheduledTime, durationMinutes }) {
    return broadcastNotification({
        companyId,
        type: "SYSTEM_MAINTENANCE",
        title: "Scheduled Maintenance",
        message: `System maintenance is scheduled for ${scheduledTime}. Expected duration: ${durationMinutes} minutes.`,
        priority: "HIGH",
        data: { scheduledTime, durationMinutes },
        targetType: "ALL",
    });
}

// ============================================
// INVENTORY NOTIFICATIONS
// ============================================

export async function notifyLowStock({ companyId, userId, item }) {
    const vendor = item.preferredVendorId
        ? await prisma.vendor.findUnique({ where: { id: item.preferredVendorId }, select: { name: true } })
        : null;

    const { title, message } = await _narrate(
        companyId,
        'LOW_STOCK_ALERT',
        {
            itemTitle: item.title,
            sku: item.sku,
            quantity: item.quantity,
            unit: item.unit,
            reorderPoint: item.reorderPoint,
            vendorName: vendor?.name
        },
        "Low Stock Alert",
        `⚠️ Low Stock Alert: ${item.title} (${item.sku || 'No SKU'})\n` +
        `Remaining: ${item.quantity} ${item.unit || 'pcs'}\n` +
        `Reorder Point: ${item.reorderPoint} ${item.unit || 'pcs'}`
    );

    const data = {
        itemId: item.id,
        sku: item.sku,
        quantity: item.quantity,
        reorderPoint: item.reorderPoint,
        reorderQuantity: item.reorderQuantity || 10,
        preferredVendorId: item.preferredVendorId,
        buttons: [
            { id: `InventoryReorder_${item.id}`, text: "📦 Reorder Now" },
            { id: `InventoryView_${item.id}`, text: "🔍 View Item" },
            { id: `InventoryIgnore_${item.id}`, text: "✖️ Dismiss" }
        ],
        footer: vendor ? `Preferred Vendor: ${vendor.name}` : "No preferred vendor set"
    };

    return createNotification({
        companyId,
        userId,
        type: "SYSTEM_ALERT",
        title,
        message,
        actionUrl: `/inventory/items/${item.id}`,
        actionLabel: "Manage Stock",
        referenceType: "ITEM",
        referenceId: item.id,
        data,
        source: "inventoryService",
        priority: "HIGH",
        sendWhatsApp: true,
    });
}

export default {
    // Invoice
    notifyInvoiceCreated,
    notifyInvoiceSent,
    notifyInvoicePaid,
    notifyInvoiceOverdue,
    notifyReminderSent,
    notifyBillCreated,
    // Sales Order
    notifySalesOrderCreated,
    notifySalesOrderConfirmed,
    notifySalesOrderConverted,
    // Payment
    notifyPaymentReceived,
    notifyPaymentFailed,
    // Customer
    notifyCustomerAdded,
    notifyCustomerUpdated,
    // Vendor
    notifyVendorAdded,
    notifyVendorUpdated,
    notifyVendorBillReceived,
    notifyPurchaseOrderCreated,
    notifyPurchaseOrderSent,
    notifyPurchaseOrderAccepted,
    notifyPurchaseOrderDeclined,
    notifyVendorBillAcknowledged,
    notifyVendorBillDisputed,
    notifyPOCommentAdded,
    notifyDocumentUploaded,
    notifyShipmentCreated,
    notifyShipmentUpdated,
    notifyVendorProfileUpdated,
    notifyCustomerProfileUpdated,
    notifyTicketCreated,
    notifyTicketReplied,
    notifyContractAcknowledged,
    // Team
    notifyTeamMemberAdded,
    notifyTeamMemberRemoved,
    // Security
    notifyNewDeviceLogin,
    notifyPasswordChanged,
    notify2FAEnabled,
    // Subscription
    notifySubscriptionExpiring,
    notifySubscriptionRenewed,
    // Document
    notifyDocumentExpiring,
    // Reports
    notifyDailyDigestReady,
    notifyBudgetWarning,
    // Inventory
    notifyLowStock,
    // System
    notifyWelcome,
    notifySystemMaintenance,
};
