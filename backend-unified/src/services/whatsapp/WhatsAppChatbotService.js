import { whatsAppMemoryService } from "./WhatsAppMemoryService.js";
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { aiInsightsService } from "../gst-ai/aiInsightsService.js";

const logger = createLogger("whatsapp-chatbot-service");

export class WhatsAppChatbotService {
    constructor() {
    }

    /**
     * Process an incoming WhatsApp message with role-based context
     */
    async processMessage(userMessage, identity, phone) {
        const { entityType, entityId, companyId, name, role, whatsappEnabled } = identity;
        const configService = (await import("../chatbot/ChatbotConfigService.js")).getChatbotConfigService();
        const companyConfig = await configService.getConfig(companyId);

        // 1. Stakeholder-level Communication Toggle
        // If the specific Customer/Vendor/Employee has WhatsApp disabled, stop here.
        if (whatsappEnabled === false) {
            logger.info(`[WhatsApp] 🔇 WhatsApp communication is disabled for ${entityType} ${name} (ID: ${entityId}). Skipping auto-reply.`);
            return null;
        }

        // If AI Auto-Reply is disabled for this company, silent drop or simple acknowledgment
        if (companyConfig.enableWhatsAppAutoReply === false) {
            logger.info(`[WhatsApp] 🔕 Auto-Reply is disabled for company ${companyId}. Skipping.`);
            return null;
        }

        const { getUnifiedLLMService } = (await import("../chatbot/UnifiedLLMService.js"));
        const llmService = getUnifiedLLMService(companyConfig);

        logger.info(`🤖 WhatsApp AI processing for ${name} (${entityType}) in company ${companyId}`);

        // 2. Dynamic Persona Resolution (Harmonized with UnifiedChatbotController)
        let personaHint = companyConfig.systemPrompt || "You are Accula AI, a professional business assistant.";

        if (entityType === 'customer') {
            personaHint = "You are a Customer Assistant. Your goal is to help the customer understand their invoices, payments, and account status professionally and clearly.";
        } else if (entityType === 'vendor') {
            personaHint = "You are a Vendor Assistant. Your goal is to help the vendor track their purchase orders, bills, and payments efficiently.";
        } else if (role === 'admin' || role === 'owner') {
            personaHint = `You are the Executive Business Assistant for the owner, ${name}. Your goal is to provide deep insights, financial summaries, and proactive alerts to help them manage their business efficiently.`;
        } else {
            personaHint = `You are a professional business assistant for ${name} (Employee). Help them with their daily tasks, approvals, and company data queries.`;
        }

        try {
            // 1. Fetch Conversation History
            const history = await whatsAppMemoryService.getHistory(phone, companyId, 10, identity);

            // 2. Process query with context and history
            const result = await llmService.processQuery(userMessage, {
                companyId,
                userId: entityType === 'employee' || role === 'admin' ? entityId : null,
                employeeId: entityType === 'employee' ? entityId : null,
                customerId: entityType === 'customer' ? entityId : null,
                vendorId: entityType === 'vendor' ? entityId : null,
                entityType,
                userRole: role,
                personaHint,
                conversationHistory: history,
                origin: 'whatsapp',
                whatsappEnabled,
                from: phone
            });

            let finalResponse = result.response.text;

            // 3. Context Ambiguity/Switch Notice (Phase 6)
            // Show tip if multiple identities exist, but only if the user isn't just saying a simple greeting
            if (identity.allIdentities?.length > 1 && !result.analysis?.isGreeting) {
                const others = identity.allIdentities
                    .filter(i => i.companyId !== identity.companyId)
                    .map(i => i.companyName);

                if (others.length > 0) {
                    finalResponse += `\n\n💡 *Tip:* You are also linked to *${others.join(', ')}*. Say "switch to [name]" to change businesses.`;
                }
            }

            // 4. Proactive AI Contextual Insights (Phase 5)
            // If the user is an admin/employee, append a smart suggestion or insight
            if ((entityType === 'employee' || role === 'admin') && !result.analysis.isGreeting) {
                const proactiveTip = await aiInsightsService.generateProactiveTip(companyId, entityType, name, role);
                if (proactiveTip) {
                    finalResponse += `\n\n💡 *Tip:* ${proactiveTip}`;
                }
            }

            // 4. Save interaction to memory
            await whatsAppMemoryService.saveInteraction(phone, 'user', userMessage, identity);
            await whatsAppMemoryService.saveInteraction(phone, 'assistant', finalResponse, identity);

            return {
                text: finalResponse,
                image: result.response.image,
                actions: result.response.actions,
                suggestions: result.response.suggestions
            };
        } catch (error) {
            logger.error(`[WhatsApp] ❌ Chatbot Processing Error: ${error.message}`);
            return "I'm sorry, I encountered an error while processing your request. Please try again later.";
        }
    }

    /**
     * Process an incoming image (Multimodal Vision)
     */
    async processImage(msg, identity, phone) {
        const { companyId, entityId, entityType, role, name } = identity;
        const caption = msg.message.imageMessage?.caption || "";

        // Standard dynamic prompt
        const systemPrompt = `You are the ${entityType} assistant for ${name}.\n` +
            `You have VISION capabilities. Analyze the attached image (possibly an invoice, receipt, or document) ` +
            `and respond based on the user's transaction history and company data.`;

        try {
            // 1. Download Image via Multi-Device Service
            const { whatsAppMultiDeviceService } = await import("./WhatsAppMultiDeviceService.js");
            const buffer = await whatsAppMultiDeviceService.downloadMedia(msg);

            // 2. Convert to Base64
            const base64Image = buffer.toString('base64');

            // 3. AIService Processing (Vision)
            const { getUnifiedLLMService } = await import("../chatbot/UnifiedLLMService.js");
            const configService = (await import("../chatbot/ChatbotConfigService.js")).getChatbotConfigService();
            const companyConfig = await configService.getConfig(companyId);
            const llmService = getUnifiedLLMService(companyConfig);

            const result = await llmService.processQuery(caption || "Analyze this image", {
                companyId,
                userId: entityType === 'employee' || role === 'admin' ? entityId : null,
                customerId: entityType === 'customer' ? entityId : null,
                vendorId: entityType === 'vendor' ? entityId : null,
                userRole: role,
                personaHint: systemPrompt,
                origin: 'whatsapp',
                from: phone,
                imageData: base64Image // Multimodal input
            });

            // 5. Save interaction to memory
            await whatsAppMemoryService.saveInteraction(phone, 'user', `[Sent Image: ${caption}]`, identity);
            await whatsAppMemoryService.saveInteraction(phone, 'assistant', result.response.text, identity);

            return result.response.text;
        } catch (error) {
            logger.error(`[WhatsApp] ❌ Image Processing Error: ${error.message}`);
            return "I received your image but had trouble analyzing it. Please make sure the photo is clear and try again.";
        }
    }

    /**
     * Process an incoming audio message (Voice Note)
     */
    async processAudio(msg, identity, phone) {
        const { companyId, entityId, entityType, role, name } = identity;

        try {
            // 1. Download Audio via Multi-Device Service
            const { whatsAppMultiDeviceService } = await import("./WhatsAppMultiDeviceService.js");
            const buffer = await whatsAppMultiDeviceService.downloadMedia(msg);
            const mimeType = msg.message.audioMessage?.mimetype || 'audio/ogg';

            // 2. Transcribe via VoiceToTextService
            const { voiceToTextService } = await import("./VoiceToTextService.js");
            const transcription = await voiceToTextService.transcribeAudio(buffer, mimeType, companyId);

            logger.info(`🎙️ WhatsApp Transcription for ${name}: "${transcription}"`);

            if (!transcription || transcription === "Transcription failed.") {
                return "I heard your voice note but couldn't quite catch that. Could you try speaking a bit clearer or typing it out?";
            }

            // 3. Process as a normal message
            const response = await this.processMessage(transcription, identity, phone);

            return `_(In response to your voice note)_: ${response?.text || response}`;
        } catch (error) {
            logger.error(`[WhatsApp] ❌ Audio Processing Error: ${error.message}`);
            return "I received your voice note but had trouble transcribing it. Please try again or type your message.";
        }
    }

}

export const whatsAppChatbotService = new WhatsAppChatbotService();
export default whatsAppChatbotService;
