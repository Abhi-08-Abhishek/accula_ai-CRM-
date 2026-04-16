import prisma from "../../utils/prisma.js";

// ============================================
// ACTION HANDLERS
// ============================================

const ACTION_HANDLERS = {
    // Send email notification
    sendEmail: async (action, context) => {
        // Integration with email service
        // console.log(`[Workflow] Send email: ${action.template} to ${action.recipients?.join(', ')}`);
        return { success: true, type: 'sendEmail' };
    },

    // Send reminder
    sendReminder: async (action, context) => {
        // console.log(`[Workflow] Send reminder for entity: ${context.entityId}`);
        return { success: true, type: 'sendReminder' };
    },

    // Update field
    updateField: async (action, context) => {
        const { model, field, value } = action;
        if (model && context.entityId) {
            await prisma[model].update({
                where: { id: context.entityId },
                data: { [field]: value }
            });
        }
        return { success: true, type: 'updateField', field };
    },

    // Create task
    createTask: async (action, context) => {
        // console.log(`[Workflow] Create task: ${action.title}`);
        return { success: true, type: 'createTask' };
    },

    // Send notification
    sendNotification: async (action, context) => {
        if (context.companyId) {
            await prisma.notification.create({
                data: {
                    companyId: context.companyId,
                    type: action.notificationType || 'info',
                    title: action.title,
                    message: action.message,
                    metadata: { workflowId: context.workflowId, entityId: context.entityId }
                }
            });
        }
        return { success: true, type: 'sendNotification' };
    },

    // Webhook call
    callWebhook: async (action, context) => {
        try {
            const response = await fetch(action.url, {
                method: action.method || 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...context, data: action.data })
            });
            return { success: response.ok, type: 'callWebhook', status: response.status };
        } catch (err) {
            return { success: false, type: 'callWebhook', error: err.message };
        }
    }
};

// ============================================
// WORKFLOW CRUD
// ============================================

/**
 * Get all workflows for company
 */
export const getAllWorkflows = async (req, res) => {
    try {
        const { companyId } = req.context;

        const workflows = await prisma.workflow.findMany({
            where: { companyId },
            include: {
                _count: { select: { executions: true } }
            },
            orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }]
        });

        res.json({ success: true, data: workflows });
    } catch (err) {
        console.error("Get workflows error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get workflow by ID
 */
export const getWorkflowById = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const workflow = await prisma.workflow.findFirst({
            where: { id, companyId },
            include: {
                executions: {
                    orderBy: { startedAt: 'desc' },
                    take: 20
                }
            }
        });

        if (!workflow) {
            return res.status(404).json({ success: false, message: "Workflow not found" });
        }

        res.json({ success: true, data: workflow });
    } catch (err) {
        console.error("Get workflow error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Create a workflow
 */
export const createWorkflow = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const {
            name, description,
            triggerType, triggerEvent, triggerConditions,
            actions, priority
        } = req.body;

        if (!name || !triggerType || !triggerEvent || !actions) {
            return res.status(400).json({
                success: false,
                message: "Name, trigger type, trigger event, and actions are required"
            });
        }

        const workflow = await prisma.workflow.create({
            data: {
                companyId,
                createdById: userId,
                name,
                description,
                triggerType,
                triggerEvent,
                triggerConditions: triggerConditions || null,
                actions,
                priority: priority || 0
            }
        });

        res.status(201).json({ success: true, data: workflow });
    } catch (err) {
        if (err.code === 'P2002') {
            return res.status(400).json({ success: false, message: "Workflow name already exists" });
        }
        console.error("Create workflow error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Update a workflow
 */
export const updateWorkflow = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const {
            name, description,
            triggerType, triggerEvent, triggerConditions,
            actions, isActive, priority
        } = req.body;

        const workflow = await prisma.workflow.update({
            where: { id, companyId },
            data: {
                name,
                description,
                triggerType,
                triggerEvent,
                triggerConditions,
                actions,
                isActive,
                priority
            }
        });

        res.json({ success: true, data: workflow });
    } catch (err) {
        console.error("Update workflow error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Delete a workflow
 */
export const deleteWorkflow = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        await prisma.workflow.delete({ where: { id, companyId } });
        res.json({ success: true, message: "Workflow deleted" });
    } catch (err) {
        console.error("Delete workflow error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Toggle workflow active status
 */
export const toggleWorkflow = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const workflow = await prisma.workflow.findFirst({
            where: { id, companyId }
        });

        if (!workflow) {
            return res.status(404).json({ success: false, message: "Workflow not found" });
        }

        const updated = await prisma.workflow.update({
            where: { id },
            data: { isActive: !workflow.isActive }
        });

        res.json({
            success: true,
            data: updated,
            message: `Workflow ${updated.isActive ? 'activated' : 'deactivated'}`
        });
    } catch (err) {
        console.error("Toggle workflow error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// WORKFLOW EXECUTION
// ============================================

/**
 * Execute a workflow (internal function)
 */
export const executeWorkflow = async (workflow, context) => {
    const execution = await prisma.workflowExecution.create({
        data: {
            workflowId: workflow.id,
            companyId: workflow.companyId,
            triggerType: workflow.triggerType,
            triggerEntityId: context.entityId
        }
    });

    const actionsExecuted = [];
    let hasError = false;
    let errorMessage = null;

    try {
        const actions = Array.isArray(workflow.actions) ? workflow.actions : [];

        for (const action of actions) {
            const handler = ACTION_HANDLERS[action.type];
            if (handler) {
                try {
                    const result = await handler(action, {
                        ...context,
                        workflowId: workflow.id,
                        companyId: workflow.companyId
                    });
                    actionsExecuted.push(result);
                } catch (err) {
                    actionsExecuted.push({ type: action.type, success: false, error: err.message });
                    if (action.stopOnError) {
                        hasError = true;
                        errorMessage = err.message;
                        break;
                    }
                }
            }
        }
    } catch (err) {
        hasError = true;
        errorMessage = err.message;
    }

    // Update execution record
    await prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
            completedAt: new Date(),
            status: hasError ? 'failed' : 'completed',
            actionsExecuted,
            error: errorMessage
        }
    });

    // Update workflow stats
    await prisma.workflow.update({
        where: { id: workflow.id },
        data: {
            executionCount: { increment: 1 },
            lastTriggeredAt: new Date()
        }
    });

    return { success: !hasError, executionId: execution.id, actionsExecuted };
};

/**
 * Trigger workflows for an entity event
 */
export const triggerWorkflows = async (triggerType, triggerEvent, entityId, companyId, entityData = {}) => {
    try {
        // Find matching active workflows
        const workflows = await prisma.workflow.findMany({
            where: {
                companyId,
                triggerType,
                triggerEvent,
                isActive: true
            },
            orderBy: { priority: 'desc' }
        });

        const results = [];

        for (const workflow of workflows) {
            // Check trigger conditions
            if (workflow.triggerConditions) {
                const conditionsMet = evaluateConditions(workflow.triggerConditions, entityData);
                if (!conditionsMet) continue;
            }

            const result = await executeWorkflow(workflow, {
                entityId,
                entityData,
                triggerEvent
            });
            results.push({ workflowId: workflow.id, ...result });
        }

        return results;
    } catch (err) {
        console.error("Trigger workflows error:", err);
        return [];
    }
};

/**
 * Manual trigger for testing
 */
export const manualTrigger = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { entityId, entityData } = req.body;

        const workflow = await prisma.workflow.findFirst({
            where: { id, companyId }
        });

        if (!workflow) {
            return res.status(404).json({ success: false, message: "Workflow not found" });
        }

        const result = await executeWorkflow(workflow, {
            entityId: entityId || 'manual-test',
            entityData: entityData || {},
            triggerEvent: 'manual',
            isManual: true
        });

        res.json({ success: true, result });
    } catch (err) {
        console.error("Manual trigger error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get execution history
 */
export const getExecutionHistory = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { workflowId, status, limit = 50 } = req.query;

        const where = { companyId };
        if (workflowId) where.workflowId = workflowId;
        if (status) where.status = status;

        const executions = await prisma.workflowExecution.findMany({
            where,
            include: {
                workflow: { select: { id: true, name: true } }
            },
            orderBy: { startedAt: 'desc' },
            take: parseInt(limit)
        });

        res.json({ success: true, data: executions });
    } catch (err) {
        console.error("Get execution history error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get available triggers and actions
 */
export const getWorkflowOptions = async (req, res) => {
    try {
        res.json({
            success: true,
            triggers: [
                { type: 'invoice', events: ['created', 'updated', 'status_changed', 'overdue'] },
                { type: 'expense', events: ['created', 'approved', 'rejected', 'amount_exceeds'] },
                { type: 'customer', events: ['created', 'updated'] },
                { type: 'payment', events: ['received', 'overdue'] },
                { type: 'scheduled', events: ['daily', 'weekly', 'monthly'] }
            ],
            actions: [
                { type: 'sendEmail', label: 'Send Email', params: ['template', 'recipients'] },
                { type: 'sendReminder', label: 'Send Reminder', params: ['channel'] },
                { type: 'updateField', label: 'Update Field', params: ['model', 'field', 'value'] },
                { type: 'sendNotification', label: 'Send Notification', params: ['title', 'message'] },
                { type: 'callWebhook', label: 'Call Webhook', params: ['url', 'method', 'data'] }
            ]
        });
    } catch (err) {
        console.error("Get options error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// HELPER FUNCTIONS
// ============================================

function evaluateConditions(conditions, data) {
    if (!conditions || !Array.isArray(conditions)) return true;

    return conditions.every(cond => {
        const value = data[cond.field];

        switch (cond.operator) {
            case 'equals': return value === cond.value;
            case 'notEquals': return value !== cond.value;
            case 'gt': return value > cond.value;
            case 'gte': return value >= cond.value;
            case 'lt': return value < cond.value;
            case 'lte': return value <= cond.value;
            case 'contains': return String(value).includes(cond.value);
            case 'in': return Array.isArray(cond.value) && cond.value.includes(value);
            default: return true;
        }
    });
}

export default {
    getAllWorkflows,
    getWorkflowById,
    createWorkflow,
    updateWorkflow,
    deleteWorkflow,
    toggleWorkflow,
    manualTrigger,
    getExecutionHistory,
    getWorkflowOptions,
    triggerWorkflows // Export for use in other controllers
};
