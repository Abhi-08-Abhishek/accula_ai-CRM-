/**
 * Modern Invoice Template
 * Inspired by Zoho Books - Clean, Professional Design
 */

export const invoiceTemplate = (data) => {
    const {
        invoiceNumber,
        createdAt,
        status,
        billingPeriodStart,
        billingPeriodEnd,
        amount,
        tax,
        totalAmount,
        company,
        plan
    } = data;

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    const formatCurrency = (num) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(num || 0);
    };

    const statusColors = {
        Paid: { bg: '#10B981', text: '#ffffff' },
        Pending: { bg: '#F59E0B', text: '#ffffff' },
        Overdue: { bg: '#EF4444', text: '#ffffff' },
        Cancelled: { bg: '#6B7280', text: '#ffffff' }
    };

    const statusStyle = statusColors[status] || statusColors.Pending;

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice ${invoiceNumber}</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: #ffffff;
            color: #1f2937;
            line-height: 1.6;
            padding: 40px;
        }

        .invoice-container {
            max-width: 800px;
            margin: 0 auto;
            background: #ffffff;
        }

        /* Header Section */
        .invoice-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 50px;
            padding-bottom: 30px;
            border-bottom: 2px solid #e5e7eb;
        }

        .company-logo {
            display: flex;
            align-items: center;
            gap: 12px;
        }

        .logo-icon {
            width: 48px;
            height: 48px;
            background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 20px;
            font-weight: 700;
        }

        .company-name {
            font-size: 24px;
            font-weight: 700;
            background: linear-gradient(135deg, #6366f1, #8b5cf6);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }

        .company-tagline {
            font-size: 12px;
            color: #6b7280;
            margin-top: 2px;
        }

        .invoice-title-section {
            text-align: right;
        }

        .invoice-title {
            font-size: 32px;
            font-weight: 700;
            color: #1f2937;
            text-transform: uppercase;
            letter-spacing: 2px;
        }

        .invoice-number {
            font-size: 14px;
            color: #6b7280;
            margin-top: 8px;
        }

        .invoice-number span {
            font-weight: 600;
            color: #374151;
        }

        /* Status Badge */
        .status-badge {
            display: inline-block;
            padding: 6px 16px;
            border-radius: 50px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-top: 12px;
            background: ${statusStyle.bg};
            color: ${statusStyle.text};
        }

        /* Info Section */
        .invoice-info {
            display: flex;
            justify-content: space-between;
            margin-bottom: 40px;
            gap: 40px;
        }

        .info-block {
            flex: 1;
        }

        .info-block.right {
            text-align: right;
        }

        .info-label {
            font-size: 11px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #9ca3af;
            margin-bottom: 8px;
        }

        .info-value {
            font-size: 15px;
            color: #374151;
            font-weight: 500;
        }

        .info-value.company-name-text {
            font-size: 18px;
            font-weight: 600;
            color: #1f2937;
        }

        /* Items Table */
        .items-section {
            margin-bottom: 40px;
        }

        .items-table {
            width: 100%;
            border-collapse: collapse;
        }

        .items-table thead {
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
        }

        .items-table th {
            padding: 16px 20px;
            text-align: left;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #4b5563;
            border-bottom: 2px solid #e5e7eb;
        }

        .items-table th:last-child {
            text-align: right;
        }

        .items-table td {
            padding: 20px;
            border-bottom: 1px solid #f3f4f6;
            color: #374151;
        }

        .items-table td:last-child {
            text-align: right;
            font-weight: 600;
            color: #1f2937;
        }

        .item-name {
            font-weight: 600;
            color: #1f2937;
            margin-bottom: 4px;
        }

        .item-description {
            font-size: 13px;
            color: #6b7280;
        }

        /* Totals Section */
        .totals-section {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 50px;
        }

        .totals-table {
            width: 320px;
        }

        .totals-row {
            display: flex;
            justify-content: space-between;
            padding: 12px 0;
            border-bottom: 1px solid #f3f4f6;
        }

        .totals-row.total {
            border-bottom: none;
            padding-top: 16px;
            margin-top: 8px;
            border-top: 2px solid #e5e7eb;
        }

        .totals-label {
            color: #6b7280;
            font-size: 14px;
        }

        .totals-value {
            font-weight: 600;
            color: #374151;
        }

        .totals-row.total .totals-label {
            font-size: 16px;
            font-weight: 600;
            color: #1f2937;
        }

        .totals-row.total .totals-value {
            font-size: 24px;
            font-weight: 700;
            color: #6366f1;
        }

        /* Notes Section */
        .notes-section {
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            padding: 24px;
            border-radius: 12px;
            margin-bottom: 40px;
        }

        .notes-title {
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #6b7280;
            margin-bottom: 12px;
        }

        .notes-content {
            font-size: 14px;
            color: #4b5563;
        }

        /* Footer */
        .invoice-footer {
            text-align: center;
            padding-top: 30px;
            border-top: 1px solid #e5e7eb;
        }

        .footer-text {
            font-size: 13px;
            color: #9ca3af;
            margin-bottom: 8px;
        }

        .footer-brand {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            font-size: 14px;
            color: #6b7280;
        }

        .footer-logo {
            width: 20px;
            height: 20px;
            background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
            border-radius: 4px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 10px;
            font-weight: 700;
        }

        /* Print Styles */
        @media print {
            body {
                padding: 20px;
            }
            .invoice-container {
                max-width: 100%;
            }
        }
    </style>
</head>
<body>
    <div class="invoice-container">
        <!-- Header -->
        <div class="invoice-header">
            <div class="company-logo">
                <div class="logo-icon">F</div>
                <div>
                    <div class="company-name">Accula AI</div>
                    <div class="company-tagline">Smart Invoice & Transaction Management</div>
                </div>
            </div>
            <div class="invoice-title-section">
                <div class="invoice-title">Invoice</div>
                <div class="invoice-number"># <span>${invoiceNumber}</span></div>
                <div class="status-badge">${status}</div>
            </div>
        </div>

        <!-- Info Section -->
        <div class="invoice-info">
            <div class="info-block">
                <div class="info-label">Bill To</div>
                <div class="info-value company-name-text">${company?.name || 'Customer'}</div>
                ${company?.email ? `<div class="info-value">${company.email}</div>` : ''}
                ${company?.address ? `<div class="info-value">${company.address}</div>` : ''}
            </div>
            <div class="info-block right">
                <div class="info-label">Invoice Date</div>
                <div class="info-value">${formatDate(createdAt)}</div>
                <div style="margin-top: 20px;">
                    <div class="info-label">Billing Period</div>
                    <div class="info-value">${formatDate(billingPeriodStart)} - ${formatDate(billingPeriodEnd)}</div>
                </div>
            </div>
        </div>

        <!-- Items Table -->
        <div class="items-section">
            <table class="items-table">
                <thead>
                    <tr>
                        <th>Description</th>
                        <th>Period</th>
                        <th>Amount</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>
                            <div class="item-name">${plan?.displayName || 'Subscription Plan'}</div>
                            <div class="item-description">${plan?.description || 'Monthly subscription service'}</div>
                        </td>
                        <td>
                            <div class="item-description">
                                ${formatDate(billingPeriodStart)}<br>
                                to ${formatDate(billingPeriodEnd)}
                            </div>
                        </td>
                        <td>${formatCurrency(amount)}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Totals -->
        <div class="totals-section">
            <div class="totals-table">
                <div class="totals-row">
                    <span class="totals-label">Subtotal</span>
                    <span class="totals-value">${formatCurrency(amount)}</span>
                </div>
                ${tax ? `
                <div class="totals-row">
                    <span class="totals-label">GST (18%)</span>
                    <span class="totals-value">${formatCurrency(tax)}</span>
                </div>
                ` : ''}
                <div class="totals-row total">
                    <span class="totals-label">Total Amount</span>
                    <span class="totals-value">${formatCurrency(totalAmount)}</span>
                </div>
            </div>
        </div>

        <!-- Notes -->
        <div class="notes-section">
            <div class="notes-title">Payment Information</div>
            <div class="notes-content">
                Thank you for your subscription to Accula AI! This invoice was generated automatically 
                for your records. For any billing inquiries, please contact our support team.
            </div>
        </div>

        <!-- Footer -->
        <div class="invoice-footer">
            <div class="footer-text">Thank you for choosing Accula AI!</div>
            <div class="footer-brand">
                <span class="footer-logo">F</span>
                <span>Powered by Accula AI - Smart Invoice & Transaction Management</span>
            </div>
        </div>
    </div>
</body>
</html>
    `;
};

export default invoiceTemplate;
