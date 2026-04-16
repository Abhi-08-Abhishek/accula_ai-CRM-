// src/services/reminder/ReminderAIService.js
import { BaseAIService } from "../ai/BaseAIService.js";
import { PromptRegistry } from "../ai/PromptRegistry.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("ReminderAIService");

/**
 * SaaS Multi-Tenant Reminder AI Service
 * Generates hyper-personalized reminder content based on invoice & customer context.
 * Extends BaseAIService for unified API handling and audit logging.
 */
export class ReminderAIService extends BaseAIService {
    constructor() {
        super("ReminderAIService");
        this.enabled = process.env.AI_ENABLED === 'true' && !!this.openRouterApiKey;

        if (this.enabled) {
            logger.info(`🤖 Reminder AI Service initialized (Multi-Tenant Ready)`);
        }
    }

    /**
     * Generate content for a reminder (Email, WhatsApp, or SMS)
     * @param {Object} params Context for generation
     */
    async generateReminderContent({ invoice, customer, company, tone, channel, language = 'en-IN', history = {} }) {
        if (!this.enabled) return null;

        const companyId = company.id || invoice.companyId;
        if (!companyId) {
            logger.error("❌ Missing companyId for reminder generation");
            return null;
        }

        try {
            const overdueDays = invoice.dueDate ? Math.max(0, Math.floor((new Date() - new Date(invoice.dueDate)) / (1000 * 60 * 60 * 24))) : 0;
            const amount = (invoice.totalAmount || invoice.total || 0).toLocaleString('en-IN');
            const currency = invoice.currency || 'INR';
            const currencyLabel = (currency === 'INR' || language === 'en-IN') ? 'Rupees' : currency;

            // Get guidelines from registry
            const toneGuideline = PromptRegistry.GUIDELINES.TONE[tone.toLowerCase()] || PromptRegistry.GUIDELINES.TONE.polite;
            const languageName = PromptRegistry.GUIDELINES.LANGUAGE[language] || 'English';

            let systemPrompt = `You are an expert Accounts Receivable strategist for ${company.name || 'a professional firm'}. 
Your goal is to get invoices paid while maintaining a great relationship with the customer. 
Tone: ${tone.toUpperCase()}. 
Channel: ${channel.toUpperCase()}.
Language: Respond in ${languageName}.`;

            if (channel.toUpperCase() === 'CALL') {
                systemPrompt += " CRITICAL: This is for a VOICE CALL. Write amounts as words (e.g., '5000 Rupees') instead of symbols like ₹ or $. NEVER use '$'.";
            } else if (language === 'en-IN') {
                systemPrompt += " Always use 'Rupees' or '₹' for currency. NEVER use '$'.";
            }

            const userPrompt = PromptRegistry.REPLY.REMINDER_PERSONALIZED({
                customerName: customer.name,
                invoiceNumber: invoice.invoiceNumber,
                amount,
                currency: currencyLabel,
                dueDate: invoice.dueDate ? new Date(invoice.dueDate).toDateString() : 'N/A',
                overdueDays,
                tone,
                guideline: toneGuideline,
                language: languageName,
                history: (history.count > 0 && history.lastSent)
                    ? `This is follow-up #${history.count}. Last reminder was sent on ${new Date(history.lastSent).toDateString()}.`
                    : history.count > 0
                        ? `This is follow-up #${history.count}.`
                        : 'This is the first reminder for this invoice.'
            });

            const result = await this.executeQuery(userPrompt, {
                companyId,
                systemPrompt,
                intent: 'reminder_generation',
                useFastModel: true, // Use cheaper model for reminders
                temperature: 0.7
            });

            if (!result.success || !result.text) return null;

            let content = result.text;

            // Robust JSON extraction
            const startIdx = content.indexOf('{');
            const endIdx = content.lastIndexOf('}');

            if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
                const jsonPart = content.substring(startIdx, endIdx + 1);
                try {
                    const parsed = JSON.parse(jsonPart);

                    // Defensive mapping
                    const subject = (parsed.subject || parsed.Subject || parsed.Title || `Payment Reminder: Invoice ${invoice.invoiceNumber}`).toString().trim();
                    const body = (parsed.body || parsed.Body || parsed.message || parsed.text || "").toString().trim();

                    return {
                        success: body.length > 0,
                        subject,
                        body,
                        aiGenerated: true
                    };
                } catch (parseErr) {
                    logger.error("Failed to parse AI JSON:", parseErr.message);
                    return null;
                }
            }

            return null;

        } catch (err) {
            logger.error(`❌ Reminder AI Generation failed [${companyId}]: ${err.message}`);
            throw err;
        }
    }
}

export const reminderAIService = new ReminderAIService();
export default reminderAIService;
