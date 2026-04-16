// src/services/ConversationManager.js
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { PromptRegistry } from "../ai/PromptRegistry.js";
import { getUnifiedLLMService } from "./UnifiedLLMService.js";
import crypto from "crypto";

const logger = createLogger("conversation-manager");

export class ConversationManager {
  constructor() {
    this.maxHistoryLength = 20;
    this.contextWindow = 5; // Number of recent messages to use for context
    this.summaryThreshold = 10; // Summarize every N messages
  }

  /**
   * Get unified conversation history across platforms
   */
  async getConversationHistory(companyId, userId, limit = 10, filters = {}) {
    const context = await this.getConversationContext(companyId, userId, limit, filters);
    return context.history;
  }

  /**
   * Get full conversation context (history + memory)
   */
  async getConversationContext(companyId, userId, limit = 10, filters = {}) {
    const { customerId, vendorId } = filters;

    try {
      // 1. Try to find the most recent structured conversation
      const conversation = await prisma.conversation.findFirst({
        where: {
          companyId,
          OR: [
            userId ? { userId } : null,
            customerId ? { customerId } : null,
            vendorId ? { vendorId } : null
          ].filter(Boolean)
        },
        orderBy: { updatedAt: 'desc' },
        include: {
          user: { select: { name: true, email: true, phone: true } }
        }
      });

      let history = [];
      let summary = "";
      let preferences = [];

      if (conversation && Array.isArray(conversation.messages)) {
        history = conversation.messages.slice(-limit);
        summary = conversation.metadata?.summary || "";
        preferences = conversation.metadata?.preferences || [];
      } else {
        // 2. Fallback to legacy ChatMemory if no structured conversation exists
        const legacyHistory = await prisma.chatMemory.findMany({
          where: { companyId, userId: userId || customerId || vendorId },
          orderBy: { createdAt: "desc" },
          take: limit,
        });

        // Map legacy format
        legacyHistory.reverse().forEach(item => {
          history.push({ role: 'user', content: item.question, timestamp: item.createdAt });
          history.push({ role: 'assistant', content: item.answer, timestamp: item.createdAt });
        });
        history = history.slice(-limit);
      }

      return {
        history,
        summary,
        preferences,
        userId: conversation?.userId || userId,
        companyId: conversation?.companyId || companyId
      };
    } catch (err) {
      logger.error(`Failed to fetch conversation context: ${err.message}`);
      return { history: [], summary: "", preferences: [] };
    }
  }

  /**
   * Save a single message to a unified conversation
   */
  async saveMessage({ companyId, userId, customerId, vendorId, role, content, metadata = {} }) {
    try {
      // Find or create conversation
      let conversation = await prisma.conversation.findFirst({
        where: {
          companyId,
          OR: [
            userId ? { userId } : null,
            customerId ? { customerId } : null,
            vendorId ? { vendorId } : null
          ].filter(Boolean)
        },
        orderBy: { updatedAt: 'desc' }
      });

      const message = {
        id: crypto.randomUUID(),
        role,
        content,
        timestamp: new Date().toISOString(),
        metadata
      };

      if (conversation) {
        // Update existing conversation
        const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
        messages.push(message);

        const updated = await prisma.conversation.update({
          where: { id: conversation.id },
          data: {
            messages: messages.slice(-this.maxHistoryLength * 2), // Keep last N exchanges
            updatedAt: new Date(),
            // Ensure links are maintained
            userId: userId || conversation.userId,
            customerId: customerId || conversation.customerId,
            vendorId: vendorId || conversation.vendorId
          }
        });

        // Trigger background summarization and profiling if threshold met
        if (messages.length % this.summaryThreshold === 0) {
          this.backgroundPersonalization(companyId, userId || customerId || vendorId);
        }

        return updated;
      } else {
        // Create new conversation
        return await prisma.conversation.create({
          data: {
            companyId,
            userId,
            customerId,
            vendorId,
            messages: [message],
            metadata: metadata.platform ? { platform: metadata.platform } : {}
          }
        });
      }
    } catch (err) {
      logger.error(`Failed to save message: ${err.message}`);
      return null;
    }
  }

  /**
   * Legacy wrapper for saveConversation (used by Dashboard)
   */
  async saveConversation(companyId, userId, question, answer, metadata = {}) {
    // 1. Save to ChatMemory for legacy reporting/compatibility
    await prisma.chatMemory.create({
      data: { companyId, userId, question, answer }
    }).catch(err => logger.warn(`Legacy ChatMemory save failed: ${err.message}`));

    // 2. Save to unified Conversation using new saveMessage
    // We save as two individual messages to maintain a clean chat flow
    await this.saveMessage({
      companyId, userId,
      role: 'user', content: question,
      metadata: { ...metadata, platform: 'dashboard' }
    });

    return await this.saveMessage({
      companyId, userId,
      role: 'assistant', content: answer,
      metadata: { ...metadata, platform: 'dashboard' }
    });
  }

  async clearConversationHistory(companyId, userId) {
    try {
      // Clear legacy
      await prisma.chatMemory.deleteMany({ where: { companyId, userId } });

      // Clear structured
      await prisma.conversation.deleteMany({
        where: {
          companyId,
          OR: [{ userId }, { customerId: userId }, { vendorId: userId }]
        }
      });

      return true;
    } catch (err) {
      logger.error(`Failed to clear history: ${err.message}`);
      return false;
    }
  }

  formatConversationHistory(history) {
    if (!history?.length) return "";
    return history
      .slice()
      .reverse()
      .map((item, index) =>
        `Q${index + 1}: ${item.question}\nA${index + 1}: ${item.answer}`
      )
      .join("\n\n");
  }

  async getContextForAI(companyId, userId, currentQuestion) {
    // Use enhanced context for better conversation flow
    return await this.getEnhancedContext(companyId, userId, currentQuestion);
  }

  /**
   * Detect if current question is a follow-up to previous conversation
   */
  isFollowUpQuestion(currentQuestion, context) {
    const questionLower = currentQuestion.toLowerCase();
    const followUpIndicators = [
      'what about', 'how about', 'tell me more', 'and', 'also',
      'similar', 'related', 'additionally', 'furthermore',
      'what else', 'more', 'another', 'also show'
    ];

    const isFollowUp = followUpIndicators.some(indicator => questionLower.includes(indicator));

    // Check if question references previous topics
    const referencesPrevious = context.lastTopics.some(topic =>
      questionLower.includes(topic)
    );

    return isFollowUp || referencesPrevious;
  }

  /**
   * Extract entities from context for follow-up questions
   * PHASE 4: Enhanced pronoun resolution for multi-turn conversations
   */
  extractContextualEntities(context, currentQuestion) {
    const questionLower = currentQuestion.toLowerCase();
    const entities = {};

    // Pronoun mapping with entity type hints
    const pronounMappings = [
      { pronouns: ['it', 'that'], entityType: 'single' },      // References single item
      { pronouns: ['them', 'those', 'these'], entityType: 'multiple' }, // References multiple items
      { pronouns: ['they', 'he', 'she'], entityType: 'person' }, // References people
    ];

    // Check if question contains pronouns that need resolution
    const containsPronoun = pronounMappings.some(pm =>
      pm.pronouns.some(p => {
        const regex = new RegExp(`\\b${p}\\b`, 'i');
        return regex.test(questionLower);
      })
    );

    if (containsPronoun && context.lastEntities && Object.keys(context.lastEntities).length > 0) {
      // Copy all previous entities as context
      Object.assign(entities, context.lastEntities);

      // Also add previous topic as hint
      if (context.lastTopics && context.lastTopics.length > 0) {
        entities._contextTopic = context.lastTopics[0];
      }

      logger.info(`Pronoun resolved: Using context entities ${JSON.stringify(entities)}`);
    }

    // Handle specific follow-up patterns
    const followUpPatterns = [
      { pattern: /more about/i, action: 'expand' },
      { pattern: /details? (?:of|about)?/i, action: 'details' },
      { pattern: /who (?:are|is)/i, action: 'identify' },
      { pattern: /how much/i, action: 'amount' },
      { pattern: /when/i, action: 'time' },
    ];

    for (const fp of followUpPatterns) {
      if (fp.pattern.test(questionLower)) {
        entities._followUpAction = fp.action;
        break;
      }
    }

    return entities;
  }

  /**
   * PHASE 4: Resolve question with context for multi-turn conversations
   * @param {string} question - Current question
   * @param {Object} context - Conversation context
   * @returns {Object} - Enhanced question with resolved references
   */
  resolveQuestionWithContext(question, context) {
    const questionLower = question.toLowerCase();
    let resolvedQuestion = question;

    // Topic-based resolution
    if (context.lastTopics && context.lastTopics.length > 0) {
      const lastTopic = context.lastTopics[0];

      // Replace vague references with actual topics
      if (questionLower.includes('show more') || questionLower.includes('more details')) {
        resolvedQuestion = `Show more details about ${lastTopic}`;
      }

      // Handle questions like "How many of those?"
      if (/how many (of )?(them|those|these)/i.test(questionLower)) {
        resolvedQuestion = `How many ${lastTopic}`;
      }

      // Handle questions like "What about last month?"
      if (/what about/i.test(questionLower)) {
        resolvedQuestion = question.replace(/what about/i, `${lastTopic} for`);
      }
    }

    return {
      original: question,
      resolved: resolvedQuestion,
      wasResolved: resolvedQuestion !== question
    };
  }

  /**
   * backgroundPersonalization - Orchestrate summarization and preference extraction
   */
  async backgroundPersonalization(companyId, userId) {
    logger.info(`🔄 Starting background personalization for user ${userId}...`);
    try {
      const history = await this.getConversationHistory(companyId, userId, 20);
      if (history.length < 5) return;

      const historyText = history.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
      const llmService = getUnifiedLLMService();

      // 1. Generate Summary
      const summaryPrompt = PromptRegistry.MEMORY.SUMMARIZE({ history: historyText });
      const summaryResult = await llmService._callOpenRouter(summaryPrompt, true, companyId);
      const summary = summaryResult?.text || "";

      // 2. Extract Preferences
      const profilePrompt = PromptRegistry.MEMORY.EXTRACT_PROFILE({ history: historyText });
      const profileResult = await llmService._callOpenRouter(profilePrompt, true, companyId);
      const preferencesRaw = profileResult?.text || "";

      let preferences = [];
      try {
        // Extract JSON from potentially verbose response
        const jsonMatch = preferencesRaw.match(/\[.*\]/s);
        preferences = JSON.parse(jsonMatch ? jsonMatch[0] : preferencesRaw);
      } catch (e) {
        logger.warn("Failed to parse preferences JSON, using raw string");
        // Ensure preferencesRaw is a string before substring
        const rawString = typeof preferencesRaw === 'string' ? preferencesRaw : JSON.stringify(preferencesRaw);
        preferences = [rawString.substring(0, 100)];
      }

      // 3. Update Conversation metadata
      const conversation = await prisma.conversation.findFirst({
        where: {
          companyId,
          OR: [{ userId }, { customerId: userId }, { vendorId: userId }]
        },
        orderBy: { updatedAt: 'desc' }
      });

      if (conversation) {
        const metadata = conversation.metadata || {};
        metadata.summary = summary;
        metadata.preferences = Array.from(new Set([...(metadata.preferences || []), ...preferences])).slice(-10);
        metadata.lastPersonalizedAt = new Date().toISOString();

        await prisma.conversation.update({
          where: { id: conversation.id },
          data: { metadata }
        });
        logger.info(`✅ Personalization updated for ${userId}`);
      }
    } catch (err) {
      logger.error(`Failed background personalization: ${err.message}`);
    }
  }
}
