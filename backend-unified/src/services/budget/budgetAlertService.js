// src/services/budget/budgetAlertService.js
// Budget Alert Email Service for notifying users about budget thresholds
import transporter from '../../config/admin/email.js';
import config from '../../config/admin/index.js';
import prisma from '../../utils/prisma.js';
import logger from '../../common/logger.js';
import { aiInsightsService } from '../gst-ai/aiInsightsService.js';

/**
 * Format currency for email display
 */
const formatCurrency = (amount, currency = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount || 0);
};

/**
 * Budget Alert Email Service
 * Handles sending budget threshold alerts to company owners/admins
 */
class BudgetAlertService {

    /**
     * Check all active companies for budget alerts and send emails
     * Called by cron job daily
     */
    async processAllCompanyAlerts() {
        logger.info('Starting daily budget alert check...');

        try {
            // Get all companies with active budgets
            const companies = await prisma.company.findMany({
                where: {
                    budgets: {
                        some: {
                            status: 'Active'
                        }
                    }
                },
                include: {
                    owner: true,
                    budgets: {
                        where: { status: 'Active' },
                        include: {
                            items: {
                                include: {
                                    category: true
                                }
                            }
                        }
                    }
                }
            });

            logger.info(`Found ${companies.length} companies with active budgets`);

            const results = [];

            for (const company of companies) {
                try {
                    const alerts = await this.checkCompanyBudgetAlerts(company);
                    if (alerts.length > 0) {
                        await this.sendBudgetAlertEmail(company.owner, company, alerts);
                        results.push({ companyId: company.id, success: true, alertCount: alerts.length });
                    }
                } catch (err) {
                    console.error(`❌ [Budget Alerts] Error processing company ${company.id}:`, err);
                    results.push({ companyId: company.id, success: false, error: err.message });
                }
            }

            return results;
        } catch (error) {
            console.error('❌ [Budget Alerts] Error in processAllCompanyAlerts:', error);
            throw error;
        }
    }

    /**
     * Check budget alerts for a specific company
     */
    async checkCompanyBudgetAlerts(company) {
        const alerts = [];
        const currency = company.baseCurrency || 'INR';

        for (const budget of company.budgets) {
            // Get actual spending for this budget period
            const expenses = await prisma.expense.aggregate({
                where: {
                    companyId: company.id,
                    date: {
                        gte: new Date(budget.startDate),
                        lte: new Date(budget.endDate)
                    },
                    status: { in: ['Approved', 'Paid'] }
                },
                _sum: { amount: true }
            });

            const totalActual = expenses._sum.amount || 0;
            const totalBudget = budget.totalBudgeted || 0;
            const percentUsed = totalBudget > 0 ? (totalActual / totalBudget) * 100 : 0;

            // Check budget-level thresholds
            if (percentUsed >= (budget.criticalThreshold || 100)) {
                alerts.push({
                    budgetName: budget.name,
                    categoryName: 'Overall Budget',
                    severity: 'Critical',
                    percentUsed: percentUsed.toFixed(1),
                    budgeted: formatCurrency(totalBudget, currency),
                    actual: formatCurrency(totalActual, currency),
                    remaining: formatCurrency(totalBudget - totalActual, currency)
                });
            } else if (percentUsed >= (budget.warningThreshold || 80)) {
                alerts.push({
                    budgetName: budget.name,
                    categoryName: 'Overall Budget',
                    severity: 'Warning',
                    percentUsed: percentUsed.toFixed(1),
                    budgeted: formatCurrency(totalBudget, currency),
                    actual: formatCurrency(totalActual, currency),
                    remaining: formatCurrency(totalBudget - totalActual, currency)
                });
            }

            // Check per-category alerts
            for (const item of budget.items) {
                const categoryExpenses = await prisma.expense.aggregate({
                    where: {
                        companyId: company.id,
                        categoryId: item.categoryId,
                        date: {
                            gte: new Date(budget.startDate),
                            lte: new Date(budget.endDate)
                        },
                        status: { in: ['Approved', 'Paid'] }
                    },
                    _sum: { amount: true }
                });

                const categoryActual = categoryExpenses._sum.amount || 0;
                const categoryBudget = item.amount || 0;
                const categoryPercent = categoryBudget > 0 ? (categoryActual / categoryBudget) * 100 : 0;

                if (categoryPercent >= (budget.criticalThreshold || 100)) {
                    alerts.push({
                        budgetName: budget.name,
                        categoryName: item.category?.name || 'Unknown Category',
                        severity: 'Critical',
                        percentUsed: categoryPercent.toFixed(1),
                        budgeted: formatCurrency(categoryBudget, currency),
                        actual: formatCurrency(categoryActual, currency),
                        remaining: formatCurrency(categoryBudget - categoryActual, currency)
                    });
                } else if (categoryPercent >= (budget.warningThreshold || 80)) {
                    alerts.push({
                        budgetName: budget.name,
                        categoryName: item.category?.name || 'Unknown Category',
                        severity: 'Warning',
                        percentUsed: categoryPercent.toFixed(1),
                        budgeted: formatCurrency(categoryBudget, currency),
                        actual: formatCurrency(categoryActual, currency),
                        remaining: formatCurrency(categoryBudget - categoryActual, currency)
                    });
                }
            }
        }

        return alerts;
    }

    /**
     * Send budget alert email to company owner/admin
     */
    async sendBudgetAlertEmail(user, company, alerts) {
        if (!user?.email) {
            console.warn(`⚠️ [Budget Alerts] No email for company ${company.id} owner`);
            return;
        }

        const criticalCount = alerts.filter(a => a.severity === 'Critical').length;
        const warningCount = alerts.filter(a => a.severity === 'Warning').length;

        // AI Narration (Phase 10 Cleanup)
        let aiNarration = null;
        if (aiInsightsService.enabled) {
            aiNarration = await aiInsightsService.narrateEvent(
                company.id,
                'BUDGET_ALERT',
                {
                    criticalCount,
                    warningCount,
                    alerts: alerts.map(a => ({ category: a.categoryName, used: a.percentUsed + '%' }))
                },
                "You are a professional financial controller. Be direct and alerting."
            );
        }

        const subject = aiNarration?.title || (criticalCount > 0
            ? `🚨 Critical Budget Alert - ${company.name}`
            : `⚠️ Budget Warning - ${company.name}`);

        const aiMessage = aiNarration ? `
            <div style="background: #F3F4F6; border-left: 4px solid #4F46E5; padding: 16px; margin-bottom: 20px; border-radius: 4px;">
                <p style="margin: 0; color: #374151; font-style: italic;">"${aiNarration.message}"</p>
            </div>
        ` : '';

        const alertRows = alerts.map(alert => `
            <tr style="border-bottom: 1px solid #E5E7EB;">
                <td style="padding: 12px; ${alert.severity === 'Critical' ? 'color: #DC2626;' : 'color: #D97706;'}">${alert.severity === 'Critical' ? '🔴' : '🟡'} ${alert.severity}</td>
                <td style="padding: 12px;">${alert.budgetName}</td>
                <td style="padding: 12px;">${alert.categoryName}</td>
                <td style="padding: 12px; font-weight: bold;">${alert.percentUsed}%</td>
                <td style="padding: 12px;">${alert.budgeted}</td>
                <td style="padding: 12px;">${alert.actual}</td>
            </tr>
        `).join('');

        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto;">
                <h2>Budget Alert Summary</h2>
                <p>Hi ${user.name || 'there'},</p>
                
                ${aiMessage}

                <p>The following budget thresholds have been exceeded for <strong>${company.name}</strong>:</p>
                
                <div style="background: ${criticalCount > 0 ? '#FEF2F2' : '#FFFBEB'}; border-left: 4px solid ${criticalCount > 0 ? '#DC2626' : '#D97706'}; padding: 16px; margin: 20px 0; border-radius: 4px;">
                    <p style="margin: 0; font-size: 18px;">
                        <strong>🔴 ${criticalCount} Critical</strong> | <strong>🟡 ${warningCount} Warning</strong>
                    </p>
                </div>

                <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px;">
                    <thead style="background: #F3F4F6;">
                        <tr>
                            <th style="padding: 12px; text-align: left;">Status</th>
                            <th style="padding: 12px; text-align: left;">Budget</th>
                            <th style="padding: 12px; text-align: left;">Category</th>
                            <th style="padding: 12px; text-align: left;">% Used</th>
                            <th style="padding: 12px; text-align: left;">Budgeted</th>
                            <th style="padding: 12px; text-align: left;">Actual</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${alertRows}
                    </tbody>
                </table>

                <p>
                    <a href="${config.frontendUrl}/budgets" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Budgets</a>
                </p>

                <p style="color: #6B7280; font-size: 12px; margin-top: 30px;">
                    This is an automated alert from Accula AI. To adjust alert thresholds, edit your budget settings.
                </p>
                
                <p>Best regards,<br>The Accula AI Team</p>
            </div>
        `;

        return await this.sendEmail(user.email, subject, html);
    }

    /**
     * Send email helper
     */
    async sendEmail(to, subject, html) {
        try {
            const info = await transporter.sendMail({
                from: config.email.from,
                to,
                subject,
                html,
            });

            logger.info(`Email sent to ${to}: ${info.messageId}`);
            return info;
        } catch (error) {
            console.error('❌ [Budget Alerts] Email sending failed:', error);
            throw error;
        }
    }
}

export default new BudgetAlertService();
