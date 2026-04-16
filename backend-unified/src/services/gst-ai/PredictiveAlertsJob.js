import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import notificationService from "../notification/notificationService.js";
import { aiInsightsService } from "./aiInsightsService.js";
import { getBudgetForecast } from "../budget/BudgetForecastAIService.js";
import cron from "node-cron";
import pLimit from "p-limit";

const limit = pLimit(3); // Process 3 companies in parallel to avoid DB stress

const logger = createLogger("PredictiveAlertsJob");

export class PredictiveAlertsJob {
    /**
     * Run full scan for all active companies
     */
    async runAll() {
        logger.info("🚀 Starting global Predictive Alerts scan...");
        const companies = await prisma.company.findMany({
            where: { isActive: true },
            include: { reminderConfig: true }
        });

        const scanPromises = companies.map(company => limit(async () => {
            // Check if proactive anomalies are enabled
            if (company.reminderConfig && !company.reminderConfig.proactiveAnomalyEnabled) {
                logger.info(`⏭️ Proactive anomalies disabled for company ${company.id}`);
                return;
            }
            await this.runForCompany(company.id, company.reminderConfig);
        }));

        await Promise.allSettled(scanPromises);
        logger.info("✅ Global scan completed.");
    }

    /**
     * Run scan for a specific company
     */
    async runForCompany(companyId, config = null) {
        try {
            logger.info(`🔍 Scanning for alerts: ${companyId}`);

            await this.checkLowStock(companyId, config);
            await this.checkSpendingSpikes(companyId, config);
            await this.checkHighValueDues(companyId, config);
            await this.checkBudgetAnomalies(companyId, config);

        } catch (error) {
            logger.error(`❌ Scan failed for ${companyId}: ${error.message}`);
        }
    }

    /**
     * Identify items below reorder point
     */
    async checkLowStock(companyId, config) {
        const lowStockItems = await prisma.item.findMany({
            where: {
                companyId,
                quantity: { lte: prisma.item.fields.reorderPoint },
                reorderPoint: { gt: 0 }
            },
            take: 5
        });

        for (const item of lowStockItems) {
            const lastAlert = await prisma.aIAnomaly.findFirst({
                where: { companyId, type: 'LOW_STOCK', referenceId: item.id },
                orderBy: { createdAt: 'desc' }
            });

            // Only notify if no alert in last 24h
            if (lastAlert && lastAlert.createdAt > new Date(Date.now() - 24 * 60 * 60 * 1000)) continue;

            await this._createAlert({
                companyId,
                type: 'LOW_STOCK',
                severity: 'MEDIUM',
                description: `Stock for "${item.title}" is low (${item.quantity} ${item.unit} left). Reorder point: ${item.reorderPoint}.`,
                referenceType: 'ITEM',
                referenceId: item.id,
                data: { itemName: item.title, currentQty: item.quantity, reorderPoint: item.reorderPoint, unit: item.unit },
                buttons: [
                    { id: `InventoryReorder_${item.id}`, text: "📦 Order More" },
                    { id: `InventoryView_${item.id}`, text: "🔍 Details" }
                ],
                config
            });
        }
    }

    /**
     * Detect sudden spending spikes in last 24h
     */
    async checkSpendingSpikes(companyId, config) {
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

        // Sum expenses in last 24h
        const recentExpenses = await prisma.expense.aggregate({
            where: { companyId, createdAt: { gte: yesterday } },
            _sum: { totalAmount: true }
        });

        const totalRecent = recentExpenses._sum.totalAmount || 0;

        // Compare to prev 7 day avg
        const sevenDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
        const historyExpenses = await prisma.expense.aggregate({
            where: {
                companyId,
                createdAt: { gte: sevenDaysAgo, lt: yesterday }
            },
            _sum: { totalAmount: true }
        });

        const avgDaily = (historyExpenses._sum.totalAmount || 0) / 7;

        if (totalRecent > (avgDaily * 2) && totalRecent > 10000) {
            await this._createAlert({
                companyId,
                type: 'SPENDING_SPIKE',
                severity: 'HIGH',
                description: `Unusual spending spike detected! ₹${totalRecent.toLocaleString()} spent in last 24h, which is ${Math.round((totalRecent / avgDaily) * 100)}% higher than your daily average.`,
                referenceType: 'EXPENSE',
                data: { totalRecent, avgDaily },
                buttons: [
                    { id: `AIQuery_show expenses from yesterday`, text: "📋 Show Bills" },
                    { id: `AIQuery_analyze my spending spikes`, text: "🧠 Analyze Why" }
                ],
                config
            });
        }
    }

    /**
     * Flag high-value vendor payments due in next 48h
     */
    async checkHighValueDues(companyId, config) {
        const soon = new Date(Date.now() + 48 * 60 * 60 * 1000);

        const highBills = await prisma.vendorTransaction.findMany({
            where: {
                companyId,
                transactionType: 'Purchase',
                status: { not: 'Paid' },
                dueDate: { lte: soon, gte: new Date() },
                totalAmount: { gte: 50000 }
            },
            include: { vendor: true }
        });

        for (const bill of highBills) {
            await this._createAlert({
                companyId,
                type: 'HIGH_VALUE_DUE',
                severity: 'MEDIUM',
                description: `High-value payment of ₹${bill.totalAmount.toLocaleString()} to ${bill.vendor.name} is due in 48 hours.`,
                referenceType: 'BILL',
                referenceId: bill.id,
                data: { amount: bill.totalAmount, vendorName: bill.vendor.name, dueDate: bill.dueDate },
                buttons: [
                    { id: `BillPay_${bill.id}`, text: "💸 Pay Now" },
                    { id: `BillVerify_${bill.id}`, text: "🧐 Verify Bill" }
                ],
                config
            });
        }
    }

    /**
     * Check for budget overrun risks using AI forecasting
     */
    async checkBudgetAnomalies(companyId, config) {
        try {
            const activeBudgets = await prisma.budget.findMany({
                where: { companyId, status: 'Active' },
                select: { id: true, name: true }
            });

            for (const b of activeBudgets) {
                const forecast = await getBudgetForecast(b.id, companyId);

                if (forecast.riskAssessment.overallRisk === 'High' || forecast.riskAssessment.totalPredictedOverrun > 0) {
                    const lastAlert = await prisma.aIAnomaly.findFirst({
                        where: { companyId, type: 'BUDGET_OVERRUN_RISK', referenceId: b.id },
                        orderBy: { createdAt: 'desc' }
                    });

                    // Only notify once every 3 days for the same budget unless severity changes
                    if (lastAlert && lastAlert.createdAt > new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)) continue;

                    const description = forecast.riskAssessment.overallRisk === 'High'
                        ? `Budget \"${b.name}\" is at high risk of overrun. Projected spend: ₹${forecast.financialSummary.totalProjected.toLocaleString()}.`
                        : `Budget \"${b.name}\" is projected to exceed its limit by ₹${forecast.riskAssessment.totalPredictedOverrun.toLocaleString()}.`;

                    await this._createAlert({
                        companyId,
                        type: 'BUDGET_OVERRUN_RISK',
                        severity: forecast.riskAssessment.overallRisk === 'High' ? 'HIGH' : 'MEDIUM',
                        description,
                        referenceType: 'BUDGET',
                        referenceId: b.id,
                        data: {
                            budgetName: b.name,
                            projectedTotal: forecast.financialSummary.totalProjected,
                            overrun: forecast.riskAssessment.totalPredictedOverrun,
                            riskLevel: forecast.riskAssessment.overallRisk
                        },
                        buttons: [
                            { id: `AIQuery_show me the budget forecast for ${b.name}`, text: "📊 View Forecast" },
                            { id: `AIQuery_how can I optimize my budget for ${b.name}?`, text: "🧠 Optimization Tips" }
                        ],
                        config
                    });
                }
            }
        } catch (error) {
            logger.warn(`Failed to check budget anomalies for ${companyId}: ${error.message}`);
        }
    }

    /**
     * Helper: Record anomaly and notify admins
     */
    async _createAlert({ companyId, type, severity, description: fallbackDescription, referenceType, referenceId, buttons, data = {}, config = null }) {
        // 0. Check Threshold
        if (config && config.anomalyThreshold) {
            const severityRank = { 'LOW': 1, 'MEDIUM': 2, 'HIGH': 3, 'CRITICAL': 4 };
            const alertRank = severityRank[severity] || 1;
            const thresholdRank = severityRank[config.anomalyThreshold] || 2;

            if (alertRank < thresholdRank) {
                logger.info(`⏭️ Skipping alert ${type} for ${companyId} due to threshold ${config.anomalyThreshold} (Alert: ${severity})`);
                return;
            }
        }

        // 1. Get AI Narration
        const aiNarration = await aiInsightsService.narrateAnomaly(type, data, companyId);
        const finalTitle = aiNarration?.title || `🚨 ${type.split('_').join(' ')}`;
        const finalDescription = aiNarration?.message || fallbackDescription;

        // 2. Log to DB
        await prisma.aIAnomaly.create({
            data: {
                companyId,
                type,
                severity,
                description: finalDescription,
                referenceType,
                referenceId,
                metadata: { ...data, buttons, aiNarrated: !!aiNarration }
            }
        });

        // 3. Notify Admins via WhatsApp
        const admins = await prisma.companyUser.findMany({
            where: { companyId, role: { name: 'admin' } },
            select: { userId: true }
        });

        for (const admin of admins) {
            await notificationService.createNotification({
                companyId,
                userId: admin.userId,
                type: 'BUSINESS_ANOMALY',
                title: finalTitle,
                message: finalDescription,
                sendWhatsApp: true,
                sendInApp: true,
                priority: severity === 'HIGH' ? 'HIGH' : 'NORMAL',
                data: { buttons }
            });
        }
    }

    /**
     * Start the background job
     */
    start() {
        // Run every morning at 10am
        cron.schedule("0 10 * * *", () => this.runAll(), {
            timezone: "Asia/Kolkata"
        });
        logger.info("📅 Predictive Alerts Job scheduled (10 AM Daily)");
    }
}

export const predictiveAlertsJob = new PredictiveAlertsJob();
export default predictiveAlertsJob;
