// src/controllers/reminder/selfServiceController.js
// Controller for Customer Self-Service Reminder Features

import {
    createPaymentPromise,
    snoozeReminder,
    raiseDispute,
    getInvoiceSelfServiceStatus,
} from "../../services/reminder/CustomerSelfServiceService.js";

/**
 * Customer promises to pay by a specific date
 */
export async function createPaymentPromiseController(req, res) {
    try {
        const auth = req.portalAuth || req.context || req.auth || {};
        const { companyId, customerId } = auth;
        const { invoiceId } = req.params;
        const { promiseDate, notes } = req.body || {};

        if (!companyId || !customerId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await createPaymentPromise(invoiceId, customerId, companyId, { promiseDate, notes });
        // console.log(`[SelfService] createPaymentPromise result:`, result.success ? 'Success' : `Failed: ${result.message}`);
        return res.json(result);
    } catch (err) {
        console.error("createPaymentPromiseController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

/**
 * Customer snoozes reminder for X days
 */
export async function snoozeReminderController(req, res) {
    try {
        const auth = req.portalAuth || req.context || req.auth || {};
        const { companyId, customerId } = auth;
        const { invoiceId } = req.params;
        const { days } = req.body || {};

        if (!companyId || !customerId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await snoozeReminder(invoiceId, customerId, companyId, days || 3);
        // console.log(`[SelfService] snoozeReminder result:`, result.success ? 'Success' : `Failed: ${result.message}`);
        return res.json(result);
    } catch (err) {
        console.error("snoozeReminderController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

/**
 * Customer raises dispute on invoice
 */
export async function raiseDisputeController(req, res) {
    try {
        const auth = req.portalAuth || req.context || req.auth || {};
        const { companyId, customerId } = auth;
        const { invoiceId } = req.params;
        const { reason, details } = req.body || {};

        if (!companyId || !customerId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await raiseDispute(invoiceId, customerId, companyId, { reason, details });
        // console.log(`[SelfService] raiseDispute result:`, result.success ? 'Success' : `Failed: ${result.message}`);
        return res.json(result);
    } catch (err) {
        console.error("raiseDisputeController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

/**
 * Get self-service status for an invoice
 */
export async function getInvoiceSelfServiceStatusController(req, res) {
    try {
        const auth = req.portalAuth || req.context || req.auth || {};
        const { companyId, customerId } = auth;
        const { invoiceId } = req.params;

        if (!companyId || !customerId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getInvoiceSelfServiceStatus(invoiceId, customerId, companyId);
        // console.log(`[SelfService] getInvoiceSelfServiceStatus result:`, result.success ? 'Success' : `Failed: ${result.message}`);
        return res.json(result);
    } catch (err) {
        console.error("getInvoiceSelfServiceStatusController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export default {
    createPaymentPromiseController,
    snoozeReminderController,
    raiseDisputeController,
    getInvoiceSelfServiceStatusController,
};
