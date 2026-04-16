// src/services/gst-ai/digestEmailTemplate.js
/**
 * Professional HTML Email Template for Daily Digest
 * Responsive design with business metrics and AI insights
 */

/**
 * Generate HTML email template for daily digest
 * @param {Object} digest - The daily digest data
 * @param {Object} user - User information
 * @param {Object} company - Company information
 * @returns {string} HTML email content
 */
export function generateDigestEmailHTML(digest, user, company) {
    const userName = user?.name || 'User';
    const companyName = company?.name || 'Your Business';
    const aiInsights = digest.summary?.aiInsights || {};
    const metrics = digest.summary?.metrics || {};

    // Determine mood colors
    const moodConfig = {
        excellent: { color: '#10B981', bg: '#D1FAE5', emoji: '🎉', text: 'Excellent' },
        good: { color: '#3B82F6', bg: '#DBEAFE', emoji: '✅', text: 'Good' },
        attention_needed: { color: '#F59E0B', bg: '#FEF3C7', emoji: '⚠️', text: 'Needs Attention' },
        urgent: { color: '#EF4444', bg: '#FEE2E2', emoji: '🔴', text: 'Urgent' }
    };
    const mood = moodConfig[aiInsights.mood] || moodConfig.good;

    // Format currency
    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount || 0);
    };

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Daily Digest - ${companyName}</title>
    <!--[if mso]>
    <noscript>
        <xml>
            <o:OfficeDocumentSettings>
                <o:PixelsPerInch>96</o:PixelsPerInch>
            </o:OfficeDocumentSettings>
        </xml>
    </noscript>
    <![endif]-->
</head>
<body style="margin: 0; padding: 0; background-color: #f4f5f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f4f5f7;">
        <tr>
            <td style="padding: 40px 20px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="600" style="margin: 0 auto; max-width: 600px;">
                    
                    <!-- Header -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%); border-radius: 16px 16px 0 0; padding: 32px; text-align: center;">
                            <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700;">
                                📊 Daily Digest
                            </h1>
                            <p style="margin: 8px 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">
                                ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                            </p>
                        </td>
                    </tr>

                    <!-- Main Content -->
                    <tr>
                        <td style="background-color: #ffffff; padding: 32px;">
                            
                            <!-- Greeting -->
                            <h2 style="margin: 0 0 8px; color: #1f2937; font-size: 22px; font-weight: 600;">
                                ${aiInsights.greeting || `Good day, ${userName.split(' ')[0]}!`}
                            </h2>
                            
                            <!-- Mood Badge -->
                            <div style="margin-bottom: 24px;">
                                <span style="display: inline-block; padding: 6px 16px; background-color: ${mood.bg}; color: ${mood.color}; border-radius: 20px; font-size: 13px; font-weight: 600;">
                                    ${mood.emoji} ${mood.text}
                                </span>
                            </div>

                            <!-- Summary -->
                            <p style="margin: 0 0 24px; color: #4b5563; font-size: 16px; line-height: 1.6;">
                                ${aiInsights.summary || digest.summary?.message || 'Here is your business summary for today.'}
                            </p>

                            <!-- Stats Grid -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 24px;">
                                <tr>
                                    <td width="48%" style="padding: 16px; background-color: #EEF2FF; border-radius: 12px; text-align: center;">
                                        <p style="margin: 0; color: #6366F1; font-size: 28px; font-weight: 700;">${digest.pendingInvoices || 0}</p>
                                        <p style="margin: 4px 0 0; color: #4338CA; font-size: 13px;">Pending Invoices</p>
                                    </td>
                                    <td width="4%"></td>
                                    <td width="48%" style="padding: 16px; background-color: #FEF2F2; border-radius: 12px; text-align: center;">
                                        <p style="margin: 0; color: #EF4444; font-size: 28px; font-weight: 700;">${digest.overdueInvoices || 0}</p>
                                        <p style="margin: 4px 0 0; color: #B91C1C; font-size: 13px;">Overdue</p>
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 24px;">
                                <tr>
                                    <td width="48%" style="padding: 16px; background-color: #D1FAE5; border-radius: 12px; text-align: center;">
                                        <p style="margin: 0; color: #059669; font-size: 20px; font-weight: 700;">${formatCurrency(metrics.totalReceivables || digest.pendingPayments)}</p>
                                        <p style="margin: 4px 0 0; color: #047857; font-size: 13px;">Total Receivables</p>
                                    </td>
                                    <td width="4%"></td>
                                    <td width="48%" style="padding: 16px; background-color: #FEF3C7; border-radius: 12px; text-align: center;">
                                        <p style="margin: 0; color: #D97706; font-size: 20px; font-weight: 700;">${formatCurrency(metrics.totalPayables)}</p>
                                        <p style="margin: 4px 0 0; color: #B45309; font-size: 13px;">Total Payables</p>
                                    </td>
                                </tr>
                            </table>

                            <!-- Highlights -->
                            ${aiInsights.highlights && aiInsights.highlights.length > 0 ? `
                            <div style="margin-bottom: 24px;">
                                <h3 style="margin: 0 0 12px; color: #374151; font-size: 16px; font-weight: 600;">
                                    📌 Today's Highlights
                                </h3>
                                ${aiInsights.highlights.map(h => `
                                    <div style="padding: 12px 16px; background-color: #f9fafb; border-radius: 8px; margin-bottom: 8px; border-left: 4px solid #3B82F6;">
                                        <p style="margin: 0; color: #1f2937; font-size: 14px;">${h}</p>
                                    </div>
                                `).join('')}
                            </div>
                            ` : ''}

                            <!-- Predictions -->
                            ${aiInsights.predictions && aiInsights.predictions.length > 0 ? `
                            <div style="margin-bottom: 24px;">
                                <h3 style="margin: 0 0 12px; color: #374151; font-size: 16px; font-weight: 600;">
                                    💡 Insights
                                </h3>
                                ${aiInsights.predictions.map(p => `
                                    <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px; line-height: 1.5;">• ${p}</p>
                                `).join('')}
                            </div>
                            ` : ''}

                            <!-- Priority Action -->
                            ${aiInsights.priorityAction ? `
                            <div style="padding: 20px; background: linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%); border-radius: 12px; text-align: center;">
                                <p style="margin: 0 0 8px; color: rgba(255,255,255,0.9); font-size: 13px; text-transform: uppercase; letter-spacing: 1px;">
                                    ⚡ Priority Action
                                </p>
                                <p style="margin: 0 0 16px; color: #ffffff; font-size: 16px; font-weight: 600;">
                                    ${aiInsights.priorityAction}
                                </p>
                                <a href="${process.env.FRONTEND_URL}/daily-digest" style="display: inline-block; padding: 12px 32px; background-color: #ffffff; color: #3B82F6; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
                                    Take Action →
                                </a>
                            </div>
                            ` : ''}

                        </td>
                    </tr>

                    <!-- Work Items Preview -->
                    ${digest.workItems && digest.workItems.length > 0 ? `
                    <tr>
                        <td style="background-color: #ffffff; padding: 0 32px 32px;">
                            <h3 style="margin: 0 0 16px; color: #374151; font-size: 16px; font-weight: 600;">
                                📋 Work Items (${digest.workItems.length})
                            </h3>
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                ${digest.workItems.slice(0, 5).map(item => `
                                <tr>
                                    <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                            <tr>
                                                <td>
                                                    <span style="display: inline-block; padding: 4px 8px; background-color: ${item.priority === 'Urgent' ? '#FEE2E2' : item.priority === 'High' ? '#FEF3C7' : '#DBEAFE'}; color: ${item.priority === 'Urgent' ? '#991B1B' : item.priority === 'High' ? '#92400E' : '#1E40AF'}; border-radius: 4px; font-size: 11px; font-weight: 600;">
                                                        ${item.priority}
                                                    </span>
                                                    <p style="margin: 8px 0 0; color: #1f2937; font-size: 14px; font-weight: 500;">${item.title}</p>
                                                    ${item.description ? `<p style="margin: 4px 0 0; color: #6b7280; font-size: 13px;">${item.description}</p>` : ''}
                                                </td>
                                                ${item.amount ? `<td style="text-align: right; white-space: nowrap;"><p style="margin: 0; color: #1f2937; font-size: 14px; font-weight: 600;">${formatCurrency(item.amount)}</p></td>` : ''}
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                                `).join('')}
                            </table>
                            ${digest.workItems.length > 5 ? `
                            <p style="margin: 16px 0 0; text-align: center;">
                                <a href="${process.env.FRONTEND_URL}/daily-digest" style="color: #3B82F6; text-decoration: none; font-size: 14px; font-weight: 500;">
                                    View all ${digest.workItems.length} items →
                                </a>
                            </p>
                            ` : ''}
                        </td>
                    </tr>
                    ` : ''}

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f9fafb; border-radius: 0 0 16px 16px; padding: 24px 32px; text-align: center;">
                            <p style="margin: 0; color: #6b7280; font-size: 12px;">
                                This is an automated digest from ${companyName}
                            </p>
                            <p style="margin: 8px 0 0; color: #9ca3af; font-size: 11px;">
                                Powered by <strong>Accula</strong> - AI-Powered Business Management
                            </p>
                            <p style="margin: 12px 0 0;">
                                <a href="${process.env.FRONTEND_URL}/settings/notifications" style="color: #6b7280; text-decoration: none; font-size: 11px;">
                                    Manage email preferences
                                </a>
                            </p>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>
    `.trim();
}

/**
 * Generate plain text version for email
 */
export function generateDigestEmailText(digest, user, company) {
    const userName = user?.name || 'User';
    const companyName = company?.name || 'Your Business';
    const aiInsights = digest.summary?.aiInsights || {};
    const metrics = digest.summary?.metrics || {};

    const formatCurrency = (amount) => `₹${(amount || 0).toLocaleString('en-IN')}`;

    let text = `
📊 DAILY DIGEST - ${companyName}
${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
${'='.repeat(50)}

${aiInsights.greeting || `Hello ${userName.split(' ')[0]}!`}

${aiInsights.summary || digest.summary?.message || 'Here is your business summary.'}

📈 KEY METRICS
--------------
• Pending Invoices: ${digest.pendingInvoices || 0}
• Overdue Invoices: ${digest.overdueInvoices || 0}
• Total Receivables: ${formatCurrency(metrics.totalReceivables || digest.pendingPayments)}
• Total Payables: ${formatCurrency(metrics.totalPayables)}
`;

    if (aiInsights.highlights && aiInsights.highlights.length > 0) {
        text += `
📌 HIGHLIGHTS
--------------
${aiInsights.highlights.map(h => `• ${h}`).join('\n')}
`;
    }

    if (aiInsights.priorityAction) {
        text += `
⚡ PRIORITY ACTION
------------------
${aiInsights.priorityAction}
`;
    }

    if (digest.workItems && digest.workItems.length > 0) {
        text += `
📋 WORK ITEMS (${digest.workItems.length})
--------------
${digest.workItems.slice(0, 5).map(item =>
            `[${item.priority}] ${item.title}${item.amount ? ` - ${formatCurrency(item.amount)}` : ''}`
        ).join('\n')}
`;
    }

    text += `
------------------
View full digest: ${process.env.FRONTEND_URL}/daily-digest

This is an automated message from ${companyName}.
Powered by Accula - AI-Powered Business Management
`;

    return text.trim();
}
