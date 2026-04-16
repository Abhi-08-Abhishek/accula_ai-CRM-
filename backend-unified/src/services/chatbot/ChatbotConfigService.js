// src/services/chatbot/ChatbotConfigService.js
// Centralized Configuration Service for Multi-Tenant Chatbot
// Database-backed per-tenant settings with caching

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("chatbot-config");
import NodeCache from "node-cache";

/**
 * ChatbotConfigService - Production-Grade Multi-Tenant Configuration
 * 
 * Features:
 * - Database-backed per-tenant configuration (ChatbotConfig model)
 * - Environment variables for global defaults
 * - In-memory caching with configurable TTL
 * - Auto-creation of default config for new companies
 * - Feature flags for advanced capabilities
 */
export class ChatbotConfigService {
    constructor() {
        // Cache with 5-minute TTL
        this.cache = new NodeCache({
            stdTTL: parseInt(process.env.CHATBOT_CONFIG_CACHE_TTL) || 300,
            checkperiod: 60
        });

        // Global defaults from environment (fallback if not in DB)
        this.globalDefaults = {
            // AI Settings
            aiModel: process.env.CHATBOT_AI_MODEL,
            aiTemperature: parseFloat(process.env.CHATBOT_AI_TEMPERATURE) || 0.3,
            aiMaxTokens: parseInt(process.env.CHATBOT_AI_MAX_TOKENS) || 4096,
            confidenceThreshold: 0.7,

            // Localization
            currency: process.env.CHATBOT_DEFAULT_CURRENCY || "INR",
            locale: process.env.CHATBOT_DEFAULT_LOCALE || "en-IN",
            timezone: process.env.CHATBOT_DEFAULT_TIMEZONE || "Asia/Kolkata",

            // Multi-Language
            supportedLanguages: ["en", "hi", "ta", "te", "mr"],
            defaultLanguage: "en",
            autoDetectLanguage: true,

            // Rate Limits
            maxRequestsPerUser: parseInt(process.env.CHATBOT_RATE_LIMIT_PER_USER) || 100,
            maxRequestsPerCompany: parseInt(process.env.CHATBOT_RATE_LIMIT_PER_COMPANY) || 500,
            maxQuestionLength: parseInt(process.env.CHATBOT_MAX_QUESTION_LENGTH) || 1000,

            // Conversation Settings
            contextWindowSize: parseInt(process.env.CHATBOT_CONTEXT_WINDOW_SIZE) || 5,
            maxHistoryLength: parseInt(process.env.CHATBOT_MAX_HISTORY_LENGTH) || 10,
            sessionTimeout: 30,

            // Cache Settings
            cacheTTL: parseInt(process.env.CHATBOT_CACHE_TTL_DEFAULT) || 300,

            // Feature Flags
            enableStreaming: true,
            enableFunctionCalling: true,
            enableMultiModal: false,
            enableScheduledQueries: false,
            enableAuditLogging: true,
            enableSmartSuggestions: true,
            enableWhatsAppAutoReply: true,

            // Branding
            chatbotName: "Accula AI",
            chatbotAvatar: null,

            // Custom Prompts
            systemPrompt: null,
            welcomeMessage: null,
            fallbackMessage: null
        };
    }

    /**
     * Get configuration for a specific company (database-backed)
     * Creates default config if not exists
     */
    async getConfig(companyId) {
        if (!companyId) {
            return { ...this.globalDefaults };
        }

        // Check cache first
        const cacheKey = `config:${companyId}`;
        const cached = this.cache.get(cacheKey);
        if (cached) {
            return cached;
        }

        // Load from database or create default
        let dbConfig = await this._loadFromDatabase(companyId);

        if (!dbConfig) {
            // Auto-create default config for new company
            dbConfig = await this._createDefaultConfig(companyId);
        }

        // Merge with global defaults (DB overrides defaults)
        const mergedConfig = {
            ...this.globalDefaults,
            ...this._transformDbConfig(dbConfig),
            companyId
        };

        // Cache the result
        this.cache.set(cacheKey, mergedConfig);

        return mergedConfig;
    }

    /**
     * Load configuration from database
     */
    async _loadFromDatabase(companyId) {
        try {
            const config = await prisma.chatbotConfig.findUnique({
                where: { companyId },
                include: {
                    company: {
                        select: {
                            baseCurrency: true,
                            subscription: {
                                select: {
                                    plan: { select: { planType: true, features: true } },
                                    status: true
                                }
                            }
                        }
                    }
                }
            });
            return config;
        } catch (error) {
            console.error(`Error loading chatbot config for ${companyId}:`, error);
            return null;
        }
    }

    /**
     * Create default configuration for a company
     */
    async _createDefaultConfig(companyId) {
        try {
            const config = await prisma.chatbotConfig.create({
                data: {
                    companyId,
                    aiModel: this.globalDefaults.aiModel,
                    aiTemperature: this.globalDefaults.aiTemperature,
                    aiMaxTokens: this.globalDefaults.aiMaxTokens,
                    currency: this.globalDefaults.currency,
                    locale: this.globalDefaults.locale,
                    timezone: this.globalDefaults.timezone,
                    supportedLanguages: this.globalDefaults.supportedLanguages,
                    defaultLanguage: this.globalDefaults.defaultLanguage,
                    maxRequestsPerUser: this.globalDefaults.maxRequestsPerUser,
                    maxRequestsPerCompany: this.globalDefaults.maxRequestsPerCompany,
                    contextWindowSize: this.globalDefaults.contextWindowSize,
                    maxHistoryLength: this.globalDefaults.maxHistoryLength,
                    cacheTTL: this.globalDefaults.cacheTTL,
                    enableStreaming: this.globalDefaults.enableStreaming,
                    enableFunctionCalling: this.globalDefaults.enableFunctionCalling,
                    enableAuditLogging: this.globalDefaults.enableAuditLogging,
                    enableSmartSuggestions: this.globalDefaults.enableSmartSuggestions,
                    enableWhatsAppAutoReply: this.globalDefaults.enableWhatsAppAutoReply,
                    chatbotName: this.globalDefaults.chatbotName
                }
            });
            logger.info(`Created default chatbot config for company ${companyId}`);
            return config;
        } catch (error) {
            console.error(`Error creating default config for ${companyId}:`, error);
            return null;
        }
    }

    /**
     * Transform database config to service format
     */
    _transformDbConfig(dbConfig) {
        if (!dbConfig) return {};

        return {
            aiModel: dbConfig.aiModel,
            aiTemperature: dbConfig.aiTemperature,
            aiMaxTokens: dbConfig.aiMaxTokens,
            confidenceThreshold: dbConfig.confidenceThreshold,
            currency: dbConfig.company?.baseCurrency || dbConfig.currency,
            locale: dbConfig.locale,
            timezone: dbConfig.timezone,
            supportedLanguages: dbConfig.supportedLanguages,
            defaultLanguage: dbConfig.defaultLanguage,
            autoDetectLanguage: dbConfig.autoDetectLanguage,
            maxRequestsPerUser: dbConfig.maxRequestsPerUser,
            maxRequestsPerCompany: dbConfig.maxRequestsPerCompany,
            maxQuestionLength: dbConfig.maxQuestionLength,
            contextWindowSize: dbConfig.contextWindowSize,
            maxHistoryLength: dbConfig.maxHistoryLength,
            sessionTimeout: dbConfig.sessionTimeout,
            cacheTTL: dbConfig.cacheTTL,
            enableStreaming: dbConfig.enableStreaming,
            enableFunctionCalling: dbConfig.enableFunctionCalling,
            enableMultiModal: dbConfig.enableMultiModal,
            enableScheduledQueries: dbConfig.enableScheduledQueries,
            enableAuditLogging: dbConfig.enableAuditLogging,
            enableSmartSuggestions: dbConfig.enableSmartSuggestions,
            enableWhatsAppAutoReply: dbConfig.enableWhatsAppAutoReply,
            chatbotName: dbConfig.chatbotName,
            chatbotAvatar: dbConfig.chatbotAvatar,
            systemPrompt: dbConfig.systemPrompt,
            welcomeMessage: dbConfig.welcomeMessage,
            fallbackMessage: dbConfig.fallbackMessage,
            customIntents: dbConfig.customIntents,
            customFunctions: dbConfig.customFunctions,
            planType: dbConfig.company?.subscription?.plan?.planType
        };
    }

    /**
     * Update configuration for a company
     */
    async updateConfig(companyId, updates) {
        try {
            const updated = await prisma.chatbotConfig.upsert({
                where: { companyId },
                update: updates,
                create: { companyId, ...updates }
            });

            // Invalidate cache
            this.invalidateCache(companyId);

            return this.getConfig(companyId);
        } catch (error) {
            console.error(`Error updating config for ${companyId}:`, error);
            throw error;
        }
    }

    /**
     * Invalidate cached config for a company
     */
    invalidateCache(companyId) {
        if (companyId) {
            this.cache.del(`config:${companyId}`);
        }
    }

    /**
     * Clear all cached configs
     */
    clearAllCache() {
        this.cache.flushAll();
    }

    /**
     * Get global defaults (for admin dashboards)
     */
    getGlobalDefaults() {
        return { ...this.globalDefaults };
    }

    /**
     * Get currency formatter for a company
     */
    getCurrencyFormatter(config) {
        return new Intl.NumberFormat(config.locale || 'en-IN', {
            style: 'currency',
            currency: config.currency || 'INR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        });
    }

    /**
     * Get date formatter for a company
     */
    getDateFormatter(config, options = {}) {
        return new Intl.DateTimeFormat(config.locale || 'en-IN', {
            dateStyle: 'medium',
            timeZone: config.timezone || 'Asia/Kolkata',
            ...options
        });
    }

    /**
     * Check if a feature is enabled for a company
     */
    isFeatureEnabled(config, featureName) {
        const featureFlags = {
            streaming: config.enableStreaming,
            functionCalling: config.enableFunctionCalling,
            multiModal: config.enableMultiModal,
            scheduledQueries: config.enableScheduledQueries,
            auditLogging: config.enableAuditLogging,
            smartSuggestions: config.enableSmartSuggestions
        };

        return featureFlags[featureName] ?? false;
    }
}

// Export singleton instance
let instance = null;
export const getChatbotConfigService = () => {
    if (!instance) {
        instance = new ChatbotConfigService();
    }
    return instance;
};

export default ChatbotConfigService;
