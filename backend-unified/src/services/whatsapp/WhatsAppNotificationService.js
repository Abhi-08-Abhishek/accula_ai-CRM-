// src/services/whatsapp/WhatsAppNotificationService.js
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { whatsAppMultiDeviceService } from "./WhatsAppMultiDeviceService.js";

const logger = createLogger("WhatsAppNotificationService");

/**
 * Service to handle outbound WhatsApp notifications with preference checking
 */
export class WhatsAppNotificationService {
    /**
     * Send a WhatsApp notification to a resolved recipient
     */
    async sendNotification({ companyId, userId, employeeId, vendorId, customerId, title, message, type, data }) {
        try {
            logger.info(`[WhatsApp-Outbound] 🚀 Starting delivery for Type: ${type} | Company: ${companyId}`);

            // 1. Resolve Recipient & Check Preferences
            let phone = null;
            let isWhatsAppEnabled = true;

            if (userId) {
                const user = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true } });
                phone = user?.phone;
            } else if (employeeId) {
                const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { phone: true, whatsappEnabled: true } });
                phone = employee?.phone;
                isWhatsAppEnabled = employee?.whatsappEnabled ?? true;
            } else if (vendorId) {
                const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { phone: true, whatsappEnabled: true } });
                phone = vendor?.phone;
                isWhatsAppEnabled = vendor?.whatsappEnabled ?? true;
            } else if (customerId) {
                const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { phone: true, whatsappEnabled: true } });
                phone = customer?.phone;
                isWhatsAppEnabled = customer?.whatsappEnabled ?? true;
            }

            if (!isWhatsAppEnabled) {
                logger.info(`[WhatsApp-Outbound] ⏭️ Skipped: Disabled for recipient (${type})`);
                return { success: false, reason: "DISABLED_BY_USER" };
            }

            if (!phone) {
                logger.warn(`[WhatsApp-Outbound] ⚠️ Skipped: No phone number found for recipient`);
                return { success: false, reason: "NO_PHONE" };
            }

            // 2. Resolve Multi-Device Session status
            const sessionStatus = await whatsAppMultiDeviceService.getStatus(companyId);

            const formattedMessage = `*${title}*\n\n${message}\n\n_Sent via Accula AI_`;

            if (sessionStatus === 'connected') {
                logger.info(`[WhatsApp-Outbound] 📤 Attempting send to ${phone}...`);

                // SUPPORT FOR INTERACTIVE BUTTONS
                if (data?.buttons && Array.isArray(data.buttons)) {
                    await whatsAppMultiDeviceService.sendButtons(companyId, phone, formattedMessage, data.buttons, data.footer || '');
                } else {
                    await whatsAppMultiDeviceService.sendText(companyId, phone, formattedMessage);
                }

                logger.info(`[WhatsApp-Outbound] ✅ Delivered successfully to ${phone} | Type: ${type}`);
                return { success: true };
            } else {
                logger.warn(`[WhatsApp-Outbound] ❌ Skipped: Multi-Device not connected for ${companyId} (Status: ${sessionStatus})`);
                return { success: false, reason: "WHATSAPP_DISCONNECTED" };
            }

        } catch (error) {
            logger.error(`[WhatsApp-Outbound] 💥 CRITICAL FAILURE: ${error.message}`, { stack: error.stack });
            return { success: false, error: error.message };
        }
    }
}

export const whatsAppNotificationService = new WhatsAppNotificationService();
export default whatsAppNotificationService;
