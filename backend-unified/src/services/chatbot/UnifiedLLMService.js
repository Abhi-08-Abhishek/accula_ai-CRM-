import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { BaseAIService } from "../ai/BaseAIService.js";
import { PromptRegistry } from "../ai/PromptRegistry.js";
import { getKnowledgeService } from "./KnowledgeService.js";
import { getForecastService } from "./ForecastService.js";
import cacheService from "./CacheService.js";
import { ChatbotFunctions } from "./ChatbotFunctions.js";
import { ReportingEngine } from "../reporting/ReportingEngine.js";


const logger = createLogger('UnifiedLLMService');

/**
 * UnifiedLLMService - Production-Grade LLM Chatbot Engine
 * Extends BaseAIService for unified audit logging, retries, and multi-tenancy.
 */
export class UnifiedLLMService extends BaseAIService {
    constructor(config = {}) {
        super('UnifiedLLMService');

        this.config = {
            currency: config.currency || process.env.CHATBOT_DEFAULT_CURRENCY || "INR",
            locale: config.locale || process.env.CHATBOT_DEFAULT_LOCALE || "en-IN",
            maxTokens: config.maxTokens || 4096,
            temperature: config.temperature || 0.3,
            ...config
        };

        // Hot-fix Override: Allow database-driven model switching without restart
        if (config.model) {
            this.primaryModel = config.model;
        }

        this.schemaContext = this._buildSchemaContext();
        this.knowledgeService = getKnowledgeService();
        this.forecastService = getForecastService(this);

        logger.info(`🤖 UnifiedLLMService initialized as BaseAIService subclass.`);
    }

    /**
     * Resilient database wrapper with retry logic for transient connectivity blips
     */
    async _withRetry(operation, maxRetries = 2, delay = 1000) {
        let lastError;
        for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
            try {
                return await operation();
            } catch (error) {
                lastError = error;
                const isConnectionError = error.message.includes("Can't reach database server") ||
                    error.message.includes("Connection timed out") ||
                    error.message.includes("pool");

                if (isConnectionError && attempt <= maxRetries) {
                    logger.warn(`⚠️ Database connection attempt ${attempt} failed. Retrying in ${delay}ms...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue;
                }
                throw error;
            }
        }
        throw lastError;
    }

    /**
     * Main entry point - Process any user query
     * Returns structured response with intent, entities, and data
     */
    async processQuery(query, context = {}) {
        const startTime = Date.now();
        const decodedQuery = this._decodeEntities(query);
        const {
            companyId, userId, customerId = null, vendorId = null,
            conversationHistory = [], enableFunctionCalling = true,
            pageContext = null, personaHint = null, imageData = null,
            memory = { summary: "", preferences: [] }
        } = context;

        if (!companyId) throw new Error("companyId is required for query processing");

        logger.info(`\n🤖 UnifiedLLMService.processQuery() - Query: "${query}" (Stakeholder: ${customerId ? 'Customer' : (vendorId ? 'Vendor' : 'User')})`);

        // 1. Semantic Cache check
        const cachedResult = cacheService.getSemanticResponse(decodedQuery, companyId);
        if (cachedResult.hit) {
            logger.info(`✨ Semantic Cache HIT for: "${decodedQuery}"`);
            return cachedResult.response;
        }

        // 2. Fetch Stakeholder Summary for Data Grounding (ALWAYS ENABLED)
        // This gives the AI immediate context about the business/user
        let stakeholderSummary = await this._fetchStakeholderSummary(companyId, { customerId, vendorId, userId });
        logger.info(`📝 Injected Stakeholder Summary: ${stakeholderSummary.split('\n')[0]}...`);

        let analysis = null;
        try {
            // 3. Query Analysis Phase
            try {
                const memoryContext = `[MEMORY SUMMARY]: ${memory.summary || "None"}\n[USER PREFERENCES]: ${memory.preferences?.join(', ') || "None"}`;

                const combinedPersona = personaHint
                    ? `${personaHint}\n\n${memoryContext}\n\n[REAL-TIME DATA CONTEXT]:\n${stakeholderSummary}`
                    : `${memoryContext}\n\n${stakeholderSummary}`;

                analysis = await this._analyzeQuery(query, conversationHistory, pageContext, combinedPersona, imageData, companyId);
                logger.info(`🔍 Analysis Result: ${JSON.stringify(analysis, null, 2)}`);
            } catch (err) {
                const isRateLimit = err.message.includes('429') || err.message.includes('Circuit Breaker');
                if (isRateLimit) {
                    logger.warn(`Analysis Rate Limited: ${err.message}`);
                } else {
                    logger.error(`Analysis failed: ${err.message}`);
                }
                throw new Error(`Failed to analyze query: ${err.message}`);
            }

            // 3. Handle Function Calling (If applicable)
            if (enableFunctionCalling && analysis.functionCall) {
                try {
                    const functionResult = await this._handleFunctionCall(analysis.functionCall, context);
                    return {
                        success: true, query, analysis, functionResult,
                        response: { text: functionResult.message, data: functionResult.data },
                        metadata: { timestamp: new Date().toISOString(), functionCalled: analysis.functionCall.name }
                    };
                } catch (err) {
                    const isRateLimit = err.message.includes('429') || err.message.includes('Circuit Breaker');
                    if (isRateLimit) {
                        logger.warn(`Function calling Rate Limited: ${err.message}`);
                    } else {
                        logger.error(`Function calling failed: ${err.message}`);
                    }
                    throw new Error(`Failed to execute action: ${err.message}`);
                }
            }

            // 4. Data Retrieval & RAG Phase
            let data = [];
            let knowledgeContent = '';
            try {
                // If knowledge intent, skip DB query unless explicitly required
                if (analysis.intent === 'query' || analysis.requiresData) {
                    data = await this._executeQuery(analysis, companyId, userId, { customerId, vendorId });
                }

                // Retrieve knowledge for RAG (always useful for context unless greeting)
                if (analysis.intent !== 'greeting') {
                    const knowledgeChunks = await this.knowledgeService.retrieveRelevantKnowledge(companyId, query, {
                        customerId,
                        vendorId,
                        isAdmin: ['admin', 'employee'].includes(context.userRole?.toLowerCase())
                    });

                    if (knowledgeChunks && knowledgeChunks.length > 0) {
                        knowledgeContent = knowledgeChunks.map(c => `[SOURCE: ${c.source}] ${c.text}`).join('\n\n');
                        context.knowledge = knowledgeContent;
                    }
                }
            } catch (err) {
                const isRateLimit = err.message.includes('429') || err.message.includes('Circuit Breaker');
                if (isRateLimit) {
                    logger.warn(`Data retrieval Rate Limited: ${err.message}`);
                } else {
                    logger.error(`Data retrieval failed: ${err.message}`);
                }
                // Don't throw here - allow LLM to respond if possible, or pass empty data
            }

            // 5. Response Generation Phase
            let response = null;
            try {
                const memoryContext = `[MEMORY SUMMARY]: ${memory.summary || "None"}\n[USER PREFERENCES]: ${memory.preferences?.join(', ') || "None"}`;

                const combinedPersona = personaHint
                    ? `${personaHint}\n\n${memoryContext}\n\n[REAL-TIME DATA CONTEXT]:\n${stakeholderSummary}`
                    : `${memoryContext}\n\n${stakeholderSummary}`;

                response = await this._generateResponse(query, analysis, data, { ...context, pageContext, imageData, personaHint: combinedPersona }, companyId);
            } catch (err) {
                const isRateLimit = err.message.includes('429') || err.message.includes('Circuit Breaker');
                if (isRateLimit) {
                    logger.warn(`Response generation Rate Limited: ${err.message}`);
                } else {
                    logger.error(`Response generation failed: ${err.message}`);
                }
                throw new Error(`Failed to generate response: ${err.message}`);
            }

            const result = {
                success: true, query, analysis, data,
                response: {
                    text: response.text,
                    highlights: response.highlights || {},
                    suggestions: response.suggestions || [],
                    businessAdvice: response.businessAdvice || null,
                    chart: response.chart || null,
                    actions: response.actions || []
                },
                metadata: {
                    timestamp: new Date().toISOString(),
                    processingTime: Date.now() - startTime,
                    model: response.model
                },
                model: response.model
            };

            cacheService.setSemanticResponse(decodedQuery, companyId, result);
            return result;

        } catch (error) {
            const isRateLimit = error.message.includes('429') || error.message.includes('Circuit Breaker');
            if (isRateLimit) {
                logger.warn(`⚠️ UnifiedLLMService processQuery Rate Limited: ${error.message}`);
            } else {
                logger.error(`❌ UnifiedLLMService processQuery error: ${error.message}`);
            }
            throw error;
        }
    }

    /**
     * Helper to decode HTML entities in query
     */
    _decodeEntities(encodedString) {
        if (!encodedString || typeof encodedString !== 'string') return "";
        const translate_re = /&(nbsp|amp|quot|lt|gt);/g;
        const translate = {
            "nbsp": " ",
            "amp": "&",
            "quot": "\"",
            "lt": "<",
            "gt": ">"
        };
        return encodedString.replace(translate_re, function (match, entity) {
            return translate[entity];
        }).replace(/&#(\d+);/gi, function (match, numStr) {
            var num = parseInt(numStr, 10);
            return String.fromCharCode(num);
        });
    }

    /**
     * Streaming query processing
     */
    async * streamQuery(query, context = {}) {
        const {
            companyId, userId, customerId = null, vendorId = null,
            conversationHistory = [], pageContext = null, personaHint = null,
            imageData = null, memory = { summary: "", preferences: [] }
        } = context;
        if (!companyId) throw new Error("companyId is required for streaming");

        const decodedQuery = this._decodeEntities(query);

        // 1. Fetch Stakeholder Summary for Data Grounding (ALWAYS ENABLED)
        let stakeholderSummary = await this._fetchStakeholderSummary(companyId, { customerId, vendorId, userId });

        // Yield model info early
        const model = context.model || this.primaryModel;
        yield { type: 'model', data: model };

        try {
            // 2. Query Analysis Phase
            let analysis;
            try {
                const memoryContext = `[MEMORY SUMMARY]: ${memory.summary || "None"}\n[USER PREFERENCES]: ${memory.preferences?.join(', ') || "None"}`;

                const combinedPersona = personaHint || context.personaHint
                    ? `${personaHint || context.personaHint}\n\n${memoryContext}\n\n[REAL-TIME DATA CONTEXT]:\n${stakeholderSummary}`
                    : `${memoryContext}\n\n${stakeholderSummary}`;

                analysis = await this._analyzeQuery(decodedQuery, conversationHistory, pageContext, combinedPersona, imageData, companyId);
                yield { type: 'analysis', data: analysis };
            } catch (err) {
                logger.error(`Stream Analysis failed: ${err.message}`);
                yield { type: 'error', error: `Analysis failed: ${err.message}` };
                return;
            }

            // 2. Data Retrieval Phase
            let data = null;
            if (analysis.intent === 'query' || analysis.requiresData) {
                try {
                    data = await this._executeQuery(analysis, companyId, userId, { customerId, vendorId });
                    yield { type: 'data', data };
                } catch (err) {
                    logger.error(`Stream Data retrieval failed: ${err.message}`);
                    yield { type: 'error', error: `Data retrieval failed` };
                    // Continue anyway, maybe LLM can answer from knowledge
                }
            }

            // 2b. Visuals Generation (Charts)
            // If we have data, try to generate a chart (non-blocking if possible, but here we await for simplicity in stream flow)
            let chartConfig = null;
            if (data && analysis.requiresData) {
                // We assume data is in a format compatible with chart generation
                try {
                    // Check if data warrants a chart (simple heuristic)
                    const dataSize = Array.isArray(data) ? data.length : (data.items ? data.items.length : 0);
                    if (dataSize >= 2) {
                        chartConfig = await this._generateChartConfig(query, data, companyId);
                        if (chartConfig) yield { type: 'chart', data: chartConfig };
                    }
                } catch (err) {
                    logger.warn(`Stream Chart generation failed: ${err.message}`);
                }
            }

            // 3. Knowledge Retrieval
            let knowledge = '';
            try {
                if (analysis.intent !== 'greeting') {
                    const knowledgeChunks = await this.knowledgeService.retrieveRelevantKnowledge(companyId, decodedQuery, {
                        customerId,
                        vendorId,
                        isAdmin: context.userRole === 'admin' || context.userRole === 'employee' || context.userRole === 'Admin'
                    });

                    if (knowledgeChunks?.length) {
                        knowledge = knowledgeChunks.map(c => `[SOURCE: ${c.source}] ${c.text}`).join('\n\n');
                        yield { type: 'knowledge', data: knowledge };
                    }
                }
            } catch (err) {
                logger.warn(`Knowledge retrieval failed: ${err.message}`);
            }

            const memoryContext = `[MEMORY SUMMARY]: ${memory.summary || "None"}\n[USER PREFERENCES]: ${memory.preferences?.join(', ') || "None"}`;

            const combinedPersona = personaHint || context.personaHint
                ? `${personaHint || context.personaHint}\n\n${memoryContext}\n\n[REAL-TIME DATA CONTEXT]:\n${stakeholderSummary}`
                : `${memoryContext}\n\n${stakeholderSummary}`;

            const responsePrompt = PromptRegistry.ANALYSIS.CHATBOT_STREAM_RESPONSE({
                query, data: JSON.stringify(data), pageContext: JSON.stringify(pageContext),
                knowledge: JSON.stringify(knowledge), currency: this.config.currency,
                locale: this.config.locale, intent: analysis.intent,
                persona: combinedPersona
            });

            // Stream Parse Logic for Suggestions (>> marker)
            let buffer = "";
            const collectedSuggestions = [];

            for await (const chunk of this.executeStream(responsePrompt, {
                companyId, userId, intent: analysis.intent, imageData
            })) {
                buffer += chunk;

                // Process only complete lines
                if (buffer.includes('\n')) {
                    const lines = buffer.split('\n');
                    buffer = lines.pop(); // Keep the last incomplete line

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (trimmed.startsWith('>>')) {
                            // It's a suggestion
                            const suggestion = trimmed.substring(2).trim();
                            if (suggestion) {
                                collectedSuggestions.push(suggestion);
                                yield { type: 'suggestions', data: collectedSuggestions }; // Update suggestions list
                            }
                        } else {
                            // It's regular text
                            yield { type: 'chunk', text: line + '\n' };
                        }
                    }
                }
            }

            // Process remaining buffer
            if (buffer.trim()) {
                const trimmed = buffer.trim();
                if (trimmed.startsWith('>>')) {
                    const suggestion = trimmed.substring(2).trim();
                    if (suggestion) {
                        collectedSuggestions.push(suggestion);
                        yield { type: 'suggestions', data: collectedSuggestions };
                    }
                } else {
                    yield { type: 'chunk', text: buffer };
                }
            }

            yield { type: 'complete', text: 'DONE' };
        } catch (error) {
            logger.error(`❌ Stream error: ${error.message}`);
            yield { type: 'error', error: error.message };
        }
    }


    /**
     * Handle function call from LLM
     */
    async _handleFunctionCall(functionCall, context) {
        const { getChatbotFunctions } = await import('./ChatbotFunctions.js');
        const functions = getChatbotFunctions();

        return await functions.executeFunction(
            functionCall.name,
            functionCall.args,
            context
        );
    }

    /**
     * Build response prompt (extracted for streaming)
     */
    _buildResponsePrompt(query, analysis, data, context) {
        const { locale, currency } = this.config;

        return `Generate a helpful, natural response for a business user.

## USER QUERY
"${query}"

## DATA RETRIEVED
${JSON.stringify(data, null, 2)}

## PAGE CONTEXT
${context.pageContext ? JSON.stringify(context.pageContext, null, 2) : 'None provided.'}

## RELEVANT KNOWLEDGE
${context.knowledge && context.knowledge.length > 0 ? JSON.stringify(context.knowledge, null, 2) : 'None found.'}

## CONTEXT
- Currency: ${currency}
- Locale: ${locale}
- Intent: ${analysis.intent}

## INSTRUCTIONS
1. Format currency values as ${currency} with proper formatting
2. Be conversational but professional
3. Include key numbers / counts prominently
4. If showing a list, summarize first then show top items
5. Suggest relevant follow-up actions
6. Use emojis sparingly for visual clarity
7. DEEP LINKING: Use markdown links for app modules. 
   Examples: 
   - [View Invoice #INV-001](/invoices/INV-001)
   - [Customer Profile](/customers/CUST-ID)
   - [Unpaid Invoices](/invoices?status=unpaid)
   - [Banking Hub](/banking)
   - [Reports](/reports)
8. Reference the current page context if relevant (e.g., "On this page, I see...")
9. Be direct. Avoid "Based on my data..." or "Looking at the records...".

Respond naturally, without JSON formatting.`;
    }

    /**
     * Step 1: Analyze query using LLM
     * Extracts intent, entities, and database query plan
     */
    /**
     * Step 1: Analyze query to determine intent and entities
     */
    async _analyzeQuery(query, conversationHistory = [], pageContext = null, personaHint = null, imageData = null, companyId) {
        let functionContext = null;
        try {
            // Fetch available tools/functions for context
            const chatbotFunctions = new ChatbotFunctions();
            const availableFunctions = await chatbotFunctions.getFunctionDefinitions(companyId);
            functionContext = JSON.stringify(availableFunctions, null, 2);
        } catch (err) {
            logger.warn(`Failed to fetch function definitions: ${err.message}`);
        }

        const prompt = PromptRegistry.ANALYSIS.CHATBOT_ANALYSIS({
            functionContext,
            schemaContext: this.schemaContext,
            conversationHistory: conversationHistory.slice(-5).map(m => `${m.role}: ${m.content}`).join('\n') || 'No previous context',
            pageContext: pageContext ? JSON.stringify(pageContext, null, 2) : 'General dashboard',
            personaHint: personaHint || "You are a general business assistant.",
            query
        });

        const result = await this.executeQuery(prompt, {
            companyId,
            intent: 'analysis',
            json: true,
            useFastModel: false,
            imageData
        });

        if (result.success) {
            try {
                const analysis = typeof result.text === 'string' ? JSON.parse(result.text.replace(/```json\n?|```/g, '')) : result.text;
                return {
                    ...analysis,
                    isGreeting: analysis.isGreeting || query.toLowerCase().match(/^(hi|hello|hey|good\s+)/) !== null
                };
            } catch (e) {
                logger.warn(`Failed to parse analysis JSON: ${e.message}`);
            }
        }

        return {
            intent: "general",
            subIntent: "unknown",
            entities: {},
            dbQuery: null,
            filters: {},
            aggregations: null,
            limit: 10,
            confidence: 0.8,
            requiresData: false,
            isGreeting: query.toLowerCase().match(/^(hi|hello|hey|good\s+)/) !== null
        };
    }

    /**
     * Step 2: Execute database query based on analysis
     */
    async _executeQuery(analysis, companyId, userId, stakeholderContext = {}) {
        if (!analysis.requiresData || !analysis.dbQuery) {
            return null;
        }

        const { model, action } = analysis.dbQuery || {};
        const filters = analysis.filters || {};
        const dateRange = analysis.dateRange;
        const limit = analysis.limit || 10;
        const intent = analysis.intent;

        // Apply NLP-extracted date range to filters
        if (dateRange && dateRange.start) {
            filters.createdAt = {
                gte: new Date(dateRange.start),
                lte: dateRange.end ? new Date(dateRange.end) : new Date()
            };
        }

        logger.info(`🔍 _executeQuery: Model=${model}, Action=${action}, Filters=${JSON.stringify(filters)}, DateRange=${JSON.stringify(dateRange)}`);

        // SPECIAL CASE: Forecast & Simulation
        if (intent === 'forecast' || intent === 'simulation') {
            logger.info(`🔮 Handling ${intent} request via ForecastService`);
            try {
                if (intent === 'simulation' && analysis.scenario) {
                    const simulationData = await this.forecastService.runSimulation(companyId, analysis.scenario);
                    return { items: simulationData, model: 'Simulation', isSimulation: true };
                }
                const forecastData = await this.forecastService.generateForecast(companyId);
                return { items: forecastData, count: forecastData.length, model: 'Forecast' };
            } catch (err) {
                logger.warn(`Interactive forecast or simulation failed: ${err.message}`);
            }
        }

        if (!model) return null;

        logger.info(`📊 Executing query: ${model}.${action}`);

        try {
            // Build Prisma query based on model
            const queryResult = await this._buildAndExecutePrismaQuery(
                model,
                action,
                filters,
                limit,
                companyId,
                analysis.aggregations,
                stakeholderContext
            );

            return queryResult;
        } catch (error) {
            logger.error(`Database query error:`, error);
            return { error: error.message, data: null };
        }
    }

    /**
     * Build and execute Prisma query dynamically
     */
    async _buildAndExecutePrismaQuery(model, action, filters, limit, companyId, aggregations, stakeholderContext = {}) {
        // Map model names to Prisma client accessors
        const modelMap = {
            // Core Accounting & Finance
            'Invoice': 'invoice',
            'Customer': 'customer',
            'Vendor': 'vendor',
            'Transaction': 'transaction',
            'BankAccount': 'bankAccount',
            'BankTransaction': 'bankTransaction',
            'Expense': 'expense',
            'Payment': 'payment',
            'VendorBill': 'vendorTransaction',
            'VendorTransaction': 'vendorTransaction',
            'Bill': 'vendorTransaction', // Alias
            'CreditNote': 'creditNote',
            'Estimate': 'estimate',
            'SalesOrder': 'salesOrder',
            'PurchaseOrder': 'purchaseOrder',
            'Order': 'purchaseOrder', // Alias
            'RecurringInvoice': 'recurringInvoice',
            'Account': 'account',
            'JournalEntry': 'journalEntry',
            'Budget': 'budget',
            'BudgetItem': 'budgetItem',
            'BudgetPeriod': 'budgetPeriod',
            'Forecast': 'forecast',

            // Procurement & Vendor Management
            'VendorBillSubmission': 'vendorBillSubmission',
            'VendorCredit': 'vendorCredit',
            'VendorCreditApplication': 'vendorCreditApplication',
            'VendorCategory': 'vendorCategory',
            'VendorContact': 'vendorContact',
            'VendorRating': 'vendorRating',
            'GoodsReceipt': 'goodsReceipt',

            // Inventory & Logistics
            'Item': 'item',
            'ProductCategory': 'productCategory',
            'ProductUnit': 'productUnit',
            'Warehouse': 'warehouse',
            'StockMovement': 'stockMovement',
            'BatchInventory': 'batchInventory',
            'SerialNumber': 'serialNumber',
            'Shipment': 'shipment',
            'DeliveryNote': 'deliveryNote',
            'Manifest': 'manifest',
            'ManifestItem': 'manifestItem',
            'ReturnRequest': 'returnRequest',
            'Driver': 'driver',
            'DriverLocation': 'driverLocation',

            // People, HR & Time Tracking
            'Employee': 'employee',
            'Team': 'team',
            'Project': 'project',
            'Attendance': 'attendance',
            'LeaveRequest': 'leaveRequest',
            'Leave': 'leaveRequest', // Alias
            'TimeEntry': 'timeEntry',
            'Timesheet': 'timesheet',
            'WorkLog': 'timeEntry', // Alias
            'Department': 'department',

            // Support & CRM
            'Ticket': 'customerTicket',
            'CustomerTicket': 'customerTicket',
            'CustomerContract': 'customerContract',
            'CustomerInsight': 'customerInsight',
            'VendorInsight': 'vendorInsight',

            // Admin, System & Approvals
            'User': 'user',
            'Company': 'company',
            'CustomReport': 'customReport',
            'ReportSchedule': 'reportSchedule',
            'GSTReport': 'gSTReport',
            'TaxPayment': 'taxPayment',
            // Missing ReportSnapshot added
            'ReportSnapshot': 'reportSnapshot',
            'ApprovalRule': 'approvalRule',
            'ApprovalRecord': 'approvalRecord',
            'CustomerApprovalRecord': 'customerApprovalRecord'
        };

        const prismaModel = modelMap[model];
        if (!prismaModel || !prisma[prismaModel]) {
            throw new Error(`Unknown or unavailable model: ${model}`);
        }

        // Build where clause with companyId
        // EXCEPTION: Root models like 'Company' use 'id' instead of 'companyId'
        const rootModels = ['Company', 'User'];
        const tenantField = rootModels.includes(model) ? 'id' : 'companyId';
        const where = { [tenantField]: companyId, ...this._buildWhereClause(filters, model) };

        // ENFORCE STAKEHOLDER ISOLATION (Security)
        if (stakeholderContext.customerId) {
            const customerModels = ['Invoice', 'Payment', 'Customer', 'Estimate', 'CreditNote', 'RecurringInvoice', 'CustomerTicket', 'Shipment'];
            if (customerModels.includes(model)) {
                where.customerId = stakeholderContext.customerId;
                if (model === 'Customer') where.id = stakeholderContext.customerId;
            } else {
                throw new Error(`Access Denied: Customers cannot query ${model} data.`);
            }
        }
        if (stakeholderContext.vendorId) {
            const vendorModels = [
                'Vendor', 'Bill', 'PurchaseOrder', 'VendorPayment', 'VendorTransaction',
                'VendorCredit', 'VendorDocument', 'Shipment', 'Item', 'VendorBillSubmission'
            ];
            if (vendorModels.includes(model)) {
                if (model === 'Item') {
                    where.preferredVendorId = stakeholderContext.vendorId;
                } else {
                    where.vendorId = stakeholderContext.vendorId;
                }
                if (model === 'Vendor') where.id = stakeholderContext.vendorId;
            } else {
                throw new Error(`Access Denied: Vendors cannot query ${model} data.`);
            }
        }

        // Execute based on action type
        switch (action) {
            case 'findMany':
                const items = await this._withRetry(() => prisma[prismaModel].findMany({
                    where,
                    take: limit,
                    orderBy: this._getDefaultOrderBy(model),
                    include: this._getDefaultIncludes(model)
                }));
                return { items, count: items.length, model };

            case 'count':
                const count = await this._withRetry(() => prisma[prismaModel].count({ where }));
                return { count, model };

            case 'aggregate':
                const aggregateResult = await this._withRetry(() => this._executeAggregation(prismaModel, where, aggregations));
                return { aggregation: aggregateResult, model };

            default:
                const defaultItems = await this._withRetry(() => prisma[prismaModel].findMany({
                    where,
                    take: limit,
                    orderBy: this._getDefaultOrderBy(model)
                }));
                return { items: defaultItems, count: defaultItems.length, model };
        }
    }

    /**
     * Build WHERE clause from filters
     */
    _buildWhereClause(filters, model) {
        const where = {};

        // Status filter with normalization for Prisma enums
        if (filters.status && typeof filters.status === 'string') {
            // Normalize common LLM status terms to valid Prisma enum values
            const s = filters.status.toLowerCase();
            let normalizedStatus = filters.status;

            // Model-specific mapping for "pending" and other ambiguous statuses
            if (model === 'CustomerTicket' || model === 'Ticket') {
                if (s === 'open' || s === 'draft') normalizedStatus = 'Open';
                else if (s === 'closed') normalizedStatus = 'Closed';
                else if (s === 'resolved') normalizedStatus = 'Resolved';
                else if (s === 'inprogress' || s === 'processing') normalizedStatus = 'InProgress';
                else normalizedStatus = filters.status; // Trust the LLM or raw value if not mapped
            } else if (s === 'pending') {
                if (model === 'Invoice') normalizedStatus = 'Unpaid';
                else if (model === 'Expense') normalizedStatus = 'Pending';
                else if (model === 'PurchaseOrder') normalizedStatus = 'PendingApproval';
                else if (model === 'Subscription') normalizedStatus = 'Trialing'; // or Active
                else normalizedStatus = 'Pending';
            } else {
                const statusMap = {
                    // General mappings
                    'open': 'Draft',
                    'approved': 'Approved',
                    'sent': 'Sent',
                    'received': 'Received',
                    'billed': 'Billed',
                    'closed': 'Closed',
                    'cancelled': 'Cancelled',
                    'failed': 'Failed',
                    'unpaid': 'Unpaid',
                    'paid': (model === 'Payment' || model === 'VendorPayment' || model === 'Transaction') ? 'Success' : 'Paid',
                    'completed': (model === 'Payment' || model === 'VendorPayment' || model === 'Transaction') ? 'Success' : 'Paid',
                    'success': (model === 'Payment' || model === 'VendorPayment' || model === 'Transaction') ? 'Success' : 'Paid',
                    'partial': 'PartiallyPaid',
                    'draft': 'Draft',
                };
                normalizedStatus = statusMap[s] || filters.status;
            }

            where.status = normalizedStatus;
        }

        // Date filters
        if (filters.startDate || filters.endDate) {
            const dateField = this._getDateField(model);
            where[dateField] = {};
            if (filters.startDate) where[dateField].gte = new Date(filters.startDate);
            if (filters.endDate) where[dateField].lte = new Date(filters.endDate);
        }

        // Today filter
        if (filters.today) {
            const dateField = this._getDateField(model);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            where[dateField] = { gte: today, lt: tomorrow };
        }

        // This month filter
        if (filters.thisMonth) {
            const dateField = this._getDateField(model);
            const now = new Date();
            const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
            const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
            where[dateField] = { gte: firstDay, lte: lastDay };
        }

        // Amount filters
        if (filters.minAmount) {
            where.totalAmount = { ...where.totalAmount, gte: parseFloat(filters.minAmount) };
        }
        if (filters.maxAmount) {
            where.totalAmount = { ...where.totalAmount, lte: parseFloat(filters.maxAmount) };
        }

        // Overdue filter for invoices
        if (filters.overdue && model === 'Invoice') {
            where.dueDate = { lt: new Date() };
            where.status = 'Unpaid';
        }

        // Customer/Vendor name search
        if (filters.customerName) {
            where.customer = { name: { contains: filters.customerName, mode: 'insensitive' } };
        }
        if (filters.vendorName) {
            if (model === 'Expense') {
                where.vendor = { contains: filters.vendorName, mode: 'insensitive' };
            } else {
                where.vendor = { name: { contains: filters.vendorName, mode: 'insensitive' } };
            }
        }

        return where;
    }

    /**
     * Get default date field for a model
     */
    _getDateField(model) {
        const dateFields = {
            'Invoice': 'issueDate',
            'Transaction': 'date',
            'Expense': 'date',
            'Payment': 'initiatedAt',
            'PurchaseOrder': 'date',
            'SalesOrder': 'orderDate',
            'Shipment': 'createdAt',
            'TimeEntry': 'date',
            'Manifest': 'createdAt',
            'ReturnRequest': 'createdAt',
            'RecurringInvoice': 'createdAt',
            'StockMovement': 'date',
            'DailyWorkDigest': 'date',
            'FixedAsset': 'purchaseDate',
            'CustomerContract': 'startDate',
            'VendorContract': 'startDate',
            'Estimate': 'expiryDate',
            'CreditNote': 'createdAt',
            'Budget': 'createdAt',
            'BankAccount': 'createdAt',
            'BankTransaction': 'date',
            'Forecast': 'createdAt',
            'CustomerTicket': 'createdAt',
            'VendorBillSubmission': 'createdAt',
            'VendorCredit': 'date'
        };
        return dateFields[model] || 'createdAt';
    }

    /**
     * Get default ordering for a model
     */
    /**
     * Get default ordering for a model
     */
    _getDefaultOrderBy(model) {
        if (model === 'GSTReport') return { period: 'desc' };
        if (model === 'ReportSnapshot') return { createdAt: 'desc' };

        const dateField = this._getDateField(model);
        return { [dateField]: 'desc' };
    }

    /**
     * Get default includes for relations
     */
    _getDefaultIncludes(model) {
        // Special Case: CustomReport has no 'user' relation, so we return explicit nothing
        if (model === 'CustomReport') return undefined;

        const includes = {
            'Invoice': { customer: { select: { name: true, email: true } }, items: true },
            'PurchaseOrder': { vendor: { select: { name: true } }, items: true },
            'SalesOrder': { customer: { select: { name: true } }, items: true },
            'Expense': { category: { select: { name: true } } },
            'Shipment': { customer: { select: { name: true } }, carrier: { select: { name: true } } },
            'VendorPayment': { vendor: { select: { name: true } } },
            'Manifest': { carrier: { select: { name: true } } },
            'Ticket': { customer: { select: { name: true } } },
            'User': { roles: true }
        };
        return includes[model] || undefined;
    }

    /**
     * Execute aggregation queries
     */
    async _executeAggregation(prismaModel, where, aggregations) {
        if (!aggregations) return null;

        const results = {};

        if (aggregations.sum) {
            const sumResult = await prisma[prismaModel].aggregate({
                where,
                _sum: { [aggregations.sum]: true }
            });
            results.sum = sumResult._sum[aggregations.sum] || 0;
        }

        if (aggregations.count) {
            results.count = await prisma[prismaModel].count({ where });
        }

        if (aggregations.avg) {
            const avgResult = await prisma[prismaModel].aggregate({
                where,
                _avg: { [aggregations.avg]: true }
            });
            results.avg = avgResult._avg[aggregations.avg] || 0;
        }

        return results;
    }

    /**
     * Step 3: Generate natural language response
     * OPTIMIZED: Try template first, then LLM only if needed
     */
    async _generateResponse(query, analysis, data, context, companyId) {
        const prompt = PromptRegistry.ANALYSIS.CHATBOT_RESPONSE({
            query,
            data: JSON.stringify(data, null, 2),
            pageContext: context.pageContext ? JSON.stringify(context.pageContext) : 'None',
            knowledge: context.knowledge?.length ? JSON.stringify(context.knowledge) : 'None',
            currency: this.config.currency,
            locale: this.config.locale,
            intent: analysis.intent,
            persona: context.personaHint
        });

        const result = await this.executeQuery(prompt, {
            companyId,
            intent: 'response',
            json: true,
            imageData: context.imageData
        });

        if (result.success) {
            try {
                // Primary: Standard JSON parse
                const cleanText = result.text.replace(/```json\n?|```/g, '').trim();
                const parsed = JSON.parse(cleanText);
                return { ...parsed, model: result.model };
            } catch (e) {
                logger.warn(`Failed to parse response JSON: ${e.message}`);

                // Secondary: Extract text field using regex (handles malformed JSON)
                const textMatch = result.text.match(/"text"\s*:\s*"((?:[^"\\]|\\.)*)"/);
                if (textMatch && textMatch[1]) {
                    logger.info(`✅ Extracted text from JSON using regex fallback`);
                    const extractedText = textMatch[1]
                        .replace(/\\"/g, '"')
                        .replace(/\\n/g, '\n')
                        .replace(/\\\\/g, '\\');
                    return {
                        text: extractedText,
                        suggestions: [],
                        model: result.model
                    };
                }
            }
        }

        // Final fallback: Return a generic error message (never return raw JSON)
        logger.error(`❌ All JSON extraction methods failed`);
        return {
            text: "I'm sorry, I couldn't generate a response.",
            suggestions: ["Try again"],
            model: result.model
        };
    }

    async _callOpenRouter(prompt, useFastModel, companyId) {
        return this.executeQuery(prompt, {
            companyId: companyId || 'system', // Fallback to system if missing (legacy support)
            useFastModel,
            intent: 'internal_computation'
        });
    }

    /**
     * Generate a chart configuration based on query and data
     */
    async _generateChartConfig(query, data, companyId) {
        if (!data || !data.items || data.items.length < 2) return null;

        logger.info(`📊 Generating advanced chart configuration for query: "${query}"`);

        const chartPrompt = `Examine this data and the user query to generate a Recharts-compatible chart configuration.
        
USER QUERY: "${query}"
DATA SAMPLES (Top 20): ${JSON.stringify(data.items.slice(0, 20))}

INSTRUCTIONS:
1. Choose the best chart type: 'bar', 'line', 'pie', 'area', or 'treemap'.
2. Transform data into an array of objects. 
   - Each object MUST have a "label" (string).
   - Use "value" for single-series charts.
   - For comparisons (e.g. Income vs Expense), use descriptive keys like "income", "expense".
3. DRILL-DOWN: Add a "drillDown" string to each data point representing a chat query (e.g., "See invoices for this customer").
4. INSIGHTS: Provide a 1-sentence "insight" summarizing the most important takeaway from this chart.
5. FORECAST: If a data point is predicted, add "isForecast": true.
6. Limit to 12 data points for clarity.

Return ONLY a JSON object:
{
    "type": "bar | line | pie | area | treemap",
    "title": "A descriptive title",
    "data": [ { "label": "Jan", "value": 100, "drillDown": "...", "isForecast": false } ],
    "keys": ["value"], // Array of keys used in data objects (mostly just ["value"])
    "insight": "High-level visual takeaway here."
}`;

        try {
            const result = await this._callOpenRouter(chartPrompt, true, companyId);
            const cleanJson = result.text.match(/\{[\s\S]*\}/)?.[0] || result.text.replace(/```json\n?|```/g, '').trim();
            const config = JSON.parse(cleanJson);

            // Add branding colors if not present
            if (config.data) {
                config.data = config.data.map(item => ({
                    ...item,
                    color: item.isForecast ? '#9CA3AF' : undefined
                }));
            }

            return config;
        } catch (error) {
            logger.warn(`Failed to generate advanced chart config: ${error.message}`);
            return null;
        }
    }


    /**
     * Fetch a real-time summary of stakeholder context (for data-grounding)
     * This ensures the AI has factual numbers before processing the query.
     */
    async _fetchStakeholderSummary(companyId, stakeholderContext = {}) {
        const { customerId, vendorId, userId } = stakeholderContext;
        const now = new Date();

        try {
            if (customerId) {
                const [customer, invoices, payments] = await this._withRetry(() => Promise.all([
                    prisma.customer.findUnique({ where: { id: customerId }, select: { name: true } }),
                    prisma.invoice.findMany({
                        where: { companyId, customerId, status: { not: 'Paid' } },
                        orderBy: { dueDate: 'asc' },
                        take: 5,
                        select: { invoiceNumber: true, totalAmount: true, paidAmount: true, status: true, dueDate: true }
                    }),
                    prisma.payment.findMany({
                        where: { companyId, customerId, status: 'Success' },
                        orderBy: { completedAt: 'desc' },
                        take: 3,
                        select: { amount: true, completedAt: true }
                    })
                ]));

                const outstanding = invoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) - Number(inv.paidAmount)), 0);
                const overdue = invoices.filter(inv => inv.dueDate < now).length;

                return `SUMMARY for Customer "${customer?.name}":
- Total Outstanding: ₹${outstanding.toLocaleString()}
- Pending Invoices: ${invoices.length} (${overdue} overdue)
- Recent Invoices: ${invoices.slice(0, 3).map(i => `#${i.invoiceNumber}(₹${i.totalAmount})`).join(', ') || 'None'}
- Last Payments: ${payments.map(p => `₹${p.amount} on ${p.completedAt.toLocaleDateString()}`).join(', ') || 'None'}`;
            }

            if (vendorId) {
                const [vendor, bills, transactions, pos] = await this._withRetry(() => Promise.all([
                    prisma.vendor.findUnique({ where: { id: vendorId }, select: { name: true, outstandingAmount: true } }),
                    prisma.vendorBillSubmission.findMany({
                        where: { companyId, vendorId, status: { notIn: ['Approved', 'Converted'] } },
                        orderBy: { createdAt: 'desc' },
                        take: 5,
                        select: { billNumber: true, totalAmount: true, status: true }
                    }),
                    prisma.vendorTransaction.findMany({
                        where: { companyId, vendorId, status: { not: 'Paid' } },
                        orderBy: { date: 'desc' },
                        take: 5,
                        select: { referenceNumber: true, totalAmount: true, status: true, transactionType: true }
                    }),
                    prisma.purchaseOrder.findMany({
                        where: { companyId, vendorId, status: { in: ['Draft', 'Sent', 'Acknowledged'] } },
                        orderBy: { date: 'desc' },
                        take: 5,
                        select: { poNumber: true, totalAmount: true, status: true }
                    })
                ]));

                const outstanding = vendor?.outstandingAmount || 0;
                const pendingBills = bills.length;
                const activePOs = pos.length;

                return `SUMMARY for Vendor "${vendor?.name}":
- Total Outstanding Balance: ₹${outstanding.toLocaleString()}
- Pending Bill Submissions: ${pendingBills}
- Active Purchase Orders: ${activePOs}
- Recent Transactions: ${transactions.slice(0, 3).map(t => `${t.transactionType} #${t.referenceNumber}(₹${t.totalAmount})`).join(', ') || 'None'}
- Recent POs: ${pos.slice(0, 3).map(p => `#${p.poNumber}(${p.status})`).join(', ') || 'None'}`;
            }

            // Default: Admin/Employee Summary
            const [metrics, pendingApprovals, bankAccounts] = await this._withRetry(() => Promise.all([
                ReportingEngine.getDashboardMetrics(companyId),
                prisma.approvalRecord.count({ where: { companyId, status: 'Pending' } }),
                prisma.bankAccount.findMany({ where: { companyId, isActive: true }, select: { currentBalance: true } })
            ]));

            const totalBankBalance = bankAccounts.reduce((sum, acc) => sum + (acc.currentBalance || 0), 0);

            return `BUSINESS SNAPSHOT for Admin:
- Revenue (Month): ₹${metrics.profitLoss.income.toLocaleString()}
- Net Profit: ₹${metrics.profitLoss.net.toLocaleString()}
- Bank Balance (Total): ₹${totalBankBalance.toLocaleString()}
- Receivables: ₹${metrics.receivables.total.toLocaleString()} (${metrics.receivables.overdue.toLocaleString()} overdue)
- Payables: ₹${metrics.payables.total.toLocaleString()}
- Pending Approvals: ${pendingApprovals}
- Health Score: ${metrics.healthScore}/100`;

        } catch (error) {
            logger.error(`Failed to fetch stakeholder summary: ${error.message}`);
            return "No real-time summary available.";
        }
    }

    /**
     * Build schema context for LLM
     */
    _buildSchemaContext() {
        return `
### Available Models & Fields

**Invoice** (invoices)
- Fields: invoiceNumber, status (draft, Paid, Unpaid, PartiallyPaid, sent), totalAmount, issueDate, dueDate, paidAmount
- Relations: customer, items, payments

**Customer** (customers)  
- Fields: name, email, phone, gstin, address, city, state

**Vendor** (vendors)
- Fields: vendorCode, name, email, phone, gstin, status, outstandingAmount, totalPurchases

**VendorBillSubmission / Bill** (vendor bills)
- Fields: billNumber, totalAmount, status (Pending, Approved, Rejected, Paid), dueDate
- Relations: vendor

**Transaction** (transactions)
- Fields: date, description, amount, type (credit/debit), category

**Expense** (expenses)
- Fields: description, amount, date, status (Pending, Approved, Rejected, Paid), category

**PurchaseOrder** (purchase orders)
- Fields: poNumber, status, totalAmount, date, expectedDate
- Relations: vendor, items

**SalesOrder** (sales orders)
- Fields: orderNumber, status, totalAmount, orderDate, deliveryStatus

**Payment** (payments)
- Fields: amount, status, gateway, method, initiatedAt, completedAt

**Item** (products/inventory)
- Fields: title, sku, rate, quantity, reorderPoint, lowStockAlert

**Shipment** (shipments)
- Fields: shipmentNumber, trackingNumber, status, type (Inbound/Outbound), estimatedDelivery

**Employee** (employees)
- Fields: name, email, employeeId

**Team** (teams)
- Fields: name, description

**Subscription** (subscription)
- Fields: status, trialStart, trialEnd, currentPeriodEnd
- Relations: plan

**SubscriptionPlan** (plans)
- Fields: name, price, currency, billingCycle, maxUsers, maxInvoices, features

**Budget** (budgets)
- Fields: name, fiscalYear, totalBudgeted, totalActual, variance, status (Active, Closed)
- Relations: items

**BankAccount** (bank accounts)
- Fields: bankName, accountName, accountType (savings, current, overdraft), currentBalance, accountNumber, bankCode, ifsc, isActive, lastSyncedAt
- Relations: company

**BankTransaction** (bank transactions)
- Fields: date, description, type (Deposit, Withdrawal), amount, isReconciled, matchedType
- Relations: bankAccount

**CustomerTicket / Ticket** (support tickets)
- Fields: ticketNumber, subject, description, status (Open, InProgress, Resolved, Closed), priority (Low, Medium, High, Urgent), createdAt
- Relations: customer, replies

**AIIntent / ChatbotAuditLog** (AI interaction tracking)
- Fields: intent, query, entities, confidence, responseTime, successful, createdAt
- Usage: Query this to analyze chatbot performance or common user questions.

**VendorPortalAccess / CustomerPortalAccess** (Portal users)
- Fields: email, isActive, lastLoginAt, companyId
- Relations: vendor / customer

**TimeEntry** (time entries)
- Fields: date, duration, taskName, isBillable, status
- Relations: project, customer

**DailyWorkDigest** (daily digest)
- Fields: date, pendingInvoices, overdueInvoices, todayRevenue, pendingPayments

**Forecast** (financial predictions)
- Fields: month (YYYY-MM), predictedIncome, predictedExpenses, roi, confidence, businessInsights

**Role** (roles)
- Fields: name, level, description

**Warehouse** (warehouses)
- Fields: name, location, contactPerson, phone

**StockMovement** (inventory movement)
- Fields: quantity, type (IN/OUT), reason, date
- Relations: item, warehouse

**GoodsReceipt** (GRN)
- Fields: grnNumber, receiptDate, status (Draft, PartiallyReceived, FullyReceived, Inspected, Closed)
- Relations: purchaseOrder

**Project** (projects)
- Fields: name, description, status (Active, OnHold, Completed, Cancelled), budget
- Relations: customer, tasks

**FixedAsset** (assets)
- Fields: name, description, status (Active, Disposed-Sold, Disposed-Scrapped), costPrice, salvageValue, depreciationRate, purchaseDate

**RecurringInvoice** (recurring bills)
- Fields: profileName, frequency (Weekly, Monthly, Quarterly, Yearly), totalAmount, status (Active, Paused, Completed, Cancelled)

**CustomerContract** (contracts/agreements)
- Fields: contractNumber, title, startDate, endDate, value, status (Draft, Active, Expired, Terminated)

**Estimate** (quotes/estimates)
- Fields: estimateNumber, status (Draft, Sent, Accepted, Declined, Converted), totalAmount, expiryDate

**CreditNote** (credit notes)
- Fields: creditNoteNumber, status (Draft, Sent, Open, Closed), totalAmount

**Manifest** (shipping manifests)
- Fields: manifestNumber, status (Open, Closed, PickedUp), totalShipments, totalWeight

**ReturnRequest** (returns/RTO)
- Fields: returnNumber, status (Requested, Pending, Approved, Completed), reason, type
- Relations: customer, invoice

**Carrier** (shipping carriers)
- Fields: name, carrierCode, contactEmail, status (Active, Inactive)

**Driver** (fleet drivers)
- Fields: name, phone, status (Available, OnDelivery, Offline), vehicleType

**CustomerPortalAccess / VendorPortalAccess** (portal logins)
- Fields: email, isActive, lastLoginAt, loginCount

**ApprovalRecord** (pending approvals)
- Fields: entityType (Invoice, Expense, PurchaseOrder), entityId, status (Pending, Approved, Rejected), requestedBy, approvedBy, createdAt
- Relations: approvalRule
- Usage: Query to find pending approvals or approval history

**ApprovalRule** (approval rules/policies)
- Fields: name, entityType, conditions, minAmount, maxAmount, isActive
- Usage: Query to see what approval rules are configured

**Workflow** (automation workflows)
- Fields: name, triggerType, status (Active, Inactive), lastRun
- Usage: Query to see configured automations

**Notification** (user notifications)
- Fields: type, title, message, isRead, createdAt
- Relations: user
- Usage: Query for unread notifications or notification history

**CustomerInsight** (AI-generated customer analysis)
- Fields: summary, paymentBehavior, riskScore, growthPotential, lastUpdated
- Relations: customer
- Usage: Query to get AI insights about specific customers

**VendorInsight** (AI-generated vendor analysis)
- Fields: summary, reliabilityScore, pricingCompetitiveness, lastUpdated
- Relations: vendor
- Usage: Query to get AI insights about vendors

**LoginAttempt** (security audit)
- Fields: email, ipAddress, success, userAgent, createdAt
- Usage: Query for security audits and login history

**BatchInventory** (lot/batch tracking)
- Fields: batchNumber, expiryDate, quantity, status (Available, Reserved, Expired)
- Relations: item, warehouse
- Usage: Query for batch inventory and expiring items

**SerialNumber** (serial number tracking)
- Fields: serialNumber, status (Available, Sold, Returned), soldAt, warrantyExpiry
- Relations: item
- Usage: Query for serial number tracking

**Account** (chart of accounts)
- Fields: name, code, type (Asset, Liability, Equity, Revenue, Expense), balance
- Usage: Query for account balances and chart of accounts

**JournalEntry** (accounting entries)
- Fields: entryNumber, description, debit, credit, date
- Relations: account
- Usage: Query for journal entries and accounting records

**ExpenseCategory** (expense categories)
- Fields: name, description, isActive
- Usage: Query for expense category list

**VendorCategory** (vendor categories)
- Fields: name, description
- Usage: Query for vendor classification

**EmailTemplate** (email templates)
- Fields: name, subject, body, type, isActive
- Usage: Query for configured email templates

**CustomReport** (saved reports)
- Fields: name, type, filters, schedule, lastRun
- Usage: Query for saved custom reports

**KnowledgeBase** (company knowledge documents)
- Fields: title, content, category, lastUpdated
- Usage: Query for internal documentation

**GSTReport** (tax reports)
- Fields: returnPeriod, type (GSTR1, GSTR3B), status, totalTax, taxableAmount, filedAt
- Usage: Query for GST return status and tax liability

**TaxPayment** (tax payments)
- Fields: period, amount, paymentDate, challanNumber, bankName, status
- Usage: Query for tax payment history

`;
    }

    /**
     * AI-Powered Expense Categorization
     * Automatically categorizes expenses based on description, amount, and vendor
     * @param {Object} expenseData - Expense information
     * @param {string} expenseData.description - Expense description
     * @param {number} expenseData.amount - Expense amount
     * @param {string} expenseData.vendor - Vendor name
     * @param {string} expenseData.companyId - Company ID for context
     * @returns {Promise<Object>} Category, confidence, and suggested tags
     */
    async categorizeExpense(expenseData) {
        const { description, amount, vendor, companyId, userId } = expenseData;

        // Semantic caching to prevent redundant AI calls for identical transactions
        const cacheKey = cacheService.generateKey('expense-category', { companyId, description, amount, vendor });
        const cached = cacheService.get(cacheKey);
        if (cached) return cached;

        const prompt = `You are an expert accountant. Categorize this business expense.

## EXPENSE DETAILS
Description: ${description}
Amount: ₹${amount}
Vendor: ${vendor || 'Unknown'}

## AVAILABLE CATEGORIES
- Office Supplies
- Travel & Transportation
- Marketing & Advertising
- Utilities
- Rent & Lease
- Salaries & Wages
- Professional Services
- Software & Subscriptions
- Inventory & Raw Materials
- Equipment & Machinery
- Insurance
- Taxes & Licenses
- Repairs & Maintenance
- Entertainment & Meals
- Telecommunications
- Other

## RESPONSE FORMAT
Return ONLY valid JSON:
{
    "category": "...",
    "confidence": 0.95,
    "tags": ["tag1", "tag2"],
    "reasoning": "..."
}`;

        const result = await this.executeQuery(prompt, {
            companyId,
            userId,
            intent: 'expense_categorization',
            json: true,
            useFastModel: true
        });

        if (result.success) {
            try {
                const categorization = {
                    success: true,
                    ... (typeof result.text === 'string' ? JSON.parse(result.text.replace(/```json\n?|```/g, '')) : result.text)
                };

                // Cache successful categorization (24h as these are stable)
                cacheService.set(cacheKey, categorization, 86400);
                return categorization;
            } catch (e) {
                logger.warn(`Failed to parse categorization JSON: ${e.message}`);
            }
        }

        throw new Error(`AI categorization failed: ${result.error || "Malformed response"}`);
    }


    /**
     * Generate an AI summary for the dashboard metrics
     * @param {Object} metrics - Dashboard summary metrics
     * @returns {Promise<string>} Short AI interpretation
     */
    async generateDashboardSummary(metrics, companyId, userId) {

        const prompt = `
## ROLE
You are an expert financial analyst for Accula AI.

## DATA
${JSON.stringify(metrics, null, 2)}

## INSTRUCTION
Analyze the metrics and provide a 2-3 sentence summary in professional English. 
Identify one positive trend and one actionable concern.
Use ₹ for currency.

## RESPONSE FORMAT
Plain text summary.`;

        const result = await this.executeQuery(prompt, {
            companyId,
            userId,
            intent: 'dashboard_summary',
            useFastModel: true
        });

        if (result.success) {
            const summary = result.text.trim();
            return summary;
        }

        // Do not use hardcoded fallback strings. Rethrow error or return null.
        throw new Error("Failed to generate dashboard summary");
    }

    /**
     * Batch categorize multiple expenses
     * @param {Array} expenses - Array of expense objects
     * @returns {Promise<Array>} Array of categorization results
     */
    async batchCategorizeExpenses(expenses) {
        const results = [];

        for (const expense of expenses) {
            try {
                const result = await this.categorizeExpense(expense);
                results.push({
                    expenseId: expense.id,
                    ...result
                });
            } catch (error) {
                logger.error(`Failed to categorize expense ${expense.id}: ${error.message}`);
                results.push({
                    expenseId: expense.id,
                    success: false,
                    error: error.message
                });
            }
        }

        return results;
    }
}

// Export non-singleton factory
export const getUnifiedLLMService = (config = {}) => {
    return new UnifiedLLMService(config);
};

export default UnifiedLLMService;
