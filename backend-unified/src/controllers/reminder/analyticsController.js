import {
    getCustomerPaymentProfile,
    getSmartReminderSuggestion,
    getReminderEffectivenessDashboard,
    getCompanyCashFlowForecast,
    getLegalEscalationCandidates,
    getCustomerActivityFeed,
} from "../../services/reminder/ReminderAnalyticsService.js";

import { demandLetterService } from "../../services/reminder/DemandLetterService.js";

import {
    createEscalationWorkflow,
    executeNextEscalationStep,
    getEscalationStatus,
    getAllActiveEscalations,
    cancelEscalation,
} from "../../services/reminder/EscalationWorkflowService.js";

import {
    getUpcomingVendorBillReminders,
    getContractExpiryReminders,
    getConsolidatedReminderDashboard,
} from "../../services/reminder/MultiEntityReminderService.js";

// ============================================
// Analytics Endpoints
// ============================================

export async function getCustomerProfileController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { customerId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getCustomerPaymentProfile(customerId, companyId);
        return res.json(result);
    } catch (err) {
        console.error("getCustomerProfileController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getSmartSuggestionController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { invoiceId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getSmartReminderSuggestion(invoiceId, companyId);
        return res.json(result);
    } catch (err) {
        console.error("getSmartSuggestionController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getEffectivenessDashboardController(req, res) {
    try {
        const { companyId } = req.context || {};

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getReminderEffectivenessDashboard(companyId);
        return res.json(result);
    } catch (err) {
        console.error("getEffectivenessDashboardController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getCashFlowForecastController(req, res) {
    try {
        const { companyId } = req.context || {};

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getCompanyCashFlowForecast(companyId);
        return res.json(result);
    } catch (err) {
        console.error("getCashFlowForecastController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getLegalCandidatesController(req, res) {
    try {
        const { companyId } = req.context || {};

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getLegalEscalationCandidates(companyId);
        return res.json(result);
    } catch (err) {
        console.error("getLegalCandidatesController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getCustomerActivityFeedController(req, res) {
    try {
        const { companyId } = req.context || {};
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const result = await getCustomerActivityFeed(companyId);
        return res.json(result);
    } catch (err) {
        console.error("getCustomerActivityFeedController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function triggerFormalNoticeController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { invoiceId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await demandLetterService.sendFormalNotice(invoiceId, companyId);
        return res.json(result);
    } catch (err) {
        console.error("triggerFormalNoticeController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

// ============================================
// Multi-Entity Reminder Endpoints
// ============================================

export async function getConsolidatedDashboardController(req, res) {
    try {
        const { companyId } = req.context || {};

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getConsolidatedReminderDashboard(companyId);
        return res.json(result);
    } catch (err) {
        console.error("getConsolidatedDashboardController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getVendorBillRemindersController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { daysAhead, includeOverdue } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getUpcomingVendorBillReminders(companyId, {
            daysAhead: daysAhead ? parseInt(daysAhead) : undefined,
            includeOverdue: includeOverdue !== 'false'
        });
        return res.json(result);
    } catch (err) {
        console.error("getVendorBillRemindersController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getContractExpiryController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { daysAhead } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getContractExpiryReminders(companyId, {
            daysAhead: daysAhead ? parseInt(daysAhead) : undefined
        });
        return res.json(result);
    } catch (err) {
        console.error("getContractExpiryController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

// ============================================
// Escalation Workflow Endpoints
// ============================================

export async function createEscalationController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { invoiceId } = req.params;
        const { customSteps, force } = req.body || {};

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await createEscalationWorkflow(invoiceId, companyId, { customSteps, force });
        return res.json(result);
    } catch (err) {
        console.error("createEscalationController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function executeEscalationStepController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { invoiceId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await executeNextEscalationStep(invoiceId, companyId);
        return res.json(result);
    } catch (err) {
        console.error("executeEscalationStepController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getEscalationStatusController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { invoiceId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getEscalationStatus(invoiceId, companyId);
        return res.json(result);
    } catch (err) {
        logger.error("getEscalationStatusController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function getAllEscalationsController(req, res) {
    try {
        const { companyId } = req.context || {};

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await getAllActiveEscalations(companyId);
        return res.json(result);
    } catch (err) {
        logger.error("getAllEscalationsController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export async function cancelEscalationController(req, res) {
    try {
        const { companyId } = req.context || {};
        const { invoiceId } = req.params;
        const { reason } = req.body || {};

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const result = await cancelEscalation(invoiceId, companyId, reason);
        return res.json(result);
    } catch (err) {
        console.error("cancelEscalationController error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

export default {
    getCustomerProfileController,
    getSmartSuggestionController,
    getEffectivenessDashboardController,
    getCashFlowForecastController,
    getConsolidatedDashboardController,
    getVendorBillRemindersController,
    getContractExpiryController,
    createEscalationController,
    executeEscalationStepController,
    getEscalationStatusController,
    getAllEscalationsController,
    cancelEscalationController,
    getLegalCandidatesController,
    triggerFormalNoticeController,
    getCustomerActivityFeedController,
};
