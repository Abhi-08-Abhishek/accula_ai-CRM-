// src/services/reminder/DemandLetterService.js
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { reminderAIService } from "./ReminderAIService.js";
import { sendEmailReminder } from "./callService.js";

const logger = createLogger("DemandLetterService");

/**
 * Service for generating Formal Demand Letters
 * Final escalation step before legal proceedings
 */
export class DemandLetterService {
    /**
     * Generate and send a formal notice
     */
    async sendFormalNotice(invoiceId, companyId) {
        try {
            const invoice = await prisma.invoice.findFirst({
                where: { id: invoiceId, companyId },
                include: { customer: true, company: true, items: true }
            });

            if (!invoice) return { success: false, message: "Invoice not found" };

            // 1. Generate Formal AI Content
            const aiContent = await reminderAIService.generateReminderContent({
                invoice,
                customer: invoice.customer,
                company: invoice.company,
                tone: 'urgent',
                channel: 'email'
            });

            const body = aiContent?.body || `This is a formal demand for payment of invoice ${invoice.invoiceNumber}.`;
            const subject = `FORMAL NOTICE: OVERDUE ACCOUNT - ${invoice.invoiceNumber}`;

            // 2. Wrap in Legal Template
            const html = this._generateFormalHTML(invoice, body);

            // 3. Send via high-priority email
            const emailResult = await sendEmailReminder({
                email: invoice.customer?.email || invoice.customerEmail,
                subject,
                html
            });

            // 4. Log the legal escalation
            await prisma.reminderLog.create({
                data: {
                    invoiceId: invoice.id,
                    channel: 'email',
                    status: emailResult.success ? 'success' : 'failed',
                    response: { ...emailResult, legalEscalation: true },
                    attemptedAt: new Date()
                }
            });

            return {
                success: emailResult.success,
                message: emailResult.success ? "Formal notice sent successfully" : "Failed to send formal notice"
            };

        } catch (err) {
            logger.error("sendFormalNotice error:", err.message);
            return { success: false, message: err.message };
        }
    }

    _generateFormalHTML(invoice, body) {
        const company = invoice.company;
        const customer = invoice.customer;
        const date = new Date().toLocaleDateString();

        return `
        <div style="font-family: 'Times New Roman', serif; max-width: 800px; margin: 40px auto; padding: 40px; border: 1px solid #000; color: #000; line-height: 1.6;">
            <div style="text-align: right; margin-bottom: 20px;">
                <strong>${company.name}</strong><br>
                ${company.address || ''}<br>
                ${company.city || ''}, ${company.state || ''} ${company.pincode || ''}
            </div>
            
            <div style="margin-bottom: 20px;">
                Date: ${date}
            </div>
            
            <div style="margin-bottom: 30px;">
                <strong>TO:</strong><br>
                ${customer.name}<br>
                ${customer.address || ''}<br>
                ${customer.city || ''}, ${customer.state || ''} ${customer.pincode || ''}
            </div>
            
            <div style="text-align: center; margin-bottom: 30px;">
                <h2 style="text-decoration: underline; margin-bottom: 5px;">FORMAL LETTER OF DEMAND</h2>
                <strong>RE: INVOICE ${invoice.invoiceNumber}</strong>
            </div>
            
            <div style="margin-bottom: 30px; text-align: justify;">
                ${body.replace(/\n/g, '<br>')}
            </div>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
                <thead>
                    <tr style="border-bottom: 2px solid #000;">
                        <th style="text-align: left; padding: 8px;">Description</th>
                        <th style="text-align: right; padding: 8px;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="padding: 8px;">Principal Outstanding for Invoice ${invoice.invoiceNumber}</td>
                        <td style="text-align: right; padding: 8px;">₹${(invoice.totalAmount || 0).toLocaleString('en-IN')}</td>
                    </tr>
                    <tr style="border-top: 1px solid #000; font-weight: bold;">
                        <td style="padding: 8px;">TOTAL DUE IMMEDIATELY</td>
                        <td style="text-align: right; padding: 8px;">₹${(invoice.totalAmount || 0).toLocaleString('en-IN')}</td>
                    </tr>
                </tbody>
            </table>
            
            <p style="margin-bottom: 30px;">
                Payment should be made immediately via our secure portal: <br>
                <a href="${process.env.FRONTEND_URL}/portal/pay/${invoice.id}">${process.env.FRONTEND_URL}/portal/pay/${invoice.id}</a>
            </p>
            
            <p style="margin-bottom: 40px;">
                Failure to settle this account within 7 days may result in this matter being referred to legal counsel or a third-party collections agency, which may affect your credit rating.
            </p>
            
            <div style="margin-top: 50px;">
                Yours sincerely,<br><br><br>
                <strong>Accounts Department</strong><br>
                ${company.name}
            </div>
        </div>
        `;
    }
}

export const demandLetterService = new DemandLetterService();
