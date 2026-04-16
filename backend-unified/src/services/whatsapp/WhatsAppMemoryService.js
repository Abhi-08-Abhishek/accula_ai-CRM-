import { ConversationManager } from '../chatbot/ConversationManager.js';
import { createLogger } from '../../common/middleware/logger.js';
import prisma from '../../utils/prisma.js';

const logger = createLogger('whatsapp-memory-service');
const conversationManager = new ConversationManager();

export class WhatsAppMemoryService {
    /**
     * Get recent conversation history for a specific WhatsApp sender
     */
    async getHistory(phone, companyId = null, limit = 10, identity = {}) {
        try {
            // 1. Resolve companyId if not provided (fallback to last active context)
            if (!companyId) {
                const context = await prisma.whatsAppContext.findUnique({ where: { phone } });
                companyId = context?.companyId;
            }

            if (!companyId) {
                logger.warn(`No companyId resolved for WhatsApp history: ${phone}`);
                return [];
            }

            // 2. Map identity to search filters
            const { entityType, entityId } = identity;
            const filters = {
                userId: entityType === 'employee' ? entityId : null,
                customerId: entityType === 'customer' ? entityId : null,
                vendorId: entityType === 'vendor' ? entityId : null
            };

            // 3. Use unified ConversationManager to get history
            return await conversationManager.getConversationHistory(companyId, filters.userId, limit, filters);
        } catch (error) {
            logger.error(`History retrieval failed for ${phone}: ${error.message}`);
            return [];
        }
    }

    /**
     * Save a new interaction to the history
     */
    async saveInteraction(phone, role, content, identity = {}) {
        try {
            const { companyId, entityType, entityId } = identity;

            if (!companyId) {
                logger.warn(`Cannot save interaction: missing companyId for ${phone}`);
                return;
            }

            const filters = {
                userId: entityType === 'employee' ? entityId : null,
                customerId: entityType === 'customer' ? entityId : null,
                vendorId: entityType === 'vendor' ? entityId : null
            };

            // Use unified ConversationManager to save message
            await conversationManager.saveMessage({
                companyId,
                ...filters,
                role,
                content,
                metadata: { platform: 'whatsapp', from: phone }
            });
        } catch (error) {
            logger.error(`Failed to save interaction for ${phone}: ${error.message}`);
        }
    }
}

export const whatsAppMemoryService = new WhatsAppMemoryService();
export default whatsAppMemoryService;
