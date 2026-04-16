
import axios from "axios";
import dotenv from "dotenv";
import { createLogger } from "../../common/middleware/logger.js";
import prisma from "../../utils/prisma.js";
import pLimit from 'p-limit';

const logger = createLogger('BaseAIService');

// Permanent SaaS Throttling: Protects the API Key globally
const globalLimit = pLimit(parseInt(process.env.AI_GLOBAL_CONCURRENCY_LIMIT) || 5);

// Tenant Isolation: Ensures one company doesn't block another
const tenantLimiters = new Map();
const getTenantLimit = (companyId) => {
    if (!tenantLimiters.has(companyId)) {
        const tenantLimit = parseInt(process.env.AI_TENANT_CONCURRENCY_LIMIT) || 2;
        tenantLimiters.set(companyId, pLimit(tenantLimit)); // Max concurrent AI requests per tenant
    }
    return tenantLimiters.get(companyId);
};

const circuitBreaker = {
    until: 0,
    trippedBy: null,
    check: () => Date.now() < circuitBreaker.until,
    trip: (ms, model = null) => {
        circuitBreaker.until = Date.now() + ms;
        circuitBreaker.trippedBy = model;
    }
};

/**
 * BaseAIService - The core foundation for all AI-powered services in Accula.
 * This class handles:
 * - Direct OpenRouter API communication
 * - Exponential backoff and retries
 * - Multi-tenant aware audit logging
 * - Usage tracking and quota management (SaaS ready)
 */
export class BaseAIService {
    constructor(serviceName = 'AI-Service') {
        this.serviceName = serviceName;
        this.logger = createLogger(serviceName);
        this.openRouterApiKey = process.env.OPENROUTER_API_KEY;
        this.openRouterBaseUrl = "https://openrouter.ai/api/v1";

        // Models prioritized for reliability and speed
        this.primaryModel = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct";
        // Permanent SaaS Fix: Avoid shared :free tier for production stability
        this.fastModel = process.env.OPENROUTER_FAST_MODEL || "meta-llama/llama-3.2-3b-instruct";

        if (!this.openRouterApiKey) {
            this.logger.error("❌ OPENROUTER_API_KEY is not defined in environment variables.");
        }
    }

    /**
     * Check if the AI service is configured and enabled
     * @returns {boolean}
     */
    isAvailable() {
        // Use child's enabled property if it exists, otherwise check key and env
        if (this.enabled !== undefined) return this.enabled;
        return !!this.openRouterApiKey && process.env.AI_ENABLED === 'true';
    }

    /**
     * Main execution method for AI queries
     * @param {string} prompt - The final compiled prompt
     * @param {Object} options - Configuration and context
     * @returns {Promise<Object>} The AI response text and metadata
     */
    async executeQuery(prompt, options = {}) {
        const {
            companyId,
            userId = null,
            useFastModel = false,
            imageData = null,
            systemPrompt = null,
            intent = 'general',
            temperature = 0.3,
            maxTokens = 4096,
            json = false
        } = options;

        if (!companyId) {
            throw new Error(`[${this.serviceName}] companyId is required for multi-tenant AI operations.`);
        }

        // Circuit breaker: fail fast if we know we are being rate-limited (SaaS Production Standard)
        if (circuitBreaker.check()) {
            throw new Error(`AI Provider is temporarily unavailable (Circuit Breaker active until ${new Date(circuitBreaker.until).toLocaleTimeString()})`);
        }

        const startTime = Date.now();
        let model = useFastModel ? this.fastModel : this.primaryModel;

        try {
            this.logger.info(`🌐 [${companyId}] Calling OpenRouter (${model})`);

            const makeRequest = async (currentModel) => {
                const tenantLimit = getTenantLimit(companyId);

                // Nested limiting: Global Protection -> Tenant Isolation -> Provider Call
                return await globalLimit(() => tenantLimit(async () => {
                    return await this._callWithRetry(async () => {
                        return await axios.post(
                            `${this.openRouterBaseUrl}/chat/completions`,
                            {
                                model: currentModel,
                                messages: [
                                    { role: "system", content: systemPrompt || "You are a professional business assistant." },
                                    ...(imageData ? [
                                        {
                                            role: "user",
                                            content: [
                                                { type: "text", text: prompt },
                                                { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageData}` } }
                                            ]
                                        }
                                    ] : [{ role: "user", content: prompt }])
                                ],
                                temperature,
                                max_tokens: maxTokens,
                                response_format: json ? { type: "json_object" } : undefined
                            },
                            {
                                headers: {
                                    'Content-Type': 'application/json',
                                    'Authorization': `Bearer ${this.openRouterApiKey}`,
                                    'HTTP-Referer': process.env.FRONTEND_URL,
                                    'X-Title': `Accula AI - ${this.serviceName}`
                                },
                                timeout: options.timeout || 45000
                            }
                        );
                    });
                }));
            };

            let result = await makeRequest(model);

            const latency = Date.now() - startTime;
            const responseText = result?.data?.choices?.[0]?.message?.content || "";

            if (!responseText) {
                this.logger.warn(`⚠️ [${companyId}] AI returned an empty response.`);
            }

            this.logger.info(`✅ [${companyId}] AI Response in ${latency}ms`);
            await this._logInteraction(companyId, userId, intent, prompt, responseText, latency);

            return {
                text: responseText,
                model: model,
                latency: latency,
                success: true
            };

        } catch (error) {
            const latency = Date.now() - startTime;
            const isRateLimit = error.message.includes('429') || error.message.includes('Circuit Breaker');
            const statusCode = error.response?.status;
            const errorData = error.response?.data;

            // PERMANENT SOLUTION: Automatic fallback to fastModel on critical errors
            const isFallbackEligible = (statusCode === 404 || statusCode === 502 || statusCode === 503 || statusCode === 504) && model !== this.fastModel;

            if (isFallbackEligible) {
                this.logger.warn(`⚠️ [${companyId}] Primary model (${model}) failed with ${statusCode}. Falling back to fastModel (${this.fastModel})...`);
                try {
                    const fallbackResult = await makeRequest(this.fastModel);
                    const fallbackLatency = Date.now() - startTime;
                    const fallbackText = fallbackResult?.data?.choices?.[0]?.message?.content || "";

                    this.logger.info(`✅ [${companyId}] Fallback AI Response in ${fallbackLatency}ms using ${this.fastModel}`);
                    await this._logInteraction(companyId, userId, intent, prompt, fallbackText, fallbackLatency);

                    return {
                        text: fallbackText,
                        model: this.fastModel,
                        latency: fallbackLatency,
                        success: true,
                        fallback: true
                    };
                } catch (fallbackError) {
                    this.logger.error(`❌ [${companyId}] Fallback model also failed: ${fallbackError.message}`);
                    // Continue to throw original error below
                }
            }

            if (isRateLimit) {
                this.logger.warn(`⚠️ [${companyId}] AI Rate Limited: ${error.message}`);
            } else {
                this.logger.error(`❌ [${companyId}] AI execution failed: ${error.message} | URL: ${error.config?.url} | Status: ${statusCode} | Data: ${JSON.stringify(errorData)}`);
            }

            await this._logInteraction(companyId, userId, intent, prompt, null, latency, error.message);
            throw error;
        }
    }

    /**
     * Enhanced stream execution with multi-tenant auditing and automatic fallback
     */
    async * executeStream(prompt, options = {}) {
        const {
            companyId,
            userId = null,
            useFastModel = false,
            imageData = null,
            systemPrompt = null,
            intent = 'general',
            temperature = 0.3,
            maxTokens = 4096
        } = options;

        if (!companyId) throw new Error("[SaaS] companyId is required for multi-tenant AI streaming.");

        // Circuit breaker: fail fast if we know we are being rate-limited (SaaS Production Standard)
        if (circuitBreaker.check()) {
            throw new Error(`AI Provider is temporarily unavailable (Circuit Breaker active until ${new Date(circuitBreaker.until).toLocaleTimeString()})`);
        }

        const startTime = Date.now();
        let model = useFastModel ? this.fastModel : this.primaryModel;

        // SaaS Multi-Tenant: Apply same rate limiting as executeQuery
        const tenantLimit = getTenantLimit(companyId);

        const makeStreamRequest = async (currentModel) => {
            return await globalLimit(() => tenantLimit(async () => {
                return await axios.post(
                    `${this.openRouterBaseUrl}/chat/completions`,
                    {
                        model: currentModel,
                        messages: [
                            { role: "system", content: systemPrompt || "You are a professional business assistant." },
                            ...(imageData ? [
                                {
                                    role: "user",
                                    content: [
                                        { type: "text", text: prompt },
                                        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageData}` } }
                                    ]
                                }
                            ] : [{ role: "user", content: prompt }])
                        ],
                        temperature,
                        max_tokens: maxTokens,
                        stream: true
                    },
                    {
                        headers: {
                            'Authorization': `Bearer ${this.openRouterApiKey}`,
                            'HTTP-Referer': process.env.FRONTEND_URL,
                            'X-Title': `Accula AI - ${this.serviceName}`
                        },
                        responseType: 'stream',
                        timeout: 60000
                    }
                );
            }));
        };

        try {
            const response = await makeStreamRequest(model);

            let fullText = '';
            for await (const chunk of this._parseStream(response.data)) {
                fullText += chunk;
                yield chunk;
            }

            const latency = Date.now() - startTime;
            await this._logInteraction(companyId, userId, intent, prompt, fullText, latency);
        } catch (error) {
            const latency = Date.now() - startTime;
            const statusCode = error.response?.status;

            // PERMANENT SOLUTION: Automatic fallback to fastModel on critical errors (same as executeQuery)
            const isFallbackEligible = (statusCode === 404 || statusCode === 502 || statusCode === 503 || statusCode === 504) && model !== this.fastModel;

            if (isFallbackEligible) {
                this.logger.warn(`⚠️ [${companyId}] Primary stream model (${model}) failed with ${statusCode}. Falling back to fastModel (${this.fastModel})...`);
                try {
                    const fallbackResponse = await makeStreamRequest(this.fastModel);
                    let fallbackText = '';
                    for await (const chunk of this._parseStream(fallbackResponse.data)) {
                        fallbackText += chunk;
                        yield chunk;
                    }
                    const fallbackLatency = Date.now() - startTime;
                    this.logger.info(`✅ [${companyId}] Fallback stream completed in ${fallbackLatency}ms using ${this.fastModel}`);
                    await this._logInteraction(companyId, userId, intent, prompt, fallbackText, fallbackLatency);
                    return; // Successfully handled via fallback
                } catch (fallbackError) {
                    this.logger.error(`❌ [${companyId}] Fallback stream model also failed: ${fallbackError.message}`);
                    // Continue to throw original error below
                }
            }

            this.logger.error(`❌ [${companyId}] AI stream failed: ${error.message} | Status: ${statusCode}`);
            await this._logInteraction(companyId, userId, intent, prompt, null, latency, error.message);
            throw error;
        }
    }

    async * _parseStream(stream) {
        let buffer = '';
        for await (const chunk of stream) {
            buffer += chunk.toString();
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
                const cleanLine = line.trim();
                if (!cleanLine || cleanLine === 'data: [DONE]') continue;
                if (cleanLine.startsWith('data: ')) {
                    try {
                        const json = JSON.parse(cleanLine.substring(6));
                        const content = json.choices[0]?.delta?.content;
                        if (content) yield content;
                    } catch { }
                }
            }
        }
    }

    /**
     * Resilience: Exponential backoff retry logic
     */
    async _callWithRetry(fn, maxRetries = 4, initialDelay = 2000) {
        let lastError;
        for (let i = 0; i < maxRetries; i++) {
            try {
                return await fn();
            } catch (error) {
                lastError = error;
                const status = error.response?.status;
                const isRetryable = status === 429 || (status >= 500 && status <= 599) || error.code === 'ECONNABORTED' || !status;

                if (!isRetryable || i === maxRetries - 1) {
                    if (status === 429) {
                        // Trip circuit breaker for 30s to allow provider to cool down
                        circuitBreaker.trip(30000);
                    }
                    break;
                }

                // Calculate backoff
                let delay = initialDelay * Math.pow(2.5, i); // More aggressive backoff (2.5x vs 2x)

                // Respect Retry-After header if present
                const retryAfter = error.response?.headers?.['retry-after'];
                if (retryAfter) {
                    const retryMs = isNaN(retryAfter)
                        ? (new Date(retryAfter).getTime() - Date.now())
                        : (parseInt(retryAfter) * 1000);
                    if (retryMs > 0) delay = Math.max(delay, retryMs);
                }

                // For 429s without headers, use a minimum of 5s delay on first retry
                if (status === 429 && !retryAfter && i === 0) {
                    delay = Math.max(delay, 5000);
                }

                const jitter = Math.random() * 2000; // Increased jitter (up to 2s)
                const finalDelay = delay + jitter;

                this.logger.warn(`⚠️ AI Provider error (${status || 'Network'}). Retry ${i + 1}/${maxRetries} in ${Math.round(finalDelay)}ms...`);
                await new Promise(resolve => setTimeout(resolve, finalDelay));
            }
        }
        throw lastError;
    }

    /**
     * SaaS Logging: Auditing every AI interaction per company
     */
    async _logInteraction(companyId, userId, intent, query, response, latency, error = null) {
        try {
            await prisma.aIIntent.create({
                data: {
                    companyId,
                    userId,
                    intent: intent,
                    query: query.substring(0, 500),
                    confidence: error ? 0 : 1.0,
                    responseTime: Math.round(latency),
                    successful: !error,
                    errorMessage: error,
                    entities: { service: this.serviceName }
                }
            });
        } catch (e) {
            this.logger.error(`⚠️ Audit log failed: ${e.message}`);
        }
    }

    /**
     * Embedding helper for RAG operations
     */
    async generateEmbedding(text, companyId, userId = null) {
        if (!this.openRouterApiKey) throw new Error("API Key missing");

        const startTime = Date.now();
        const model = process.env.OPENROUTER_EMBEDDING_MODEL || "openai/text-embedding-3-small";

        try {
            const response = await this._callWithRetry(async () => {
                return await axios.post(
                    `${this.openRouterBaseUrl}/embeddings`,
                    {
                        model: model,
                        input: text.replace(/\n/g, ' ')
                    },
                    {
                        headers: {
                            'Authorization': `Bearer ${this.openRouterApiKey}`,
                            'Content-Type': 'application/json'
                        },
                        timeout: 10000
                    }
                );
            });

            const latency = Date.now() - startTime;
            // Audit embedding call too
            await this._logInteraction(companyId, userId, 'embedding', text.substring(0, 100), 'Vector Generated', latency);

            return response.data.data[0].embedding;
        } catch (error) {
            const latency = Date.now() - startTime;
            await this._logInteraction(companyId, userId, 'embedding', text.substring(0, 100), null, latency, error.message);
            throw error;
        }
    }
}
