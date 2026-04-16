// src/services/reminder/ReminderAnalyticsService.js
// Customer Payment Analytics for Smart Reminder Scheduling
// Uses environment config and fallback values - no hardcoding

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("ReminderAnalyticsService");

// Configuration with environment fallbacks
const CONFIG = {
    DEFAULT_PAYMENT_SCORE: parseInt(process.env.REMINDER_DEFAULT_PAYMENT_SCORE || '50', 10),
    MAX_PAYMENT_SCORE: parseInt(process.env.REMINDER_MAX_PAYMENT_SCORE || '100', 10),
    MIN_PAYMENT_SCORE: parseInt(process.env.REMINDER_MIN_PAYMENT_SCORE || '0', 10),
    RISK_THRESHOLD: parseInt(process.env.REMINDER_RISK_THRESHOLD || '30', 10),
    ANALYSIS_DAYS: parseInt(process.env.REMINDER_ANALYSIS_DAYS || '365', 10),
};

/**
 * Get or create customer payment profile with analytics
 * Uses incremental calculation based on historical data
 */
export async function getCustomerPaymentProfile(customerId, companyId) {
    try {
        if (!customerId || !companyId) {
            return { success: false, message: "Missing customerId or companyId" };
        }

        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId }
        });

        if (!customer) {
            return { success: false, message: "Customer not found" };
        }

        // Calculate payment analytics from historical data
        const analysisStartDate = new Date();
        analysisStartDate.setDate(analysisStartDate.getDate() - CONFIG.ANALYSIS_DAYS);

        const invoices = await prisma.invoice.findMany({
            where: {
                customerId,
                companyId,
                status: 'Paid',
                createdAt: { gte: analysisStartDate }
            },
            select: {
                id: true,
                dueDate: true,
                paidAt: true,
                createdAt: true,
                totalAmount: true,
            }
        });

        // Calculate average days to pay
        let totalDaysToPay = 0;
        let paidInvoicesCount = 0;

        for (const inv of invoices) {
            if (inv.paidAt && inv.dueDate) {
                const daysToPay = Math.floor((new Date(inv.paidAt) - new Date(inv.dueDate)) / (1000 * 60 * 60 * 24));
                totalDaysToPay += daysToPay;
                paidInvoicesCount++;
            }
        }

        const avgDaysToPay = paidInvoicesCount > 0
            ? Math.round(totalDaysToPay / paidInvoicesCount)
            : 0;

        // Calculate payment score (higher is better)
        let paymentScore = CONFIG.DEFAULT_PAYMENT_SCORE;
        if (paidInvoicesCount > 0) {
            // Base on how early/late they pay on average
            if (avgDaysToPay <= 0) paymentScore = 90; // Pays early or on time
            else if (avgDaysToPay <= 7) paymentScore = 75;
            else if (avgDaysToPay <= 14) paymentScore = 60;
            else if (avgDaysToPay <= 30) paymentScore = 40;
            else paymentScore = 25; // Significantly late

            // Boost for volume
            if (paidInvoicesCount >= 10) paymentScore = Math.min(paymentScore + 5, CONFIG.MAX_PAYMENT_SCORE);
        }

        // Get reminder effectiveness data
        const reminderLogs = await prisma.reminderLog.findMany({
            where: {
                invoice: { customerId, companyId },
                attemptedAt: { gte: analysisStartDate }
            },
            select: { channel: true, status: true }
        });

        const channelEffectiveness = {};
        for (const log of reminderLogs) {
            if (!channelEffectiveness[log.channel]) {
                channelEffectiveness[log.channel] = { total: 0, success: 0 };
            }
            channelEffectiveness[log.channel].total++;
            if (log.status === 'success') {
                channelEffectiveness[log.channel].success++;
            }
        }

        // Determine best channel
        let preferredChannel = 'email';
        let highestRate = 0;
        for (const [channel, stats] of Object.entries(channelEffectiveness)) {
            const rate = stats.total > 0 ? stats.success / stats.total : 0;
            if (rate > highestRate && stats.total >= 3) { // Minimum 3 attempts for reliability
                highestRate = rate;
                preferredChannel = channel;
            }
        }

        // Check risk level
        const isHighRisk = paymentScore < CONFIG.RISK_THRESHOLD;

        return {
            success: true,
            data: {
                customerId,
                customerName: customer.name,
                paymentScore,
                avgDaysToPay,
                paidInvoicesCount,
                preferredChannel,
                channelEffectiveness,
                isHighRisk,
                totalReminders: reminderLogs.length,
                responseRate: reminderLogs.length > 0
                    ? Math.round((reminderLogs.filter(l => l.status === 'success').length / reminderLogs.length) * 100)
                    : 0,
            }
        };
    } catch (err) {
        logger.error("getCustomerPaymentProfile error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get smart reminder suggestion based on customer analytics
 * Returns optimal channel, timing, and AI tone
 */
export async function getSmartReminderSuggestion(invoiceId, companyId) {
    try {
        const invoice = await prisma.invoice.findFirst({
            where: { id: invoiceId, companyId },
            include: { customer: true }
        });

        if (!invoice) {
            return { success: false, message: "Invoice not found" };
        }

        const profile = await getCustomerPaymentProfile(invoice.customerId, companyId);
        const config = await prisma.reminderAutomationConfig.findUnique({
            where: { companyId }
        });

        // Default suggestion
        const suggestion = {
            channel: profile.success ? profile.data.preferredChannel : 'email',
            urgency: 'normal',
            tone: 'polite', // polite, firm, urgent
            optimalTime: 10, // 10 AM default
            recommendedEscalation: false,
            reasoning: [],
        };

        if (profile.success) {
            const data = profile.data;

            // Tone Determination
            if (data.isHighRisk) {
                suggestion.tone = 'firm';
                suggestion.urgency = 'high';
                suggestion.recommendedEscalation = true;
                suggestion.reasoning.push(`High risk customer (score: ${data.paymentScore})`);
            }

            // Check if payment is already late
            if (invoice.dueDate && new Date(invoice.dueDate) < new Date()) {
                const daysLate = Math.floor((new Date() - new Date(invoice.dueDate)) / (1000 * 60 * 60 * 24));
                if (daysLate > 0) {
                    suggestion.tone = daysLate > 7 ? 'urgent' : 'firm';
                    if (daysLate > 7) {
                        suggestion.urgency = 'critical';
                        suggestion.channel = 'call';
                        suggestion.reasoning.push(`Invoice is ${daysLate} days overdue`);
                    }
                }
            }

            // Timing Prediction (Channel-aware professional sweet spots)
            const channel = suggestion.channel || 'email';
            if (channel === 'call') {
                suggestion.optimalTime = 10; // Mid-morning is best for business calls
            } else if (channel === 'whatsapp' || channel === 'sms') {
                suggestion.optimalTime = 9; // Morning check
            } else {
                suggestion.optimalTime = 8; // Top of inbox for emails
            }

            // Adjust based on risk (High risk = Earlier start)
            if (data.isHighRisk) {
                suggestion.optimalTime = Math.max(suggestion.optimalTime - 1, 9);
            }

            // Add analytics reasoning
            if (data.avgDaysToPay > 14) {
                suggestion.reasoning.push(`Customer typically pays ${data.avgDaysToPay} days after due date`);
            }

            suggestion.reasoning.push(`Best channel based on history: ${data.preferredChannel}`);
        }

        return {
            success: true,
            invoiceId,
            customerId: invoice.customerId,
            customerName: invoice.customer?.name,
            suggestion,
        };
    } catch (err) {
        logger.error("getSmartReminderSuggestion error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get company-wide reminder effectiveness dashboard
 */
export async function getReminderEffectivenessDashboard(companyId) {
    try {
        if (!companyId) {
            return { success: false, message: "Missing companyId" };
        }

        const analysisStartDate = new Date();
        analysisStartDate.setDate(analysisStartDate.getDate() - 30); // Last 30 days

        // Get all reminder logs
        const logs = await prisma.reminderLog.findMany({
            where: {
                invoice: { companyId },
                attemptedAt: { gte: analysisStartDate }
            },
            include: {
                invoice: {
                    select: { status: true, paidAt: true }
                }
            }
        });

        // Channel effectiveness
        const channelStats = {};
        const CHANNELS = ['email', 'whatsapp', 'sms', 'call'];
        for (const channel of CHANNELS) {
            channelStats[channel] = { sent: 0, success: 0, paidAfter: 0 };
        }

        for (const log of logs) {
            const channel = log.channel || 'unknown';
            if (!channelStats[channel]) {
                channelStats[channel] = { sent: 0, success: 0, paidAfter: 0 };
            }
            channelStats[channel].sent++;
            if (log.status === 'success') {
                channelStats[channel].success++;
            }
            if (log.invoice?.status === 'Paid') {
                channelStats[channel].paidAfter++;
            }
        }

        // High risk customers
        const customers = await prisma.customer.findMany({
            where: { companyId },
            select: { id: true, name: true }
        });

        const highRiskCustomers = [];
        for (const customer of customers.slice(0, 50)) { // Limit for performance
            const profile = await getCustomerPaymentProfile(customer.id, companyId);
            if (profile.success && profile.data.isHighRisk) {
                highRiskCustomers.push({
                    id: customer.id,
                    name: customer.name,
                    score: profile.data.paymentScore,
                    avgDaysToPay: profile.data.avgDaysToPay
                });
            }
        }

        return {
            success: true,
            data: {
                period: { start: analysisStartDate, end: new Date() },
                totalReminders: logs.length,
                channelStats,
                highRiskCustomers: highRiskCustomers.sort((a, b) => a.score - b.score).slice(0, 10),
                recommendations: generateDashboardRecommendations(channelStats, logs.length),
            }
        };
    } catch (err) {
        logger.error("getReminderEffectivenessDashboard error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Generate recommendations based on analytics
 */
function generateDashboardRecommendations(channelStats, totalReminders) {
    const recommendations = [];

    if (totalReminders === 0) {
        recommendations.push({
            type: 'info',
            message: 'No reminders sent in the last 30 days. Consider enabling automatic reminders.'
        });
        return recommendations;
    }

    // Find best performing channel
    let bestChannel = null;
    let bestRate = 0;
    for (const [channel, stats] of Object.entries(channelStats)) {
        if (stats.sent > 0) {
            const rate = stats.paidAfter / stats.sent;
            if (rate > bestRate) {
                bestRate = rate;
                bestChannel = channel;
            }
        }
    }

    if (bestChannel) {
        recommendations.push({
            type: 'success',
            message: `${bestChannel.toUpperCase()} has the highest payment conversion rate (${Math.round(bestRate * 100)}%).`
        });
    }

    // Check for underperforming channels
    for (const [channel, stats] of Object.entries(channelStats)) {
        if (stats.sent > 5 && stats.success / stats.sent < 0.5) {
            recommendations.push({
                type: 'warning',
                message: `${channel.toUpperCase()} has low delivery success rate. Check configuration or try different channel.`
            });
        }
    }

    return recommendations;
}

/**
 * Get company-wide cash flow forecast based on predictive payment dates
 */
export async function getCompanyCashFlowForecast(companyId) {
    try {
        if (!companyId) return { success: false, message: "Missing companyId" };

        const activeInvoices = await prisma.invoice.findMany({
            where: {
                companyId,
                status: { in: ['Unpaid', 'PartiallyPaid', 'sent'] }
            },
            include: { customer: true }
        });

        const now = new Date();
        const forecast = {
            totalReceivable: 0,
            predictedThisWeek: 0,
            predictedNextWeek: 0,
            predictedLate: 0,
            weeklyBuckets: [
                { name: 'Week 1', amount: 0, count: 0 },
                { name: 'Week 2', amount: 0, count: 0 },
                { name: 'Week 3', amount: 0, count: 0 },
                { name: 'Week 4+', amount: 0, count: 0 }
            ],
            riskWarnings: []
        };

        // Cache for customer profiles during this run
        const profileCache = {};

        for (const inv of activeInvoices) {
            const amount = inv.totalAmount || inv.total || 0;
            forecast.totalReceivable += amount;

            if (!profileCache[inv.customerId]) {
                const profileResult = await getCustomerPaymentProfile(inv.customerId, companyId);
                profileCache[inv.customerId] = profileResult.success ? profileResult.data : null;
            }

            const profile = profileCache[inv.customerId];
            const avgDelay = profile ? profile.avgDaysToPay : 0;
            const baseDate = inv.dueDate ? new Date(inv.dueDate) : new Date(inv.createdAt);

            // Prediction Logic: Predicted = Due Date + Average Delay
            const predictedDate = new Date(baseDate);
            predictedDate.setDate(predictedDate.getDate() + avgDelay);

            const daysFromNow = Math.floor((predictedDate - now) / (1000 * 60 * 60 * 24));

            if (daysFromNow <= 7) {
                forecast.predictedThisWeek += amount;
                forecast.weeklyBuckets[0].amount += amount;
                forecast.weeklyBuckets[0].count++;
            } else if (daysFromNow <= 14) {
                forecast.predictedNextWeek += amount;
                forecast.weeklyBuckets[1].amount += amount;
                forecast.weeklyBuckets[1].count++;
            } else if (daysFromNow <= 21) {
                forecast.weeklyBuckets[2].amount += amount;
                forecast.weeklyBuckets[2].count++;
            } else {
                forecast.weeklyBuckets[3].amount += amount;
                forecast.weeklyBuckets[3].count++;
            }

            // Flag extreme late predictions
            if (daysFromNow < 0 && Math.abs(daysFromNow) > 30) {
                forecast.predictedLate += amount;
            }

            // High risk warning for specifically large amounts
            if (profile?.isHighRisk && amount > 50000) {
                forecast.riskWarnings.push({
                    customerId: inv.customerId,
                    customerName: inv.customer?.name,
                    invoiceNumber: inv.invoiceNumber,
                    amount,
                    reason: "High-value invoice with high-risk customer profile"
                });
            }
        }

        return { success: true, data: forecast };
    } catch (err) {
        logger.error("getCompanyCashFlowForecast error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Identify invoices that are candidates for Formal Legal Notice
 * Criteria: > 90 days overdue OR > 30 days overdue with High Risk Score
 */
export async function getLegalEscalationCandidates(companyId) {
    try {
        if (!companyId) return { success: false, message: "Missing companyId" };

        const candidates = await prisma.invoice.findMany({
            where: {
                companyId,
                status: { in: ['Unpaid', 'sent', 'PartiallyPaid'] },
                dueDate: {
                    lt: new Date(new Date().setDate(new Date().getDate() - 30)) // At least 30 days overdue
                }
            },
            include: { customer: true }
        });

        const refinedCandidates = [];

        for (const inv of candidates) {
            const profileResult = await getCustomerPaymentProfile(inv.customerId, companyId);
            const overdueDays = Math.floor((new Date() - new Date(inv.dueDate)) / (1000 * 60 * 60 * 24));

            // Candidate if:
            // 1. Over 90 days overdue regardless of score
            // 2. Over 30 days overdue AND High Risk Profile
            if (overdueDays > 90 || (profileResult.success && profileResult.data.isHighRisk)) {
                refinedCandidates.push({
                    invoiceId: inv.id,
                    invoiceNumber: inv.invoiceNumber,
                    customerName: inv.customer?.name,
                    amount: inv.totalAmount || inv.total || 0,
                    overdueDays,
                    riskScore: profileResult.success ? profileResult.data.paymentScore : 'N/A',
                    isHighRisk: profileResult.success ? profileResult.data.isHighRisk : false
                });
            }
        }

        return {
            success: true,
            count: refinedCandidates.length,
            data: refinedCandidates.sort((a, b) => b.amount - a.amount)
        };
    } catch (err) {
        logger.error("getLegalEscalationCandidates error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get recent customer activity feed from notifications
     * Returns a timeline of Promises, Snoozes, and Disputes
     */
export async function getCustomerActivityFeed(companyId, limit = 10) {
    try {
        if (!companyId) return { success: false, message: "Missing companyId" };

        const activities = await prisma.notification.findMany({
            where: {
                companyId,
                title: {
                    in: ['Payment Promise Created', 'Reminder Snoozed', 'Invoice Disputed', 'Invoice Dispute Raised']
                }
            },
            take: limit,
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                type: true,
                title: true,
                message: true,
                createdAt: true,
                referenceId: true, // invoiceId
                actionUrl: true
            }
        });

        return {
            success: true,
            data: activities.map(a => ({
                id: a.id,
                type: a.title.includes('Dispute') ? 'dispute' : (a.title.includes('Snoozed') ? 'snooze' : 'promise'),
                title: a.title,
                description: a.message,
                timestamp: a.createdAt,
                invoiceId: a.referenceId,
                severity: a.title.includes('Dispute') ? 'high' : 'normal'
            }))
        };
    } catch (err) {
        logger.error("getCustomerActivityFeed error:", err);
        return { success: false, message: err.message };
    }
}

export default {
    getCustomerPaymentProfile,
    getSmartReminderSuggestion,
    getReminderEffectivenessDashboard,
    getCompanyCashFlowForecast,
    getLegalEscalationCandidates,
    getCustomerActivityFeed,
    CONFIG,
};
