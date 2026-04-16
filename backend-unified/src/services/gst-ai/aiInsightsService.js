// src/services/gst-ai/aiInsightsService.js
import { BaseAIService } from "../ai/BaseAIService.js";
import { PromptRegistry } from "../ai/PromptRegistry.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("AIInsightsService");

/**
 * AI Insights Service - Generates intelligence for the Daily Digest and Portals.
 * Extends BaseAIService for unified audit logging and multi-tenant security.
 */
export class AIInsightsService extends BaseAIService {
    constructor() {
        super("AIInsightsService");
        this.enabled = process.env.AI_ENABLED === 'true' && !!this.openRouterApiKey;

        if (this.enabled) {
            logger.info(`AI Insights Service initialized (Multi-Tenant Ready)`);
        }
    }

    /**
     * Helper: Centralized method for JSON-based insights
     */
    async _getStructuredInsight(prompt, companyId, systemPrompt, intent = 'business_insight') {
        try {
            const result = await this.executeQuery(prompt, {
                companyId,
                systemPrompt,
                intent,
                json: true,
                useFastModel: true
            });

            if (!result.success || !result.text) return null;

            // Cleanup & Parse
            let content = result.text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            return JSON.parse(content);
        } catch (err) {
            logger.error(`❌ Reminder AI Generation failed [${companyId}]: ${err.message}`);
            throw err;
        }
    }

    /**
     * Generate intelligent daily digest summary
     */
    async generateDigestSummary(businessData, userName = "there", companyId) {
        if (!this.enabled || !companyId) {
            return null;
        }

        const prompt = `Generate a personalized daily digest summary for a business owner.
        DATA:
        - User: ${userName}
        - Pending Invoices: ${businessData.pendingInvoices}
        - Overdue Invoices: ${businessData.overdueInvoices}
        - Today's Revenue: ₹${(businessData.todayRevenue || 0).toLocaleString('en-IN')}
        - Receivables: ₹${(businessData.pendingPayments || 0).toLocaleString('en-IN')}
        - MTD Profit: ₹${(businessData.monthNetProfit || 0).toLocaleString('en-IN')}
        - CRITICAL ALERTS: ${JSON.stringify(businessData.alerts || [])}

        RESPOND WITH JSON:
        {
          "greeting": "Personalized greeting",
          "summary": "2-3 sentence health summary",
          "highlights": ["Point 1 with emoji", "Point 2 with emoji"],
          "predictions": ["Insight 1", "Insight 2"],
          "mood": "excellent|good|attention_needed|urgent",
          "priorityAction": "Most important task"
        }`;

        const result = await this._getStructuredInsight(prompt, companyId, "You are a professional business assistant for an accounting SaaS.", "daily_digest");
        return result ? { aiGenerated: true, ...result } : null;
    }

    /**
     * Generate intelligent employee digest summary
     */
    async generateEmployeeDigestSummary(data, employeeName = "there", companyId) {
        if (!this.enabled || !companyId) {
            return null;
        }

        const prompt = `Generate a personalized daily digest summary for an employee.
        DATA:
        - Employee: ${employeeName}
        - Attendance Today: ${data.attendance || 'Not marked yet'}
        - Pending Leaves: ${data.pendingLeaves}
        - Team Status: ${data.teamSummary || 'Normal'}
        - Open Tasks/Tickets: ${data.openTasks}
        - Pending Approvals (for them): ${data.pendingApprovals}

        RESPOND WITH JSON:
        {
          "greeting": "Friendly greeting (e.g., 'Good morning, [Name]!')",
          "summary": "2 sentence summary of their work day status",
          "highlights": ["Point 1 with emoji (e.g., progress on leave)", "Point 2 with emoji"],
          "tips": ["Tip for productivity or well-being"],
          "mood": "productive|balanced|busy|urgent",
          "priorityAction": "Most important task for today"
        }`;

        const result = await this._getStructuredInsight(prompt, companyId, "You are a helpful and supportive HR assistant.", "employee_digest");
        return result ? { aiGenerated: true, ...result } : null;
    }


    /**
     * Generate deep financial insight
     */
    async generateFinancialInsight(reportType, reportData, companyId) {
        const prompt = `Analyze this ${reportType} report: ${JSON.stringify(reportData)}
        Return JSON: { "analysis": "...", "keyTrends": [], "anomalies": [], "recommendations": [], "score": 1-100 }`;

        return await this._getStructuredInsight(prompt, companyId, "You are a Senior Financial Analyst.", `financial_insight_${reportType}`);
    }

    /**
     * Generate customer-specific retention strategy
     */
    async generateCustomerStrategy(customerData, companyId) {
        const prompt = `Create retention strategy: ${JSON.stringify(customerData)}
        Return JSON: { "reasoning": "...", "sentiment": "...", "strategy": "...", "nextBestAction": "..." }`;

        return await this._getStructuredInsight(prompt, companyId, "You are a Customer Success AI.", "customer_strategy");
    }

    /**
     * Generate intelligent vendor digest
     */
    async generateVendorDigest(vendorData, companyId) {
        const prompt = `Generate a professional vendor partnership digest.
        DATA: ${JSON.stringify(vendorData)}
        Return JSON with summary, highlights, recommendation, and healthScore.`;

        return await this._getStructuredInsight(prompt, companyId, "You are a Strategic Partnership Advisor.", "vendor_digest");
    }

    /**
     * Generate daily business health snapshot for admins
     */
    async generateAdminDashboardSnapshot(data, companyId) {
        const prompt = `Generate a high-level strategic snapshot for a company admin.
        DATA:
        - Company: ${data.companyName}
        - Today's Sales: ₹${data.todaySales.toLocaleString()}
        - Today's Expenses: ₹${data.todayExpenses.toLocaleString()}
        - Total Receivables: ₹${data.totalReceivables.toLocaleString()}
        - Total Payables: ₹${data.totalPayables.toLocaleString()}

        RESPOND WITH JSON:
        {
          "summary": "1 sentence executive summary of business health",
          "kpis": ["2-3 key trend observations with emojis"],
          "alert": "Most critical financial risk (if any) or 'Healthy'",
          "suggestion": "1 high-level strategic recommendation"
        }`;

        return await this._getStructuredInsight(prompt, companyId, "You are a professional CFO and business advisor.", "admin_snapshot");
    }

    /**
     * Generate deep attendance behavior analysis
     */
    async generateAttendanceDeepScan(data, companyId) {
        const prompt = `Perform a deep behavior analysis of this employee's attendance data.
        DATA: ${JSON.stringify(data)}

        RESPOND WITH JSON:
        {
          "analysis": "2 sentence summary of habits (consistency, timeliness)",
          "patterns": ["Insight on late arrivals", "Observation on leave usage"],
          "advice": "1 positive recommendation for work-life balance or productivity",
          "score": "Attendance health score 1-100"
        }`;

        return await this._getStructuredInsight(prompt, companyId, "You are an expert HR Data Scientist.", "attendance_deep_scan");
    }

    /**
     * Generate deep analysis of pending bills and payables
     */
    async generateBillsDeepScan(data, companyId) {
        const prompt = `Analyze this Accounts Payable (AP) aging data and provide strategic cash flow advice.
        DATA:
        - Total Payables: ₹${(data.totalPayables || 0).toLocaleString()}
        - Bill Count: ${data.billCount}
        - Aging Buckets: ${JSON.stringify(data.buckets)}
        - Top Vendors: ${JSON.stringify(data.byVendor?.slice(0, 3))}

        RESPOND WITH JSON:
        {
          "analysis": "2 sentence summary of payable health and urgency",
          "risks": ["Observation on overdue bills", "Impact on vendor relationships"],
          "strategy": ["Recommendation for payment prioritization", "Negotiation tip"],
          "liquidityScore": "Score 1-100 based on payables vs urgency"
        }`;

        return await this._getStructuredInsight(prompt, companyId, "You are a Senior Strategic Procurement Advisor.", "bills_deep_scan");
    }

    /**
     * Generate a natural narration for a business anomaly/alert
     */
    async narrateAnomaly(type, data, companyId) {
        if (!this.enabled || !companyId) {
            return null; // Fallback to provided description in job
        }

        const prompt = `Narrate this business alert for a WhatsApp notification. 
        Be concise, professional, and slightly proactive. 
        
        TYPE: ${type}
        DATA: ${JSON.stringify(data)}
        
        RESPOND WITH JSON:
        {
          "title": "Short title with emoji",
          "message": "1-2 sentence narration"
        }`;

        const result = await this._getStructuredInsight(prompt, companyId, "You are a proactive business advisor.", "anomaly_narration");
        return result;
    }

    /**
     * Generate a contextual proactive tip for a WhatsApp user
     */
    async generateProactiveTip(companyId, entityType, name, role = null) {
        if (!this.enabled || !companyId) return null;

        const roleContext = role === 'admin' || role === 'owner' ? 'Business Owner/Admin' : (entityType === 'vendor' ? 'Partner/Vendor' : (entityType === 'customer' ? 'Customer' : 'Employee'));

        const prompt = `Generate a very short (max 12 words) proactive business tip or question for a ${roleContext} named ${name}.
        Context: They just finished a query. 
        Goal: Be helpful and encouraging. 
        Examples for Owners: "Want me to list your top 3 overdue invoices?", "I can generate a profit report."
        Examples for Vendors: "I can check your pending payments for you.", "Want to see your active POs?"
        Examples for Customers: "Want to download your latest statement?", "I can help with billing queries."
        Examples for Employees: "Want to check your leave balance?", "I can help you mark your attendance."`;

        const result = await this.executeQuery(prompt, {
            companyId,
            systemPrompt: "You are a helpful business assistant.",
            intent: "proactive_tip",
            useFastModel: true
        });

        return result.success ? result.text.trim() : null;
    }

    /**
     * Universal Narration for any Business Event
     */
    async narrateEvent(companyId, eventType, eventData, personaHint = "You are a professional business advisor.") {
        if (!this.enabled || !companyId) return null;

        const prompt = `Narrate this business event for a notification. 
        Be concise, professional, and helpful. 
        
        EVENT_TYPE: ${eventType}
        EVENT_DATA: ${JSON.stringify(eventData)}
        
        RESPOND WITH JSON:
        {
          "title": "Short title with relevant emoji",
          "message": "1-2 sentence narration"
        }`;

        return await this._getStructuredInsight(prompt, companyId, personaHint, "event_narration");
    }

    /**
     * Generate a deep audit for TDS compliance risks
     */
    async generateTDSDeepScan(data, companyId) {
        if (!this.enabled || !companyId) {
            // Rule-based fallback for compliance safety
            return {
                aiGenerated: false,
                auditSummary: "Basic compliance check performed (AI Analysis Disabled).",
                complianceScore: data.missingPANCount > 0 ? 70 : 95,
                risks: [
                    ...(data.missingPANCount > 0 ? [{ type: "PAN_MISSING", severity: "HIGH", message: `${data.missingPANCount} vendors are missing PANs. 20% TDS will be applied.` }] : []),
                    ...(data.unpaidLiability > 0 ? [{ type: "UNPAID_LIABILITY", severity: "MEDIUM", message: `₹${data.unpaidLiability.toLocaleString()} TDS liability is pending deposit.` }] : [])
                ],
                proactiveAdvice: ["Enable AI for deep aggregate threshold analysis.", "Verify PANs to avoid higher deduction rates."]
            };
        }

        const prompt = `Perform a deep compliance audit for Tax Deducted at Source (TDS).
        DATA:
        - Total Deductions: ₹${(data.totalTds || 0).toLocaleString()}
        - Vendor Count: ${data.vendorCount}
        - Missing PANs: ${data.missingPANCount}
        - Approaching Aggregate Limits (194C): ${JSON.stringify(data.approachingThresholds || [])}
        - Unpaid Liability (Not linked to Challan): ₹${(data.unpaidLiability || 0).toLocaleString()}
        - ACCUMULATED INTEREST LIABILITY: ₹${(data.totalEstimatedInterest || 0).toLocaleString()}
        - Overdue Deposits (> 7th of next month): ${JSON.stringify(data.overdueTransactions || [])}

        RESPOND WITH JSON:
        {
          "auditSummary": "1-2 sentence overview of compliance risk",
          "complianceScore": "Score 1-100",
          "totalInterest": "Estimated total interest liability (0 if none)",
          "risks": [
            { "type": "PAN_MISSING|OVERDUE_DEPOSIT|THRESHOLD_WARNING", "severity": "CRITICAL|HIGH|MEDIUM", "message": "..." }
          ],
          "proactiveAdvice": ["Advice 1", "Advice 2"]
        }`;

        const result = await this._getStructuredInsight(prompt, companyId, "You are a Senior Tax Compliance Auditor.", "tds_deep_scan");
        return result ? { aiGenerated: true, ...result } : this.generateTDSDeepScan(data, null); // Forced fallback on failure
    }
}

export const aiInsightsService = new AIInsightsService();
export default aiInsightsService;
