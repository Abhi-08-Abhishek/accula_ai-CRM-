import dotenv from "dotenv";
dotenv.config();

/**
 * Generate Professional Invoice Email Template
 * Market-competitive design with company branding
 */
export const generateInvoiceEmailTemplate = (invoice, invoiceUrl) => {
  const { customer, invoiceNumber, issueDate, dueDate, totalAmount, paidAmount = 0, status, company, items = [] } = invoice;

  // Safe fallbacks
  const customerName = customer?.name || "Valued Customer";
  const companyName = company?.name || "Your Company";
  const companyEmail = company?.email || "";
  const companyPhone = company?.phone || "";
  const companyLogoUrl = company?.logoUrl || "";
  const primaryColor = company?.primaryColor || "#2563eb";

  const formattedIssueDate = issueDate ? new Date(issueDate).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : new Date().toLocaleDateString('en-IN');
  const formattedDueDate = dueDate ? new Date(dueDate).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : "";
  const formattedAmount = totalAmount ? `₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : "₹0.00";
  const balanceAmount = (totalAmount || 0) - (paidAmount || 0);
  const formattedBalance = `₹${balanceAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  // URLs
  const baseAppUrl = process.env.FRONTEND_URL || 'https://app.accula.ai';
  const payNowUrl = invoice.paymentLink || `${baseAppUrl}/pay/${invoice.id}`;

  // Status badge
  const statusConfig = {
    'Paid': { bg: '#10b981', text: 'Paid' },
    'PartiallyPaid': { bg: '#f59e0b', text: 'Partially Paid' },
    'Unpaid': { bg: '#ef4444', text: 'Unpaid' },
    'Sent': { bg: '#3b82f6', text: 'Sent' },
    'Draft': { bg: '#6b7280', text: 'Draft' },
    'Overdue': { bg: '#dc2626', text: 'Overdue' },
    'Proforma': { bg: '#8b5cf6', text: 'Pro-forma' }
  };
  const currentStatus = statusConfig[status] || statusConfig['Draft'];

  // Items preview (first 3 items)
  const itemsPreview = items.slice(0, 3).map(item => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #374151;">${item.title || item.description || 'Item'}</td>
      <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #374151; text-align: center;">${item.quantity || 1}</td>
      <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #374151; text-align: right;">₹${((item.quantity || 1) * (item.rate || 0)).toLocaleString('en-IN')}</td>
    </tr>
  `).join('');

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
    <title>Invoice ${invoiceNumber}</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0;">
    <div style="max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.07);">
      
      <!-- Header with Company Branding -->
      <div style="background: linear-gradient(135deg, ${primaryColor} 0%, ${primaryColor}dd 100%); color: white; padding: 30px 24px;">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div style="display: flex; align-items: center; gap: 12px;">
            ${companyLogoUrl ? `<img src="${companyLogoUrl}" alt="${companyName}" style="height: 40px; width: auto; object-fit: contain;" />` : ''}
            <div>
              <h1 style="font-size: 20px; font-weight: 700; margin: 0; letter-spacing: -0.5px;">${companyName}</h1>
              ${companyEmail ? `<p style="font-size: 12px; margin: 4px 0 0 0; opacity: 0.9;">${companyEmail}</p>` : ''}
            </div>
          </div>
        </div>
      </div>

      <div style="background: #f9fafb; padding: 16px 24px; border-bottom: 1px solid #e5e7eb;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <p style="font-size: 12px; color: #6b7280; margin: 0; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">${status === 'Proforma' ? 'Pro-forma Invoice' : 'Invoice'}</p>
            <p style="font-size: 18px; color: #111827; margin: 4px 0 0 0; font-weight: 700;">${invoiceNumber}</p>
          </div>
          <div style="background: ${currentStatus.bg}; color: white; padding: 6px 6px; border-radius: 6px; font-size: 12px; font-weight: 600;">
            ${currentStatus.text}
          </div>
        </div>
      </div>

      <!-- Content -->
      <div style="padding: 24px;">
        <p style="font-size: 15px; color: #374151; margin: 0 0 20px 0;">Hi <strong>${customerName}</strong>,</p>
        <p style="font-size: 14px; color: #6b7280; margin: 0 0 24px 0; line-height: 1.6;">
          ${status === 'Paid' ?
      `Thank you for your payment! This email confirms that we have received your payment for ${status === 'Proforma' ? 'pro-forma invoice' : 'invoice'} <strong>${invoiceNumber}</strong>.` :
      `Thank you for your business. Please find the details of ${status === 'Proforma' ? 'pro-forma invoice' : 'invoice'} <strong>${invoiceNumber}</strong> below.`
    }
        </p>

        <!-- Invoice Summary Card -->
        <div style="background: linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%); border-radius: 10px; padding: 20px; margin-bottom: 24px; border: 1px solid #e5e7eb;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #6b7280; font-size: 13px; font-weight: 500;">Invoice Date:</td>
              <td style="padding: 8px 0; color: #111827; font-size: 13px; font-weight: 600; text-align: right;">${formattedIssueDate}</td>
            </tr>
            ${formattedDueDate ? `
            <tr>
              <td style="padding: 8px 0; color: #6b7280; font-size: 13px; font-weight: 500;">Due Date:</td>
              <td style="padding: 8px 0; color: #111827; font-size: 13px; font-weight: 600; text-align: right;">${formattedDueDate}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding: 8px 0; color: #6b7280; font-size: 13px; font-weight: 500;">Total Amount:</td>
              <td style="padding: 8px 0; color: #111827; font-size: 15px; font-weight: 700; text-align: right;">${formattedAmount}</td>
            </tr>
            ${paidAmount > 0 ? `
            <tr>
              <td style="padding: 8px 0; color: #6b7280; font-size: 13px; font-weight: 500;">Paid Amount:</td>
              <td style="padding: 8px 0; color: #10b981; font-size: 13px; font-weight: 600; text-align: right;">₹${paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280; font-size: 13px; font-weight: 500;">Balance Due:</td>
              <td style="padding: 8px 0; color: ${balanceAmount > 0 ? '#ef4444' : '#10b981'}; font-size: 15px; font-weight: 700; text-align: right;">${formattedBalance}</td>
            </tr>
            ` : ''}
          </table>
        </div>

        <!-- Items Preview -->
        ${items.length > 0 ? `
        <div style="margin-bottom: 24px;">
          <h3 style="font-size: 14px; color: #111827; margin: 0 0 12px 0; font-weight: 600;">Items</h3>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
            <thead>
              <tr style="background: #f9fafb;">
                <th style="padding: 10px; text-align: left; font-size: 12px; color: #6b7280; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Description</th>
                <th style="padding: 10px; text-align: center; font-size: 12px; color: #6b7280; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Qty</th>
                <th style="padding: 10px; text-align: right; font-size: 12px; color: #6b7280; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${itemsPreview}
              ${items.length > 3 ? `
              <tr>
                <td colspan="3" style="padding: 8px; text-align: center; color: #6b7280; font-size: 12px; font-style: italic;">+ ${items.length - 3} more item(s)</td>
              </tr>
              ` : ''}
            </tbody>
          </table>
        </div>
        ` : ''}

        <!-- Action Buttons

        <div style="margin: 28px 0; text-align: center;">
          <a href="${invoiceUrl}" style="display: inline-block; background: ${primaryColor}; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; margin: 0 6px 12px 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            📄 View Invoice
          </a>
          ${balanceAmount > 0 && (status === 'Unpaid' || status === 'Sent' || status === 'PartiallyPaid' || status === 'Overdue') ? `
          <a href="${payNowUrl}" style="display: inline-block; background: #10b981; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; margin: 0 6px 12px 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            💳 Pay Now
          </a>
          ` : ''}
        </div> -->

        <!-- Help Text -->
        <div style="background: #fffbeb; border-left: 3px solid #f59e0b; padding: 12px 16px; border-radius: 6px; margin-top: 24px;">
          <p style="font-size: 13px; color: #92400e; margin: 0; line-height: 1.5;">
            <strong>Need help?</strong> Reply to this email or contact us at ${companyEmail}${companyPhone ? ` or call ${companyPhone}` : ''}.
          </p>
        </div>

        <p style="font-size: 13px; color: #6b7280; margin: 24px 0 0 0; line-height: 1.6;">
          Best regards,<br/>
          <strong style="color: #111827;">${companyName} Team</strong>
        </p>
      </div>

      <!-- Footer -->
      <div style="background: #f9fafb; padding: 20px 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="font-size: 11px; color: #9ca3af; margin: 0; line-height: 1.5;">
          © ${new Date().getFullYear()} ${companyName}. All rights reserved.<br/>
          ${company?.appName || 'Accula AI'} - Smart Financial Automation Platform
        </p>
      </div>
    </div>

    <!-- Email Tracking Pixel -->
    <img src="${baseAppUrl}/api/track/email/${invoice.id}" width="1" height="1" style="display:none;" alt="" />
  </body>
  </html>
  `;
};
