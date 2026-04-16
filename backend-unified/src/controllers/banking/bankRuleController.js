import prisma from "../../utils/prisma.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[BankRule Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// --------------------------------------
// CRUD Operations
// --------------------------------------

/**
 * Create a new bank rule
 */
export const createBankRule = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            name,
            priority,
            conditions,
            categoryId,
            categoryName,
            description,
            markAs,
        } = req.body;

        if (!name || !conditions) {
            return res.status(400).json({
                success: false,
                message: "Name and conditions are required",
            });
        }

        // Check for duplicate rule name
        const existingRule = await prisma.bankRule.findFirst({
            where: { companyId, name },
        });

        if (existingRule) {
            return res.status(400).json({
                success: false,
                message: "A rule with this name already exists",
            });
        }

        const rule = await prisma.bankRule.create({
            data: {
                companyId,
                name,
                priority: priority || 0,
                conditions, // JSON: { field, operator, value }[]
                categoryId,
                categoryName,
                description,
                markAs,
            },
        });

        res.status(201).json({
            success: true,
            message: "Bank rule created successfully",
            data: rule,
        });
    } catch (err) {
        handleError(res, err, "Failed to create bank rule");
    }
};

/**
 * Get all bank rules for company
 */
export const getAllBankRules = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { isActive } = req.query;

        const where = { companyId };
        if (isActive !== undefined) {
            where.isActive = isActive === 'true';
        }

        const rules = await prisma.bankRule.findMany({
            where,
            orderBy: [{ priority: "desc" }, { name: "asc" }],
        });

        res.json({
            success: true,
            data: rules,
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch bank rules");
    }
};

/**
 * Get single bank rule by ID
 */
export const getBankRuleById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const rule = await prisma.bankRule.findFirst({
            where: { id, companyId },
        });

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Bank rule not found",
            });
        }

        res.json({ success: true, data: rule });
    } catch (err) {
        handleError(res, err, "Failed to fetch bank rule");
    }
};

/**
 * Update bank rule
 */
export const updateBankRule = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const existing = await prisma.bankRule.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Bank rule not found",
            });
        }

        const {
            name,
            priority,
            conditions,
            categoryId,
            categoryName,
            description,
            markAs,
            isActive,
        } = req.body;

        const updated = await prisma.bankRule.update({
            where: { id },
            data: {
                name: name ?? existing.name,
                priority: priority ?? existing.priority,
                conditions: conditions ?? existing.conditions,
                categoryId: categoryId ?? existing.categoryId,
                categoryName: categoryName ?? existing.categoryName,
                description: description ?? existing.description,
                markAs: markAs ?? existing.markAs,
                isActive: isActive ?? existing.isActive,
            },
        });

        res.json({
            success: true,
            message: "Bank rule updated successfully",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to update bank rule");
    }
};

/**
 * Delete bank rule
 */
export const deleteBankRule = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const rule = await prisma.bankRule.findFirst({
            where: { id, companyId },
        });

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Bank rule not found",
            });
        }

        await prisma.bankRule.delete({ where: { id } });

        res.json({
            success: true,
            message: "Bank rule deleted successfully",
        });
    } catch (err) {
        handleError(res, err, "Failed to delete bank rule");
    }
};

/**
 * Apply bank rules to a transaction
 */
export const applyRulesToTransaction = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { transactionDescription, transactionAmount, transactionType } = req.body;

        if (!transactionDescription) {
            return res.status(400).json({
                success: false,
                message: "Transaction description is required",
            });
        }

        // Get active rules sorted by priority
        const rules = await prisma.bankRule.findMany({
            where: { companyId, isActive: true },
            orderBy: { priority: "desc" },
        });

        let matchedRule = null;

        for (const rule of rules) {
            const conditions = rule.conditions;
            let allConditionsMet = true;

            for (const condition of conditions) {
                const { field, operator, value } = condition;
                let fieldValue;

                switch (field) {
                    case 'description':
                        fieldValue = transactionDescription.toLowerCase();
                        break;
                    case 'amount':
                        fieldValue = transactionAmount;
                        break;
                    case 'type':
                        fieldValue = transactionType?.toLowerCase();
                        break;
                    default:
                        fieldValue = '';
                }

                let conditionMet = false;
                const compareValue = typeof value === 'string' ? value.toLowerCase() : value;

                switch (operator) {
                    case 'contains':
                        conditionMet = fieldValue.includes(compareValue);
                        break;
                    case 'equals':
                        conditionMet = fieldValue === compareValue;
                        break;
                    case 'startsWith':
                        conditionMet = fieldValue.startsWith(compareValue);
                        break;
                    case 'endsWith':
                        conditionMet = fieldValue.endsWith(compareValue);
                        break;
                    case 'greaterThan':
                        conditionMet = fieldValue > compareValue;
                        break;
                    case 'lessThan':
                        conditionMet = fieldValue < compareValue;
                        break;
                    default:
                        conditionMet = false;
                }

                if (!conditionMet) {
                    allConditionsMet = false;
                    break;
                }
            }

            if (allConditionsMet) {
                matchedRule = rule;
                break;
            }
        }

        if (matchedRule) {
            // Update rule stats
            await prisma.bankRule.update({
                where: { id: matchedRule.id },
                data: {
                    appliedCount: { increment: 1 },
                    lastAppliedAt: new Date(),
                },
            });

            res.json({
                success: true,
                matched: true,
                data: {
                    ruleId: matchedRule.id,
                    ruleName: matchedRule.name,
                    categoryId: matchedRule.categoryId,
                    categoryName: matchedRule.categoryName,
                    description: matchedRule.description,
                    markAs: matchedRule.markAs,
                },
            });
        } else {
            res.json({
                success: true,
                matched: false,
                message: "No matching rule found",
            });
        }
    } catch (err) {
        handleError(res, err, "Failed to apply bank rules");
    }
};

/**
 * Toggle rule active status
 */
export const toggleRuleStatus = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const rule = await prisma.bankRule.findFirst({
            where: { id, companyId },
        });

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Bank rule not found",
            });
        }

        const updated = await prisma.bankRule.update({
            where: { id },
            data: { isActive: !rule.isActive },
        });

        res.json({
            success: true,
            message: `Bank rule ${updated.isActive ? 'activated' : 'deactivated'} successfully`,
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to toggle bank rule status");
    }
};

export default {
    createBankRule,
    getAllBankRules,
    getBankRuleById,
    updateBankRule,
    deleteBankRule,
    applyRulesToTransaction,
    toggleRuleStatus,
};
