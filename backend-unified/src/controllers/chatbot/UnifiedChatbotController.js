// src/controllers/chatbot/UnifiedChatbotController.js
// Production-Grade Single-LLM Chatbot Controller
// Uses UnifiedLLMService for all NLP operations - NO fallbacks

import { UnifiedLLMService, getUnifiedLLMService } from "../../services/chatbot/UnifiedLLMService.js";
import { getChatbotConfigService } from "../../services/chatbot/ChatbotConfigService.js";
import { ConversationManager } from "../../services/chatbot/ConversationManager.js";
import { AnalyticsService } from "../../services/chatbot/AnalyticsService.js";
import { SecurityService } from "../../services/chatbot/SecurityService.js";
import cacheService from '../../services/chatbot/CacheService.js';
import { getKnowledgeService } from "../../services/chatbot/KnowledgeService.js";

// Initialize services
const conversationManager = new ConversationManager();
const analyticsService = new AnalyticsService();
const securityService = new SecurityService();
const configService = getChatbotConfigService();

/**
 * Unified Smart Chatbot - Single LLM Architecture
 * 
 * Features:
 * - Single Gemini model for all NLP (no rule-based fallbacks)
 * - Per-tenant configuration support
 * - Conversation context preservation
 * - Response caching with smart invalidation
 * - Comprehensive error handling (no silent failures)
 */
export const unifiedSmartChatbot = async (req, res) => {
    const startTime = Date.now();

    try {
        const { question, pageContext } = req.body;

        // 1. Unified Context Resolution (Support for Admin, Vendor, and Customer Portals)
        const auth = req.auth || {};
        const portalAuth = req.portalAuth || {};
        const vendorAuth = req.vendorPortalAuth || {};

        const companyId = auth.companyId || portalAuth.companyId || vendorAuth.companyId;
        const userId = auth.userId || auth.employeeId || null;
        const customerId = portalAuth.customerId || null;
        const vendorId = vendorAuth.vendorId || null;

        // Validation
        if (!question) {
            return res.status(400).json({
                success: false,
                error: "Missing question",
                code: "VALIDATION_ERROR"
            });
        }

        if (!companyId) {
            return res.status(401).json({
                success: false,
                error: "Unauthorized: Missing company context",
                code: "AUTH_ERROR"
            });
        }

        // 2. Dynamic Persona Resolution
        // Priority: Portal Context > Custom System Prompt > Global Default
        let personaHint = "You are Accula AI, a professional business assistant.";

        if (customerId) {
            personaHint = "You are a Customer Assistant. Your goal is to help the customer understand their invoices, payments, and account status professionally and clearly.";
        } else if (vendorId) {
            personaHint = "You are a Vendor Assistant. Your goal is to help the vendor track their purchase orders, bills, and payments efficiently.";
        }

        // Load tenant-specific configuration
        const config = await configService.getConfig(companyId);

        // Override with custom system prompt if provided by admin
        if (config.systemPrompt && !customerId && !vendorId) {
            personaHint = config.systemPrompt;
        }

        // Security validation
        const sanitizedQuestion = securityService.validateQuestion(question);

        // Check cache first
        const cacheKey = cacheService.generateKey('unified-chatbot', {
            companyId,
            userId,
            customerId,
            vendorId,
            question: sanitizedQuestion
        });
        const cached = cacheService.get(cacheKey);
        if (cached) {
            return res.json({
                ...cached,
                cached: true,
                processingTime: Date.now() - startTime
            });
        }

        // Get conversation history and memory context
        const chatContext = await conversationManager.getConversationContext(
            companyId,
            userId || customerId || vendorId, // Use the relevant ID for history isolation
            config.contextWindowSize || 5,
            { customerId, vendorId }
        );

        // Initialize LLM service with tenant config
        const llmService = getUnifiedLLMService({
            model: config.aiModel,
            currency: config.currency,
            locale: config.locale,
            temperature: config.aiTemperature
        });

        // Process query through single LLM
        const result = await llmService.processQuery(sanitizedQuestion, {
            companyId,
            userId,
            customerId,
            vendorId,
            pageContext,
            personaHint,
            conversationHistory: chatContext.history,
            memory: {
                summary: chatContext.summary,
                preferences: chatContext.preferences
            }
        });

        // Format final response
        if (!result.response?.text) {
            throw new Error("AI service failed to generate a response text.");
        }
        let responseText = result.response.text;
        if (result.response?.businessAdvice && !customerId && !vendorId) {
            // Only provide "Business Advice" to internal users/admins
            responseText += `\n\n💡 **Business Advice:** ${result.response.businessAdvice}`;
        }
        const suggestions = result.response?.suggestions || [];
        const highlights = result.response?.highlights || {};
        const chart = (customerId || vendorId) ? null : result.response?.chart; // Disable charts for portal users for now
        const actions = (customerId || vendorId) ? [] : result.response?.actions; // Disable app-actions for portal users

        // Save conversation
        await conversationManager.saveConversation(
            companyId,
            userId || customerId || vendorId,
            sanitizedQuestion,
            responseText,
            {
                intent: result.analysis?.intent,
                entities: result.analysis?.entities,
                processingTime: Date.now() - startTime,
                success: true,
                model: result.metadata?.model,
                stakeholder: customerId ? 'CUSTOMER' : (vendorId ? 'VENDOR' : 'USER')
            }
        );

        // Track analytics
        await analyticsService.trackQuestion(
            companyId,
            userId || customerId || vendorId,
            sanitizedQuestion,
            [result.analysis?.intent],
            { text: responseText, data: result.data },
            true
        );

        const finalResponse = {
            success: true,
            answer: responseText,
            data: result.data,
            highlights,
            suggestions,
            chart,
            actions,
            analysis: {
                intent: result.analysis?.intent,
                confidence: result.analysis?.confidence
            },
            processingTime: Date.now() - startTime,
            model: result.metadata?.model
        };

        // Cache successful responses
        cacheService.set(cacheKey, finalResponse, config.cacheTTL || 300);

        return res.json(finalResponse);

    } catch (error) {
        console.error(`❌ Unified Chatbot Error:`, error);

        // Log error for analytics
        const auth = req.auth || req.portalAuth || req.vendorPortalAuth || {};
        if (auth.companyId) {
            await analyticsService.logError(
                auth.companyId,
                auth.userId || auth.customerId || auth.vendorId || "unknown",
                req.body?.question || "Unknown question",
                error
            );
        }

        // Return structured error (NO silent fallbacks)
        const errorResponse = {
            success: false,
            error: error.message || "An error occurred processing your request",
            code: error.code || "CHATBOT_ERROR",
            suggestion: "Please try rephrasing your question or try again later.",
            processingTime: Date.now() - startTime
        };

        const statusCode = error.statusCode || (error.message?.includes("API key") ? 503 : 500);
        return res.status(statusCode).json(errorResponse);
    }
};

/**
 * Streaming Chatbot Endpoint - Server-Sent Events
 * Delivers response token-by-token for real-time UX
 */
export const streamChatbot = async (req, res) => {
    const startTime = Date.now();

    try {
        const { question, pageContext } = req.body;

        // 1. Unified Context Resolution
        const auth = req.auth || {};
        const portalAuth = req.portalAuth || {};
        const vendorAuth = req.vendorPortalAuth || {};

        const companyId = auth.companyId || portalAuth.companyId || vendorAuth.companyId;
        const userId = auth.userId || auth.employeeId || null;
        const customerId = portalAuth.customerId || null;
        const vendorId = vendorAuth.vendorId || null;

        // Validation
        if (!question || !companyId) {
            return res.status(400).json({
                success: false,
                error: "Missing required fields (question or company context)"
            });
        }

        // 2. Load tenant config
        const config = await configService.getConfig(companyId);

        // Check if streaming is enabled for this tenant
        if (!config.enableStreaming) {
            return res.status(400).json({
                success: false,
                error: "Streaming is not enabled for this company"
            });
        }

        // 3. Dynamic Persona Resolution
        let personaHint = "You are Accula AI, a professional business assistant.";
        if (customerId) {
            personaHint = "You are a Customer Assistant. Your goal is to help the customer understand their invoices, payments, and account status professionally and clearly.";
        } else if (vendorId) {
            personaHint = "You are a Vendor Assistant. Your goal is to help the vendor track their purchase orders, bills, and payments efficiently.";
        }

        // Override with custom system prompt if provided by admin (internal users only)
        if (config.systemPrompt && !customerId && !vendorId) {
            personaHint = config.systemPrompt;
        }

        // 4. Set SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

        // Security validation
        const sanitizedQuestion = securityService.validateQuestion(question);

        // Get conversation history and memory
        const chatContext = await conversationManager.getConversationContext(
            companyId,
            userId || customerId || vendorId, // Isolation
            config.contextWindowSize || 5,
            { customerId, vendorId }
        );

        // Initialize LLM service
        const llmService = getUnifiedLLMService({
            model: config.aiModel,
            currency: config.currency,
            locale: config.locale
        });

        // Stream the response
        let fullResponse = '';
        for await (const event of llmService.streamQuery(sanitizedQuestion, {
            companyId,
            userId,
            customerId,
            vendorId,
            pageContext,
            personaHint,
            conversationHistory: chatContext.history,
            memory: {
                summary: chatContext.summary,
                preferences: chatContext.preferences
            }
        })) {
            // Send each event
            res.write(`event: ${event.type}\n`);
            res.write(`data: ${JSON.stringify(event)}\n\n`);

            if (event.type === 'chunk') {
                fullResponse += event.text;
            }

            if (event.type === 'complete' || event.type === 'error') {
                break;
            }
        }

        // Save conversation
        await conversationManager.saveConversation(
            companyId,
            userId || customerId || vendorId,
            sanitizedQuestion,
            fullResponse,
            {
                success: true,
                streaming: true,
                processingTime: Date.now() - startTime,
                stakeholder: customerId ? 'CUSTOMER' : (vendorId ? 'VENDOR' : 'USER')
            }
        );

        // Send done event
        res.write(`event: done\n`);
        res.write(`data: ${JSON.stringify({ processingTime: Date.now() - startTime })}\n\n`);
        res.end();

    } catch (error) {
        console.error(`❌ Streaming Chatbot Error:`, error);

        // Log error for analytics
        const auth = req.auth || req.portalAuth || req.vendorPortalAuth || {};
        if (auth.companyId) {
            await analyticsService.logError(
                auth.companyId,
                auth.userId || auth.customerId || auth.vendorId || "unknown",
                req.body?.question || "Unknown question",
                error
            );
        }

        // Send error via SSE if headers already sent
        if (res.headersSent) {
            res.write(`event: error\n`);
            res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
            res.end();
        } else {
            res.status(500).json({ success: false, error: error.message });
        }
    }
};

/**
 * Execute a function call (with user confirmation)
 */
export const executeFunction = async (req, res) => {
    try {
        const { functionName, args, confirmed = false } = req.body;
        const { userId, companyId } = req.auth;

        if (!functionName || !userId || !companyId) {
            return res.status(400).json({
                success: false,
                error: "Missing required fields"
            });
        }

        const { getChatbotFunctions } = await import('../../services/chatbot/ChatbotFunctions.js');
        const functions = getChatbotFunctions();

        const result = await functions.executeFunction(
            functionName,
            args || {},
            { companyId, userId, confirmed }
        );

        return res.json({
            success: true,
            ...result
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Get available functions for the company
 */
export const getAvailableFunctions = async (req, res) => {
    try {
        const { companyId } = req.auth;

        if (!companyId) {
            return res.status(401).json({ success: false, error: "Unauthorized" });
        }

        const { getChatbotFunctions } = await import('../../services/chatbot/ChatbotFunctions.js');
        const functions = getChatbotFunctions();

        const available = await functions.getFunctionDefinitions(companyId);

        return res.json({
            success: true,
            functions: available,
            total: available.length
        });

    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Get AI-powered suggestions based on company data
 */
export const getSmartSuggestions = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;

        if (!userId || !companyId) {
            return res.status(401).json({
                success: false,
                error: "Unauthorized"
            });
        }

        // Return context-aware suggestions (can be enhanced with AI)
        const suggestions = [
            { category: "Invoices", question: "Show my unpaid invoices" },
            { category: "Invoices", question: "Total revenue this month" },
            { category: "Expenses", question: "Pending expense approvals" },
            { category: "Vendors", question: "List pending vendor payments" },
            { category: "Inventory", question: "Low stock items" },
            { category: "Shipments", question: "Shipments in transit" },
            { category: "Finance", question: "Compare income vs expenses" },
            { category: "Forecast", question: "Forecast my cash flow for the next 3 months" },
            { category: "Simulation", question: "What if my rental expenses increase by 20%?" },
            { category: "Team", question: "Today's pending work" }
        ];

        return res.json({
            success: true,
            suggestions,
            questions: suggestions,
            total: suggestions.length
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Get conversation history with pagination
 */
export const getConversationHistory = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const { limit = 10, offset = 0 } = req.query;

        if (!userId || !companyId) {
            return res.status(401).json({
                success: false,
                error: "Unauthorized"
            });
        }

        const history = await conversationManager.getConversationHistory(
            companyId,
            userId,
            parseInt(limit),
            req.query // Pass all query params as filters (customerId, vendorId)
        );

        return res.json({
            success: true,
            history: history, // Standardized format
            total: history.length
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Clear conversation history
 */
export const clearConversationHistory = async (req, res) => {
    try {
        const auth = req.auth || {};
        const portalAuth = req.portalAuth || {};
        const vendorAuth = req.vendorPortalAuth || {};

        const companyId = auth.companyId || portalAuth.companyId || vendorAuth.companyId;
        const userId = auth.userId || auth.employeeId || portalAuth.customerId || vendorAuth.vendorId;

        if (!userId || !companyId) {
            return res.status(401).json({
                success: false,
                error: "Unauthorized"
            });
        }

        await conversationManager.clearConversationHistory(companyId, userId);

        // Also clear cache for this user
        cacheService.invalidateUser(userId);

        return res.json({
            success: true,
            message: "Conversation history cleared"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Get chatbot analytics and insights
 */
export const getChatbotAnalytics = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const { days = 30 } = req.query;

        if (!userId || !companyId) {
            return res.status(401).json({
                success: false,
                error: "Unauthorized"
            });
        }

        const stats = await analyticsService.getUsageStats(
            companyId,
            userId,
            parseInt(days)
        );

        // Get cache stats
        const cacheStats = cacheService.getStats();

        return res.json({
            success: true,
            stats,
            cache: cacheStats,
            config: {
                model: process.env.OPENROUTER_FAST_MODEL,
                architecture: "single-llm"
            }
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Health check endpoint for the chatbot service
 */
export const getChatbotHealth = async (req, res) => {
    try {
        const hasApiKey = !!process.env.GEMINI_API_KEY;

        return res.json({
            success: true,
            status: hasApiKey ? "healthy" : "degraded",
            checks: {
                geminiApiKey: hasApiKey,
                cacheService: true,
                architecture: "single-llm"
            },
            version: "2.0.0",
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            status: "unhealthy",
            error: error.message
        });
    }
};

/**
 * Add a document to the Knowledge Base (RAG)
 */
export const addKnowledge = async (req, res) => {
    try {
        const { title, content, tags = [] } = req.body;
        const { companyId } = req.auth;

        if (!title || !content) {
            return res.status(400).json({
                success: false,
                error: "Title and content are required"
            });
        }

        const knowledgeService = getKnowledgeService();
        const kb = await knowledgeService.addDocument(companyId, title, content, tags);

        return res.json({
            success: true,
            message: "Knowledge document indexed successfully",
            document: { id: kb.id, title: kb.title }
        });

    } catch (error) {
        console.error("Failed to add knowledge:", error);
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * List knowledge documents for the company
 */
export const getKnowledgeList = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const documents = await prisma.knowledgeBase.findMany({
            where: { companyId },
            select: { id: true, title: true, tags: true, createdAt: true },
            orderBy: { createdAt: 'desc' }
        });

        return res.json({
            success: true,
            documents
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Delete a knowledge document
 */
export const deleteKnowledge = async (req, res) => {
    try {
        const { id } = req.params;
        const { companyId } = req.auth;

        await prisma.knowledgeBase.delete({
            where: { id, companyId }
        });

        return res.json({
            success: true,
            message: "Knowledge document deleted"
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};
