import express from "express";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";

// Import UNIFIED chatbot controller (Single LLM Architecture with Streaming & Functions)
import {
  unifiedSmartChatbot,
  streamChatbot,
  executeFunction,
  getAvailableFunctions,
  getSmartSuggestions,
  getConversationHistory,
  clearConversationHistory,
  getChatbotAnalytics,
  getChatbotHealth,
  addKnowledge,
  getKnowledgeList,
  deleteKnowledge
} from "../../controllers/chatbot/UnifiedChatbotController.js";
import { getChatbotConfig, updateChatbotConfig } from "../../controllers/chatbot/chatbotConfigController.js";

// Import rate limiting middleware
import { SecurityService } from "../../services/chatbot/SecurityService.js";
import { requireService } from "../../common/middleware/subscriptionMiddleware.js";

const securityService = new SecurityService();

const router = express.Router();

// 🔹 Health check (no auth required for monitoring - MUST be before auth middleware)
router.get("/health", getChatbotHealth);

// Apply auth middleware to all other routes
router.use(unifiedAuth);

// 🔹 Chatbot Configuration
router.get("/config", getChatbotConfig);
router.put("/config", updateChatbotConfig);

// 🔹 Get smart suggestions (AI-powered question recommendations)
router.get("/suggestions", getSmartSuggestions);

// 🔹 Get predefined questions (backward compatibility)
router.get("/questions", getSmartSuggestions);

// 🔹 Ask chatbot a question (UNIFIED SINGLE-LLM)
router.post("/", requireService("chatbot-service"), securityService.rateLimitMiddleware.bind(securityService), async (req, res) => {
  try {
    await unifiedSmartChatbot(req, res);
  } catch (error) {
    console.error("Chatbot route error:", error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: "Internal server error",
        code: "CHATBOT_ERROR",
        suggestion: "Please try again later."
      });
    }
  }
});

// 🔹 Streaming endpoint (Server-Sent Events)
router.post("/stream", requireService("chatbot-service"), securityService.rateLimitMiddleware.bind(securityService), streamChatbot);

// 🔹 Function calling endpoints
router.get("/functions", getAvailableFunctions);
router.post("/functions/execute", requireService("chatbot-service"), executeFunction);

// 🔹 Conversation history
router.get("/history", getConversationHistory);
router.delete("/history", clearConversationHistory);

// 🔹 Analytics
router.get("/analytics", getChatbotAnalytics);

// 🔹 Knowledge Base (RAG)
router.get("/knowledge", getKnowledgeList);
router.post("/knowledge", addKnowledge);
router.delete("/knowledge/:id", deleteKnowledge);

export default router;
