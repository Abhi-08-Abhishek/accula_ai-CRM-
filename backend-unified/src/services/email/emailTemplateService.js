/**
 * Email Template Service
 * Handles configurable email templates with variable substitution
 * Supports company-specific customization (white-label)
 */

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { formatCurrency } from "../../utils/formatCurrency.js";

const logger = createLogger("EmailTemplateService");

// Default template configurations
const DEFAULT_TEMPLATES = {
    PO_SENT: {
        name: "Purchase Order Sent to Vendor",
        subject: "📋 Purchase Order {{po_number}} from {{company_name}}",
        variables: [
            "{{company_name}}", "{{company_email}}", "{{company_logo}}",
            "{{vendor_name}}", "{{vendor_email}}",
            "{{po_number}}", "{{po_date}}", "{{expected_date}}",
            "{{subtotal}}", "{{tax_amount}}", "{{total_amount}}",
            "{{items_html}}", "{{notes}}", "{{portal_link}}",
            "{{brand_color}}", "{{app_name}}"
        ]
    },
    PO_ACCEPTED: {
        name: "Purchase Order Accepted by Vendor",
        subject: "✅ PO {{po_number}} Accepted by {{vendor_name}}",
        variables: [
            "{{company_name}}", "{{vendor_name}}", "{{po_number}}",
            "{{accepted_at}}", "{{vendor_notes}}"
        ]
    },
    PO_DECLINED: {
        name: "Purchase Order Declined by Vendor",
        subject: "❌ PO {{po_number}} Declined by {{vendor_name}}",
        variables: [
            "{{company_name}}", "{{vendor_name}}", "{{po_number}}",
            "{{declined_at}}", "{{decline_reason}}"
        ]
    },
    INVOICE_SENT: {
        name: "Invoice Sent to Customer",
        subject: "Invoice {{invoice_number}} from {{company_name}}",
        variables: [
            "{{company_name}}", "{{customer_name}}", "{{invoice_number}}",
            "{{invoice_date}}", "{{due_date}}", "{{total_amount}}", "{{payment_link}}"
        ]
    },
    PAYMENT_RECEIVED: {
        name: "Payment Confirmation",
        subject: "✅ Payment Received - {{amount}}",
        variables: [
            "{{company_name}}", "{{customer_name}}", "{{invoice_number}}",
            "{{amount}}", "{{payment_date}}", "{{payment_method}}"
        ]
    },
    VENDOR_PAYMENT_SENT: {
        name: "Vendor Payment Notification",
        subject: "💰 Payment Sent - {{amount}}",
        variables: [
            "{{company_name}}", "{{vendor_name}}", "{{amount}}",
            "{{payment_date}}", "{{payment_method}}", "{{reference_number}}"
        ]
    }
};

class EmailTemplateService {
    /**
     * Get template by type for a company
     * Falls back to system default if no custom template exists
     */
    async getTemplate(companyId, templateType) {
        // Try to find company-specific template
        let template = await prisma.emailTemplate.findFirst({
            where: {
                companyId,
                type: templateType,
                isActive: true
            }
        });

        // If no custom template, use system default
        if (!template) {
            template = await this.getDefaultTemplate(companyId, templateType);
        }

        return template;
    }

    /**
     * Generate system default template
     */
    async getDefaultTemplate(companyId, templateType) {
        const config = DEFAULT_TEMPLATES[templateType];
        if (!config) {
            throw new Error(`Unknown template type: ${templateType}`);
        }

        // Get company branding
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: {
                name: true,
                primaryColor: true,
                appName: true,
                noreplyEmail: true,
                baseCurrency: true
            }
        });

        const brandColor = company?.primaryColor || "#4F46E5";
        const appName = company?.appName || "Accula";

        // Return system default template structure
        return {
            id: `default_${templateType}`,
            companyId,
            type: templateType,
            name: config.name,
            subject: config.subject,
            bodyHtml: this.getDefaultHtmlTemplate(templateType, brandColor, appName),
            availableVariables: config.variables,
            isDefault: true
        };
    }

    /**
     * Render template with variables
     */
    renderTemplate(template, variables) {
        let subject = template.subject;
        let bodyHtml = template.bodyHtml;
        let bodyText = template.bodyText || "";

        // Replace all variables
        for (const [key, value] of Object.entries(variables)) {
            const placeholder = `{{${key}}}`;
            const regex = new RegExp(placeholder.replace(/[{}]/g, "\\$&"), "g");
            subject = subject.replace(regex, value || "");
            bodyHtml = bodyHtml.replace(regex, value || "");
            bodyText = bodyText.replace(regex, value || "");
        }

        return { subject, bodyHtml, bodyText };
    }

    /**
     * Create or update company template
     */
    async upsertTemplate(companyId, templateType, data, userId) {
        const existing = await prisma.emailTemplate.findFirst({
            where: { companyId, type: templateType }
        });

        if (existing) {
            return prisma.emailTemplate.update({
                where: { id: existing.id },
                data: {
                    ...data,
                    updatedAt: new Date()
                }
            });
        }

        return prisma.emailTemplate.create({
            data: {
                companyId,
                type: templateType,
                name: data.name || DEFAULT_TEMPLATES[templateType]?.name,
                subject: data.subject,
                bodyHtml: data.bodyHtml,
                bodyText: data.bodyText,
                isActive: true,
                createdBy: userId,
                availableVariables: DEFAULT_TEMPLATES[templateType]?.variables || []
            }
        });
    }

    /**
     * List all templates for a company
     */
    async listTemplates(companyId) {
        const customTemplates = await prisma.emailTemplate.findMany({
            where: { companyId },
            orderBy: { type: "asc" }
        });

        // Add default templates that don't have custom versions
        const customTypes = customTemplates.map(t => t.type);
        const defaults = [];

        for (const type of Object.keys(DEFAULT_TEMPLATES)) {
            if (!customTypes.includes(type)) {
                defaults.push(await this.getDefaultTemplate(companyId, type));
            }
        }

        return [...customTemplates, ...defaults];
    }

    /**
     * Reset template to default
     */
    async resetToDefault(companyId, templateType) {
        await prisma.emailTemplate.deleteMany({
            where: { companyId, type: templateType }
        });
        return this.getDefaultTemplate(companyId, templateType);
    }

    /**
     * Get default HTML template for a type
     */
    getDefaultHtmlTemplate(templateType, brandColor, appName) {
        const baseStyle = `
            <style>
                .email-container { font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; background: #f9fafb; padding: 20px; }
                .email-card { background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
                .email-header { background: ${brandColor}; color: white; padding: 24px; }
                .email-body { padding: 24px; }
                .email-footer { background: #f9fafb; padding: 16px 24px; text-align: center; color: #6b7280; font-size: 12px; }
                .btn-primary { background: ${brandColor}; color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; }
            </style>
        `;

        switch (templateType) {
            case "PO_SENT":
                return `${baseStyle}
                    <div class="email-container">
                        <div class="email-card">
                            <div class="email-header">
                                <h1 style="margin: 0; font-size: 24px;">📋 New Purchase Order</h1>
                                <p style="margin: 8px 0 0 0; opacity: 0.9;">From {{company_name}}</p>
                            </div>
                            <div class="email-body">
                                <p>Dear {{vendor_name}},</p>
                                <p>You have received a new purchase order. Please review the details below:</p>
                                <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
                                    <p><strong>PO Number:</strong> {{po_number}}</p>
                                    <p><strong>Date:</strong> {{po_date}}</p>
                                    <p><strong>Total:</strong> {{total_amount}}</p>
                                </div>
                                {{items_html}}
                                <div style="text-align: center; margin-top: 32px;">
                                    <a href="{{portal_link}}" class="btn-primary">🔓 Access Vendor Portal</a>
                                </div>
                            </div>
                            <div class="email-footer">
                                <p>This email was sent by {{company_name}} via ${appName}</p>
                            </div>
                        </div>
                    </div>`;

            case "PAYMENT_RECEIVED":
                return `${baseStyle}
                    <div class="email-container">
                        <div class="email-card">
                            <div class="email-header">
                                <h1 style="margin: 0; font-size: 24px;">✅ Payment Received</h1>
                            </div>
                            <div class="email-body">
                                <p>Dear {{customer_name}},</p>
                                <p>We have received your payment of <strong>{{amount}}</strong>.</p>
                                <p><strong>Invoice:</strong> {{invoice_number}}</p>
                                <p><strong>Payment Date:</strong> {{payment_date}}</p>
                                <p>Thank you for your business!</p>
                            </div>
                            <div class="email-footer">
                                <p>Sent via ${appName}</p>
                            </div>
                        </div>
                    </div>`;

            default:
                return `${baseStyle}
                    <div class="email-container">
                        <div class="email-card">
                            <div class="email-body">
                                <p>{{content}}</p>
                            </div>
                        </div>
                    </div>`;
        }
    }
}

export const emailTemplateService = new EmailTemplateService();
export default emailTemplateService;
