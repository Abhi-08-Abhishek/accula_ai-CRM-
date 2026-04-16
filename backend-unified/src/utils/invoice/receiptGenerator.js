/**
 * Payment Receipt Generator
 * Auto-generates professional payment receipts
 */

import { numberToWords } from './currencyUtils.js';

export const generatePaymentReceipt = (payment, invoice, company) => {
    const formatDate = (dateString) => {
        if (!dateString) return '';
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const formatCurrency = (num) => {
        const value = isNaN(Number(num)) ? 0 : Number(num);
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(value);
    };

    const companyInitials = (company.name || '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    const amountInWords = numberToWords(payment.amount);

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Payment Receipt</title>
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
            color: #1a1a2e;
            font-size: 11px;
            line-height: 1.4;
            padding: 0;
        }

        .receipt-page {
            max-width: 700px;
            margin: 0 auto;
            padding: 30px;
            background: #ffffff;
        }

        .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 20px;
            padding-bottom: 15px;
            border-bottom: 2px solid #10b981;
        }

        .company-section {
            display: flex;
            gap: 12px;
            align-items: flex-start;
        }

        .company-logo {
            width: 50px;
            height: 50px;
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 18px;
            font-weight: 700;
            letter-spacing: -1px;
        }

        .company-info h1 {
            font-size: 18px;
            font-weight: 700;
            color: #1a1a2e;
            margin-bottom: 4px;
        }

        .company-info p {
            font-size: 10px;
            color: #6b7280;
            line-height: 1.5;
        }

        .receipt-badge {
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
            color: white;
            padding: 8px 20px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 1.5px;
            text-align: center;
        }

        .receipt-number {
            font-size: 14px;
            font-weight: 600;
            color: #1a1a2e;
            margin-top: 8px;
            text-align: center;
        }

        .info-section {
            background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
            border-radius: 10px;
            padding: 20px;
            margin-bottom: 20px;
            border: 1px solid #bbf7d0;
        }

        .info-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid #bbf7d0;
        }

        .info-row:last-child {
            border-bottom: none;
        }

        .info-label {
            color: #166534;
            font-weight: 500;
            font-size: 11px;
        }

        .info-value {
            color: #14532d;
            font-weight: 600;
            font-size: 11px;
        }

        .amount-section {
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
            color: white;
            padding: 24px;
            border-radius: 12px;
            margin-bottom: 20px;
            text-align: center;
        }

        .amount-label {
            font-size: 12px;
            font-weight: 500;
            opacity: 0.9;
            margin-bottom: 8px;
        }

        .amount-value {
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 12px;
        }

        .amount-words {
            font-size: 11px;
            opacity: 0.9;
            font-style: italic;
        }

        .details-section {
            background: #f9fafb;
            border-radius: 10px;
            padding: 20px;
            margin-bottom: 20px;
        }

        .details-title {
            font-size: 12px;
            font-weight: 700;
            color: #1a1a2e;
            margin-bottom: 12px;
            padding-bottom: 8px;
            border-bottom: 2px solid #e5e7eb;
        }

        .detail-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
        }

        .detail-label {
            color: #6b7280;
            font-size: 11px;
        }

        .detail-value {
            color: #1a1a2e;
            font-weight: 600;
            font-size: 11px;
        }

        .footer {
            text-align: center;
            padding-top: 20px;
            border-top: 1px solid #e5e7eb;
            margin-top: 30px;
        }

        .footer-note {
            font-size: 10px;
            color: #6b7280;
            margin-bottom: 8px;
        }

        .footer-brand {
            font-size: 9px;
            color: #9ca3af;
        }

        .footer-brand strong {
            color: #10b981;
        }

        @media print {
            body {
                padding: 0;
            }
            .receipt-page {
                padding: 15px;
            }
        }

        @page {
            size: A4;
            margin: 12mm;
        }
    </style>
</head>
<body>
    <div class="receipt-page">
        <!-- Header -->
        <div class="header">
            <div class="company-section">
                ${company.logoUrl ? `<img src="${company.logoUrl}" alt="Logo" class="company-logo" style="object-fit: contain;">` : `<div class="company-logo">${companyInitials}</div>`}
                <div class="company-info">
                    <h1>${company.name || ''}</h1>
                    <p>
                        ${company.address ? `${company.address}<br>` : ''}
                        ${company.email ? `${company.email}` : ''}${company.phone ? ` | ${company.phone}` : ''}
                    </p>
                </div>
            </div>
            <div>
                <div class="receipt-badge">PAYMENT RECEIPT</div>
                <div class="receipt-number">#${payment.receiptNumber || payment.id?.substring(0, 8).toUpperCase() || 'RECEIPT'}</div>
            </div>
        </div>

        <!-- Payment Info -->
        <div class="info-section">
            <div class="info-row">
                <span class="info-label">Received From:</span>
                <span class="info-value">${invoice.customer?.name || 'Customer'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Invoice Number:</span>
                <span class="info-value">${invoice.invoiceNumber || ''}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Payment Date:</span>
                <span class="info-value">${formatDate(payment.completedAt || payment.initiatedAt)}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Payment Method:</span>
                <span class="info-value">${payment.method || payment.gateway || 'Online'}</span>
            </div>
            ${payment.gatewayPaymentId ? `
            <div class="info-row">
                <span class="info-label">Transaction ID:</span>
                <span class="info-value">${payment.gatewayPaymentId}</span>
            </div>
            ` : ''}
        </div>

        <!-- Amount Section -->
        <div class="amount-section">
            <div class="amount-label">Amount Received</div>
            <div class="amount-value">${formatCurrency(payment.amount)}</div>
            <div class="amount-words">${amountInWords}</div>
        </div>

        <!-- Invoice Details -->
        <div class="details-section">
            <div class="details-title">Invoice Summary</div>
            <div class="detail-row">
                <span class="detail-label">Invoice Total:</span>
                <span class="detail-value">${formatCurrency(invoice.totalAmount)}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Total Paid:</span>
                <span class="detail-value">${formatCurrency(invoice.paidAmount || payment.amount)}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Balance Due:</span>
                <span class="detail-value">${formatCurrency((invoice.totalAmount || 0) - (invoice.paidAmount || payment.amount))}</span>
            </div>
        </div>

        <!-- Footer -->
        <div class="footer">
            <div class="footer-note">This is a computer-generated receipt and does not require a signature.</div>
            <div class="footer-note">Thank you for your payment!</div>
            <div class="footer-brand">Powered by <strong>${company.appName || 'Accula AI'}</strong></div>
        </div>
    </div>
</body>
</html>
  `;
};

export default generatePaymentReceipt;
