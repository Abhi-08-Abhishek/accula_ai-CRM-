// src/services/AnalyticsService.js
import prisma from "../../utils/prisma.js";

export class AnalyticsService {
  constructor() {
    this.sessionTimeout = 30 * 60 * 1000; // 30 minutes
  }

  async trackQuestion(companyId, userId, question, intents, response, success = true) {
    try {
      // Save to analytics database
      // Since we don't have a separate analytics table, we'll enhance the chat_memory table
      // by storing additional metadata in the answer field as JSON
      const metadata = {
        intents,
        success,
        timestamp: new Date().toISOString(),
        type: 'interaction'
      };

      await prisma.chatMemory.create({
        data: {
          companyId,
          userId,
          question,
          answer: typeof response === 'string'
            ? response
            : JSON.stringify({
              response,
              metadata
            })
        }
      });
    } catch (error) {
      console.warn("Failed to track question:", error.message);
    }
  }

  async getRecentInteractions(companyId, userId, limit = 20) {
    try {
      const interactions = await prisma.chatMemory.findMany({
        where: {
          companyId,
          userId
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: limit
      });

      return interactions.map(interaction => ({
        question: interaction.question,
        answer: interaction.answer,
        timestamp: interaction.createdAt
      }));
    } catch (error) {
      console.warn("Failed to fetch recent interactions:", error.message);
      return [];
    }
  }

  async getPopularIntents(companyId, days = 30) {
    try {
      // Since we don't have a separate intent tracking table,
      // we'll parse recent interactions to extract intent patterns
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const recentInteractions = await prisma.chatMemory.findMany({
        where: {
          companyId,
          createdAt: {
            gte: startDate
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 100 // Limit to recent 100 interactions
      });

      recentInteractions.forEach(interaction => {
        let intent = 'general';

        try {
          // Attempt to parse metadata from the answer field
          const answerData = JSON.parse(interaction.answer);
          if (answerData.metadata && answerData.metadata.intents && answerData.metadata.intents.length > 0) {
            intent = answerData.metadata.intents[0];
          }
        } catch (e) {
          // If not JSON or missing metadata, use basic keyword fallback for legacy data
          const question = interaction.question.toLowerCase();
          if (question.includes('income')) intent = 'income';
          else if (question.includes('expense')) intent = 'expense';
          else if (question.includes('invoice')) intent = 'invoice';
          else if (question.includes('forecast')) intent = 'forecast';
        }

        intentCounts[intent] = (intentCounts[intent] || 0) + 1;
      });

      // Convert to array and sort by count
      const sortedIntents = Object.entries(intentCounts)
        .map(([intent, count]) => ({ intent, count }))
        .sort((a, b) => b.count - a.count);

      return sortedIntents;
    } catch (error) {
      console.warn("Failed to analyze popular intents:", error.message);
      return [];
    }
  }

  async getUsageStats(companyId, userId, days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const [totalInteractions, recentInteractions, popularIntents] = await Promise.all([
        // Total interactions
        prisma.chatMemory.count({
          where: {
            companyId,
            userId,
            createdAt: {
              gte: startDate
            }
          }
        }),

        // Recent interactions
        this.getRecentInteractions(companyId, userId, 10),

        // Popular intents
        this.getPopularIntents(companyId, days)
      ]);

      return {
        totalInteractions,
        recentInteractions,
        popularIntents: popularIntents.slice(0, 5) // Top 5
      };
    } catch (error) {
      console.warn("Failed to fetch usage stats:", error.message);
      return {
        totalInteractions: 0,
        recentInteractions: [],
        popularIntents: []
      };
    }
  }

  async logError(companyId, userId, question, error) {
    try {
      await prisma.chatMemory.create({
        data: {
          companyId,
          userId,
          question: `ERROR: ${question}`,
          answer: `Error: ${error.message}\nStack: ${error.stack || 'No stack trace'}`
        }
      });
    } catch (error) {
      console.warn("Failed to log error:", error.message);
    }
  }
}
