
import prisma from "../../utils/prisma.js";

class BankRuleService {
    /**
     * Apply active rules to a list of transactions
     * @param {string} companyId 
     * @param {Array} transactions 
     */
    async applyRulesToTransactions(companyId, transactions) {
        const rules = await prisma.bankRule.findMany({
            where: { companyId, isActive: true },
            orderBy: { priority: "desc" },
        });

        const results = [];

        for (const txn of transactions) {
            const matchedRule = this.findMatchingRule(rules, txn);
            if (matchedRule) {
                results.push({
                    transactionId: txn.id,
                    ruleId: matchedRule.id,
                    ruleName: matchedRule.name,
                    categoryId: matchedRule.categoryId,
                    categoryName: matchedRule.categoryName,
                    markAs: matchedRule.markAs,
                    projectId: matchedRule.projectId // Added to schema but not yet in rule model, will handle gracefully
                });
            }
        }

        return results;
    }

    /**
     * Internal logic to find the first matching rule for a transaction
     */
    findMatchingRule(rules, txn) {
        for (const rule of rules) {
            const conditions = rule.conditions;
            if (!Array.isArray(conditions)) continue;

            let allConditionsMet = true;

            for (const condition of conditions) {
                const { field, operator, value } = condition;
                let fieldValue;

                switch (field) {
                    case 'description':
                        fieldValue = (txn.description || '').toLowerCase();
                        break;
                    case 'amount':
                        fieldValue = txn.amount;
                        break;
                    case 'type':
                        fieldValue = (txn.type || '').toLowerCase();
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
                return rule;
            }
        }
        return null;
    }

    /**
     * Mark a rule as applied for statistics
     */
    async trackRuleApplication(ruleId) {
        return prisma.bankRule.update({
            where: { id: ruleId },
            data: {
                appliedCount: { increment: 1 },
                lastAppliedAt: new Date(),
            },
        });
    }
}

export const bankRuleService = new BankRuleService();
export default bankRuleService;
