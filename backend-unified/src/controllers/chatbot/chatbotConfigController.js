import { ChatbotConfigService, getChatbotConfigService } from "../../services/chatbot/ChatbotConfigService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("chatbot-config-controller");
const configService = getChatbotConfigService();

/**
 * Get chatbot configuration for the company
 */
export const getChatbotConfig = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const config = await configService.getConfig(companyId);

        res.status(200).json({
            success: true,
            data: config
        });
    } catch (error) {
        logger.error(`Error in getChatbotConfig: ${error.message}`);
        res.status(500).json({
            success: false,
            message: "Failed to fetch chatbot configuration",
            error: error.message
        });
    }
};

/**
 * Update chatbot configuration
 */
export const updateChatbotConfig = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const updates = req.body;

        // Security: Prevent updating companyId via body
        delete updates.companyId;

        const updatedConfig = await configService.updateConfig(companyId, updates);

        res.status(200).json({
            success: true,
            message: "Chatbot configuration updated successfully",
            data: updatedConfig
        });
    } catch (error) {
        logger.error(`Error in updateChatbotConfig: ${error.message}`);
        res.status(500).json({
            success: false,
            message: "Failed to update chatbot configuration",
            error: error.message
        });
    }
};
