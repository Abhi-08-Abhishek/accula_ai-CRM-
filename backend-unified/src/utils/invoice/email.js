import nodemailer from "nodemailer";
import { generateInvoiceEmailTemplate } from "./emailTemplate.js";
import { generateDownloadUrl } from "./s3Upload.js";
import path from "path";

export const sendInvoiceEmail = async (toEmail, invoice, localPdfPath) => {
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: Number(process.env.EMAIL_PORT) === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  // Generate a proper presigned URL for the PDF (valid for 7 days for email recipients)
  let invoiceUrl = "";
  if (invoice.pdfUrl) {
    try {
      // Check if it's an S3 key (not starting with http)
      if (!invoice.pdfUrl.startsWith("http")) {
        invoiceUrl = await generateDownloadUrl(invoice.pdfUrl, 604800); // 7 days
      } else {
        invoiceUrl = invoice.pdfUrl;
      }
    } catch (err) {
      console.error("Failed to generate presigned URL for email:", err.message);
      // Fallback to empty - the email will still have the PDF attached
      invoiceUrl = "";
    }
  }

  const html = generateInvoiceEmailTemplate(invoice, invoiceUrl);

  const attachments = [];
  if (localPdfPath) {
    attachments.push({
      filename: path.basename(localPdfPath),
      path: localPdfPath,
    });
  }

  await transporter.sendMail({
    from: `"Accula AI" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `${invoice.status === 'Proforma' ? 'Pro-forma Invoice' : 'Invoice'} ${invoice.invoiceNumber} from Accula AI`,
    html,
    attachments,
  });

  return true;
};
