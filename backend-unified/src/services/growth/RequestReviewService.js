import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import transporter from '../../config/admin/email.js'; // Assuming standard transporter
import { aiInsightsService } from '../gst-ai/aiInsightsService.js';

const logger = createLogger('RequestReviewService');

export class RequestReviewService {
    /**
     * Attempt to request a review from a happy customer
     * @param {Object} params
     * @param {string} params.companyId
     * @param {string} params.customerId
     * @param {string} params.invoiceId
     */
    async requestReview({ companyId, customerId, invoiceId }) {
        try {
            // 1. Check Company Settings
            // In a real SaaS, we'd check if the company has enabled "Auto-Review Requests"
            // For now, we assume enabled by default for this feature rollout.

            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { name: true, email: true }
            });

            const customer = await prisma.customer.findUnique({
                where: { id: customerId },
                select: { name: true, email: true }
            });

            if (!company || !customer || !customer.email) {
                logger.warn(`Skipping review request: Missing company or customer email. Company: ${companyId}, Customer: ${customerId}`);
                return;
            }

            // 2. Rate Limiting (The "Don't Be Annoying" Rule)
            // Check if we asked this customer in the last 60 days
            const lastRequest = await prisma.notification.findFirst({
                where: {
                    companyId,
                    referenceId: customerId, // We'll use customerId as reference for Rate Limiting checks
                    type: 'REVIEW_REQUEST',
                    createdAt: {
                        gte: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) // 60 days ago
                    }
                }
            });

            if (lastRequest) {
                logger.info(`Skipping review request for ${customer.email}: Recently requested on ${lastRequest.createdAt.toISOString()}`);
                return;
            }

            // 3. AI Narration (Phase 10 Cleanup)
            let aiNarration = null;
            if (aiInsightsService.enabled) {
                aiNarration = await aiInsightsService.narrateEvent(
                    companyId,
                    'CUSTOMER_REVIEW_REQUEST',
                    {
                        customerName: customer.name,
                        companyName: company.name
                    },
                    "You are a friendly Customer Success manager. Be warm and appreciative."
                );
            }

            const subject = aiNarration?.title || `You're awesome! (Quick question)`;
            const reviewLink = "https://search.google.com/local/writereview";

            const emailHtml = `
            <div style="font-family: system-ui, sans-serif; max-width: 500px; margin: 0 auto; color: #333;">
                <h2 style="color: #4F46E5;">Thank You! 🌟</h2>
                <p>Hi ${customer.name},</p>
                
                <div style="background: #F9FAFB; border-left: 4px solid #FBBF24; padding: 16px; margin: 20px 0; border-radius: 4px;">
                    <p style="margin: 0; font-style: italic;">"${aiNarration?.message || `Thanks for your recent payment to <strong>${company.name}</strong>. We truly appreciate customers like you who pay on time.`}"</p>
                </div>

                <p>If you're happy with our service, would you mind taking 30 seconds to leave us a quick review? It helps us grow and serve you better.</p>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${reviewLink}" style="background-color: #FBBF24; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                        ⭐⭐⭐⭐⭐ Leave a Review
                    </a>
                </div>

                <p style="font-size: 12px; color: #666;">Not ready to review? No problem. We appreciate you anyway!</p>
            </div>
            `;

            await transporter.sendMail({
                from: `"${company.name}" <${process.env.EMAIL_FROM || 'noreply@accula.in'}>`,
                to: customer.email,
                subject,
                html: emailHtml
            });

            // 4. Log the Request (for Rate Limiting)
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'REVIEW_REQUEST', // Custom type or reuse 'SYSTEM'
                    category: 'GENERAL',
                    title: 'Review Requested',
                    message: `Review request sent to ${customer.name}`,
                    referenceType: 'CUSTOMER',
                    referenceId: customerId,
                    inAppDelivered: false, // Internal tracking only
                    isRead: true
                }
            });

            logger.info(`Review request sent to ${customer.email} for Company ${company.name}`);

        } catch (error) {
            logger.error(`Failed to send review request: ${error.message}`);
            // Don't throw - this is a side effect, shouldn't break the payment flow
        }
    }
}

export default new RequestReviewService();
