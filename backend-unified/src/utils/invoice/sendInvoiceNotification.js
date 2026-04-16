import { sendInvoiceEmail } from "./email.js";
import { sendInvoiceWhatsApp } from "./whatsapp.js";
import { generateDownloadUrl } from "./s3Upload.js";
import { getPresignedUrl } from "../media/mediaUploadService.js";
import { createLogger } from "../../common/middleware/logger.js";
import axios from "axios";
import fs from "fs";
import path from "path";
import os from "os";

const logger = createLogger("invoiceNotification");

/**
 * Send invoice notification via Email AND/OR WhatsApp
 * @param {Object} invoice - Invoice data
 * @param {string} channels - 'email', 'whatsapp', or 'both'
 */
export const sendInvoiceNotification = async (invoice, channels = 'both') => {
  const toEmail = invoice.customer?.email;
  const toPhone = invoice.customer?.phone;
  const pdfUrl = invoice.pdfUrl;
  const appUrl = process.env.APP_URL;

  const results = {
    email: { sent: false, error: null },
    whatsapp: { sent: false, error: null }
  };

  const shouldSendEmail = channels === 'email' || channels === 'both';
  const shouldSendWhatsApp = channels === 'whatsapp' || channels === 'both';

  // Generate presigned URL for company logo (7 days expiry for email longevity)
  if (shouldSendEmail && invoice.company?.logoUrl) {
    try {
      invoice.company.logoUrl = await getPresignedUrl(invoice.company.logoUrl, 604800); // 7 days
    } catch (error) {
      logger.warn(`Failed to generate presigned URL for company logo: ${error.message}`);
    }
  }

  // Assume S3 unless it explicitly starts with a local path prefix
  const isCloudUrl = pdfUrl && !pdfUrl.startsWith('/invoices/');

  // SEND EMAIL
  if (shouldSendEmail && toEmail) {
    let filePath;
    try {
      if (isCloudUrl) {
        const presignedUrl = await generateDownloadUrl(pdfUrl, 600);
        const response = await axios.get(presignedUrl, { responseType: 'arraybuffer' });

        const tempDir = os.tmpdir();
        filePath = path.join(tempDir, `invoice-${invoice.invoiceNumber}.pdf`);
        fs.writeFileSync(filePath, Buffer.from(response.data));
      } else if (pdfUrl) {
        throw new Error("Local invoice files are no longer supported. Please use cloud storage.");
      } else {
        throw new Error("Invoice PDF is missing. Cannot send email.");
      }

      await sendInvoiceEmail(toEmail, invoice, filePath);
      results.email.sent = true;
      logger.info(`Email sent to ${toEmail} for invoice ${invoice.invoiceNumber}`);

      if (isCloudUrl && filePath) {
        try { fs.unlinkSync(filePath); } catch (e) { }
      }
    } catch (emailErr) {
      logger.error(`Email failed for invoice ${invoice.invoiceNumber}:`, emailErr.message);
      results.email.error = emailErr.message;
    }
  }

  // SEND WHATSAPP
  if (shouldSendWhatsApp && toPhone) {
    try {
      let messageUrl;
      if (isCloudUrl) {
        messageUrl = await generateDownloadUrl(pdfUrl, 86400);
      } else if (pdfUrl) {
        messageUrl = `${appUrl}${pdfUrl}`;
      } else {
        throw new Error("Invoice PDF is missing. Cannot send WhatsApp.");
      }

      const whatsappResult = await sendInvoiceWhatsApp(invoice.companyId || invoice.company?.id, toPhone, invoice.invoiceNumber, messageUrl, invoice.status);
      if (whatsappResult) {
        results.whatsapp.sent = true;
        logger.info(`WhatsApp sent to ${toPhone} for invoice ${invoice.invoiceNumber}`);
      }
    } catch (whatsappErr) {
      logger.error(`WhatsApp failed for invoice ${invoice.invoiceNumber}:`, whatsappErr.message);
      results.whatsapp.error = whatsappErr.message;
    }
  }

  // SUMMARY
  logger.info(`Invoice ${invoice.invoiceNumber} notification result: email=${results.email.sent}, whatsapp=${results.whatsapp.sent}`);

  return results.email.sent || results.whatsapp.sent;
};
