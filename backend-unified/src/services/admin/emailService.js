import transporter from '../../config/admin/email.js';
import config from '../../config/admin/index.js';
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("email-service");
import { aiInsightsService } from '../gst-ai/aiInsightsService.js';
import { formatCurrency, formatDate, daysRemaining } from '../../utils/admin/helpers.js';
import { getPresignedUrl } from '../../utils/media/mediaUploadService.js';

/**
 * Email Service for subscription notifications
 */
class EmailService {
  /**
   * Generate branded email wrapper with company logo
   */
  async generateEmailWrapper(company, content) {
    const companyLogo = company.logoUrl ? await getPresignedUrl(company.logoUrl, 604800).catch(() => null) : null;
    const primaryColor = company.primaryColor || '#4F46E5';

    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.07);">
        ${companyLogo ? `
        <div style="background: linear-gradient(135deg, ${primaryColor} 0%, ${primaryColor}dd 100%); padding: 20px 24px; text-align: center;">
          <img src="${companyLogo}" alt="${company.name}" style="height: 40px; width: auto; object-fit: contain;" />
        </div>
        ` : ''}
        <div style="padding: 32px 24px;">
          ${content}
        </div>
        <div style="background: #f9fafb; padding: 20px 24px; text-align: center; border-top: 1px solid #e5e7eb;">
          <p style="font-size: 11px; color: #9ca3af; margin: 0;">© ${new Date().getFullYear()} ${company.name}. All rights reserved.</p>
        </div>
      </div>
    `;
  }

  /**
   * Send trial started email
   */
  async sendTrialStartedEmail(user, company, subscription) {
    const trialDays = daysRemaining(subscription.trialEnd);

    // AI Narration (Phase 10 Cleanup)
    let aiNarration = null;
    if (aiInsightsService.enabled) {
      aiNarration = await aiInsightsService.narrateEvent(
        company.id,
        'TRIAL_STARTED',
        { userName: user.name, companyName: company.name, trialDays },
        "You are a welcoming onboarding assistant. Be excited and helpful."
      );
    }

    const subject = aiNarration?.title || '🎉 Welcome to Accula AI - Your Free Trial Has Started!';

    // Generate presigned URL for company logo
    const companyLogo = company.logoUrl ? await getPresignedUrl(company.logoUrl, 604800).catch(() => null) : null;
    const primaryColor = company.primaryColor || '#4F46E5';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.07);">
        <!-- Header with Company Branding -->
        <div style="background: linear-gradient(135deg, ${primaryColor} 0%, ${primaryColor}dd 100%); color: white; padding: 30px 24px; text-align: center;">
          ${companyLogo ? `<img src="${companyLogo}" alt="${company.name}" style="height: 40px; width: auto; object-fit: contain; margin-bottom: 12px;" />` : ''}
          <h2 style="margin: 0; font-size: 24px;">Welcome to ${company.appName || 'Accula AI'}!</h2>
        </div>
        
        <div style="padding: 32px 24px;">
          <p style="font-size: 16px; color: #374151; margin: 0 0 20px;">Hi <strong>${user.name || 'there'}</strong>,</p>
          
          <div style="background: #F9FAFB; border-left: 4px solid ${primaryColor}; padding: 16px; margin-bottom: 20px; border-radius: 4px;">
            <p style="margin: 0; color: #374151; font-style: italic;">"${aiNarration?.message || `Your <strong>${trialDays}-day free trial</strong> has started for <strong>${company.name}</strong>.`}"</p>
          </div>

          <p style="font-size: 14px; color: #6b7280; margin: 16px 0;">During your trial, you'll have full access to all features:</p>
          <ul style="color: #374151; line-height: 1.8;">
            <li>✅ Unlimited invoices</li>
            <li>✅ Customer management</li>
            <li>✅ Financial reports</li>
            <li>✅ AI-powered chatbot</li>
            <li>✅ And much more!</li>
          </ul>
          <p style="font-size: 14px; color: #6b7280;">Your trial ends on <strong>${formatDate(subscription.trialEnd)}</strong>.</p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${config.frontendUrl}/subscription" style="background: ${primaryColor}; color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 600;">Get Started</a>
          </div>
          <p style="font-size: 13px; color: #6b7280; margin: 24px 0 0;">Best regards,<br><strong style="color: #111827;">The ${company.appName || 'Accula AI'} Team</strong></p>
        </div>
        
        <div style="background: #f9fafb; padding: 20px 24px; text-align: center; border-top: 1px solid #e5e7eb;">
          <p style="font-size: 11px; color: #9ca3af; margin: 0;">© ${new Date().getFullYear()} ${company.name}. All rights reserved.</p>
        </div>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send trial ending reminder
   */
  async sendTrialEndingEmail(user, company, subscription, daysLeft) {
    let aiNarration = null;
    if (aiInsightsService.enabled) {
      aiNarration = await aiInsightsService.narrateEvent(
        company.id,
        'TRIAL_ENDING',
        { userName: user.name, daysLeft },
        "You are a helpful business assistant. Be encouraging and direct."
      );
    }

    const subject = aiNarration?.title || `⏰ Your Accula AI trial ends in ${daysLeft} day${daysLeft > 1 ? 's' : ''}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Your Trial is Ending Soon</h2>
        <p>Hi ${user.name || 'there'},</p>
        
        <div style="background: #FFFBEB; border-left: 4px solid #F59E0B; padding: 16px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #374151; font-style: italic;">"${aiNarration?.message || `Your free trial for <strong>${company.name}</strong> will end in <strong>${daysLeft} day${daysLeft > 1 ? 's' : ''}</strong>.`}"</p>
        </div>

        <p>Don't lose access to your data and features! Upgrade now to continue using Accula AI.</p>
        <div style="background: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin-top: 0;">Annual Plan - ₹2,000/year</h3>
          <p>Full access to all features for one year</p>
        </div>
        <p><a href="${config.frontendUrl}/subscription/upgrade" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Upgrade Now</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send trial expired email
   */
  async sendTrialExpiredEmail(user, company) {
    const subject = '❌ Your Accula AI Trial Has Expired';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Your Trial Has Ended</h2>
        <p>Hi ${user.name || 'there'},</p>
        <p>Your free trial for <strong>${company.name}</strong> has expired.</p>
        <p>To continue using Accula AI and access your data, please upgrade to a paid plan.</p>
        <div style="background: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin-top: 0;">Annual Plan - ₹2,000/year</h3>
          <p>✅ Unlimited invoices<br>✅ Full feature access<br>✅ Priority support</p>
        </div>
        <p><a href="${config.frontendUrl}/subscription/upgrade" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Upgrade Now</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send subscription activated email
   */
  async sendSubscriptionActivatedEmail(user, company, subscription) {
    const plan = subscription.plan;

    let aiNarration = null;
    if (aiInsightsService.enabled) {
      aiNarration = await aiInsightsService.narrateEvent(
        company.id,
        'SUBSCRIPTION_ACTIVATED',
        { userName: user.name, planName: plan.displayName },
        "You are a professional and appreciative customer success manager."
      );
    }

    const subject = aiNarration?.title || '✅ Your Accula AI Subscription is Active!';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Subscription Activated!</h2>
        <p>Hi ${user.name || 'there'},</p>
        
        <div style="background: #EFF6FF; border-left: 4px solid #3B82F6; padding: 16px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #374151; font-style: italic;">"${aiNarration?.message || `Thank you for subscribing to Accula AI! Your <strong>${plan.displayName}</strong> is now active.`}"</p>
        </div>

        <div style="background: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Plan:</strong> ${plan.displayName}</p>
          <p><strong>Amount:</strong> ${formatCurrency(plan.price)}</p>
          <p><strong>Billing Cycle:</strong> ${plan.billingCycle}</p>
          <p><strong>Next Renewal:</strong> ${formatDate(subscription.currentPeriodEnd)}</p>
        </div>
        <p><a href="${config.frontendUrl}/subscription" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Subscription</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send renewal reminder
   */
  async sendRenewalReminderEmail(user, company, subscription, daysLeft) {
    const subject = `🔔 Your Accula AI subscription renews in ${daysLeft} day${daysLeft > 1 ? 's' : ''}`;
    const plan = subscription.plan;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Subscription Renewal Reminder</h2>
        <p>Hi ${user.name || 'there'},</p>
        <p>Your <strong>${plan.displayName}</strong> subscription for <strong>${company.name}</strong> will renew in <strong>${daysLeft} day${daysLeft > 1 ? 's' : ''}</strong>.</p>
        <div style="background: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Renewal Date:</strong> ${formatDate(subscription.currentPeriodEnd)}</p>
          <p><strong>Amount:</strong> ${formatCurrency(plan.price)}</p>
        </div>
        <p>Your subscription will automatically renew. No action needed!</p>
        <p><a href="${config.frontendUrl}/subscription" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Manage Subscription</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send payment failed email
   */
  async sendPaymentFailedEmail(user, company, invoice) {
    let aiNarration = null;
    if (aiInsightsService.enabled) {
      aiNarration = await aiInsightsService.narrateEvent(
        company.id,
        'PAYMENT_FAILED',
        { userName: user.name, amount: invoice.totalAmount, invoiceNumber: invoice.invoiceNumber },
        "You are a professional financial assistant. Be direct but polite."
      );
    }

    const subject = aiNarration?.title || '❌ Payment Failed - Action Required';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Payment Failed</h2>
        <p>Hi ${user.name || 'there'},</p>
        
        <div style="background: #FEF2F2; border-left: 4px solid #EF4444; padding: 16px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #374151; font-style: italic;">"${aiNarration?.message || `We were unable to process your payment for <strong>${company.name}</strong>.`}"</p>
        </div>

        <div style="background: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Invoice:</strong> ${invoice.invoiceNumber}</p>
          <p><strong>Amount:</strong> ${formatCurrency(invoice.totalAmount)}</p>
          <p><strong>Due Date:</strong> ${formatDate(invoice.dueDate)}</p>
        </div>
        <p>Please update your payment method to avoid service interruption.</p>
        <p><a href="${config.frontendUrl}/subscription/billing" style="background: #EF4444; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Update Payment Method</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send subscription cancelled email
   */
  async sendSubscriptionCancelledEmail(user, company, subscription) {
    let aiNarration = null;
    if (aiInsightsService.enabled) {
      aiNarration = await aiInsightsService.narrateEvent(
        company.id,
        'SUBSCRIPTION_CANCELLED',
        { userName: user.name, expiryDate: formatDate(subscription.currentPeriodEnd) },
        "You are a professional and empathetic customer success manager."
      );
    }

    const subject = aiNarration?.title || 'Your Accula AI Subscription Has Been Cancelled';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Subscription Cancelled</h2>
        <p>Hi ${user.name || 'there'},</p>
        
        <div style="background: #F9FAFB; border-left: 4px solid #6B7280; padding: 16px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #374151; font-style: italic;">"${aiNarration?.message || `Your subscription for <strong>${company.name}</strong> has been cancelled.`}"</p>
        </div>

        <p>You will continue to have access until <strong>${formatDate(subscription.currentPeriodEnd)}</strong>.</p>
        <p>We're sorry to see you go! If you change your mind, you can reactivate your subscription anytime.</p>
        <p><a href="${config.frontendUrl}/subscription" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Reactivate Subscription</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send subscription expired email (after grace period)
   */
  async sendSubscriptionExpiredEmail(user, company, subscription) {
    const plan = subscription.plan;

    let aiNarration = null;
    if (aiInsightsService.enabled) {
      aiNarration = await aiInsightsService.narrateEvent(
        company.id,
        'SUBSCRIPTION_EXPIRED',
        { userName: user.name, planName: plan?.displayName },
        "You are a professional but firm business assistant."
      );
    }

    const subject = aiNarration?.title || '🚫 Your Accula AI Subscription Has Expired';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #EF4444;">Subscription Expired</h2>
        <p>Hi ${user.name || 'there'},</p>
        
        <div style="background: #FEF2F2; border-left: 4px solid #EF4444; padding: 16px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #374151; font-style: italic;">"${aiNarration?.message || `Unfortunately, your <strong>${plan?.displayName || 'subscription'}</strong> for <strong>${company.name}</strong> has expired.`}"</p>
        </div>

        <p>Don't worry - your data is safe and will be available once you resubscribe!</p>
        <p><a href="${config.frontendUrl}/subscription/upgrade" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Renew Subscription</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send payment overdue email (during grace period)
   */
  async sendPaymentOverdueEmail(user, company, subscription, daysOverdue) {
    const subject = `⚠️ Payment Overdue - ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} past due`;
    const plan = subscription.plan;
    const graceDaysLeft = 3 - daysOverdue;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #F59E0B;">Payment Overdue</h2>
        <p>Hi ${user.name || 'there'},</p>
        <p>Your <strong>${plan?.displayName || 'subscription'}</strong> payment for <strong>${company.name}</strong> is overdue by <strong>${daysOverdue} day${daysOverdue > 1 ? 's' : ''}</strong>.</p>
        <div style="background: #FFFBEB; border-left: 4px solid #F59E0B; padding: 20px; margin: 20px 0;">
          <p style="margin: 0;"><strong>⏳ Grace Period: ${graceDaysLeft > 0 ? `${graceDaysLeft} day${graceDaysLeft > 1 ? 's' : ''} remaining` : 'Expires today!'}</strong></p>
          <p style="margin: 10px 0 0 0;">Please complete your payment to avoid service interruption.</p>
        </div>
        <div style="background: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Plan:</strong> ${plan?.displayName || 'Standard'}</p>
          <p><strong>Amount Due:</strong> ${formatCurrency(plan?.price || 0)}</p>
          <p><strong>Due Since:</strong> ${formatDate(subscription.currentPeriodEnd)}</p>
        </div>
        <p><a href="${config.frontendUrl}/subscription/billing" style="background: #F59E0B; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Complete Payment</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send final renewal notice (on the day of expiry)
   */
  async sendRenewalDueNowEmail(user, company, subscription) {
    const subject = '🔔 Your Accula AI Subscription Renews Today!';
    const plan = subscription.plan;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Subscription Renews Today</h2>
        <p>Hi ${user.name || 'there'},</p>
        <p>Your <strong>${plan?.displayName || 'subscription'}</strong> for <strong>${company.name}</strong> renews today.</p>
        <div style="background: #EFF6FF; border-left: 4px solid #3B82F6; padding: 20px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Plan:</strong> ${plan?.displayName || 'Standard'}</p>
          <p style="margin: 10px 0 0 0;"><strong>Amount:</strong> ${formatCurrency(plan?.price || 0)}</p>
        </div>
        <p>Your subscription will automatically renew using your saved payment method. No action is required.</p>
        <p>If you'd like to make any changes to your subscription, please do so before the renewal is processed.</p>
        <p><a href="${config.frontendUrl}/subscription" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Manage Subscription</a></p>
        <p>Best regards,<br>The Accula AI Team</p>
      </div>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * Send email helper
   */
  async sendEmail(to, subject, html) {
    try {
      const info = await transporter.sendMail({
        from: config.email.from,
        to,
        subject,
        html,
      });

      logger.info(`Email sent: ${info.messageId}`);
      return info;
    } catch (error) {
      console.error('Email sending failed:', error);
      throw error;
    }
  }
}

export default new EmailService();
