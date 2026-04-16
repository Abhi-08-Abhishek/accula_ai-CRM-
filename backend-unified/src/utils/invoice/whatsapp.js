import { whatsAppMultiDeviceService } from "../../services/whatsapp/WhatsAppMultiDeviceService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("whatsapp-invoice-util");

/**
 * Send WhatsApp message using Multi-Device service
 * @param {string} companyId - Company ID for session routing
 * @param {string} toNumber - Recipient phone number
 * @param {string} invoiceNumber - Invoice number for the message
 * @param {string} pdfUrl - Public link to the invoice PDF
 */
export const sendInvoiceWhatsApp = async (companyId, toNumber, invoiceNumber, pdfUrl, status = 'Unpaid') => {
  if (!companyId) {
    logger.error("❌ Missing companyId. Cannot send Multi-Device WhatsApp.");
    return null;
  }

  if (!toNumber) {
    logger.warn(`No phone number. Skipping invoice ${invoiceNumber}`);
    return null;
  }

  try {
    const documentType = status === 'Proforma' ? 'Pro-forma Invoice' : 'Invoice';
    const formattedMessage = `*${documentType} Ready: ${invoiceNumber}*\n\nYour ${documentType.toLowerCase()} is ready for viewing. You can download it here:\n${pdfUrl}\n\n_Sent via Accula AI_`;

    await whatsAppMultiDeviceService.sendText(companyId, toNumber, formattedMessage);

    logger.info(`✅ WhatsApp sent to ${toNumber} for invoice ${invoiceNumber} (Company: ${companyId})`);
    return { success: true };
  } catch (err) {
    logger.error(`❌ WhatsApp failed for invoice ${invoiceNumber}:`, err.message);
    return null;
  }
};
