/**
 * Professional Vendor Payment Advice (Remittance Advice) Template
 */

import { numberToWords } from '../../utils/invoice/currencyUtils.js';

export const paymentAdviceTemplate = (payment) => {
    const formatDate = (dateString) => {
        if (!dateString) return '';
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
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

    const company = payment.company || {};
    const vendor = payment.vendor || {};
    const po = payment.purchaseOrder || {};

    // Get company initials for logo placeholder
    const companyInitials = (company.name || '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    // Amount in words
    const amountInWords = numberToWords(payment.amount);

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Payment Advice ${payment.receiptNumber || ''}</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            background: #ffffff;
            color: #1f2937;
            font-size: 11px;
            line-height: 1.5;
            padding: 40px;
        }
        .advice-container { max-width: 800px; margin: 0 auto; }
        
        .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 30px;
            border-bottom: 2px solid #f3f4f6;
            padding-bottom: 20px;
        }
        
        .company-brand { display: flex; gap: 15px; align-items: center; }
        .logo-box {
            width: 50px;
            height: 50px;
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 20px;
            font-weight: 700;
        }
        .logo-img { width: 50px; height: 50px; object-fit: contain; }
        
        .company-details h1 { font-size: 18px; font-weight: 700; color: #111827; margin-bottom: 4px; }
        .company-details p { font-size: 10px; color: #6b7280; }
        
        .advice-meta { text-align: right; }
        .advice-title {
            font-size: 12px;
            font-weight: 700;
            color: #059669;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 8px;
        }
        .meta-row { font-size: 11px; margin-bottom: 2px; }
        .meta-label { color: #6b7280; font-weight: 500; }
        .meta-value { color: #111827; font-weight: 600; }

        .billing-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 40px;
            margin-bottom: 30px;
        }
        .section-label {
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            color: #059669;
            margin-bottom: 10px;
            letter-spacing: 0.5px;
        }
        .vendor-info h2 { font-size: 14px; font-weight: 600; margin-bottom: 5px; }
        .vendor-info p { font-size: 11px; color: #4b5563; line-height: 1.6; }

        .payment-summary {
            background: #f9fafb;
            border-radius: 12px;
            padding: 20px;
            margin-bottom: 30px;
        }
        .payment-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 20px;
        }
        .summary-item label { display: block; font-size: 9px; color: #6b7280; text-transform: uppercase; margin-bottom: 4px; }
        .summary-item span { font-size: 13px; font-weight: 600; color: #111827; }
        .amount-highlight { color: #059669 !important; font-size: 15px !important; }

        .table-section { margin-bottom: 30px; }
        table { width: 100%; border-collapse: collapse; }
        th {
            background: #f3f4f6;
            padding: 10px;
            text-align: left;
            font-size: 10px;
            font-weight: 600;
            color: #374151;
            border-bottom: 1px solid #e5e7eb;
        }
        td {
            padding: 12px 10px;
            font-size: 11px;
            border-bottom: 1px solid #f3f4f6;
            color: #4b5563;
        }
        .text-right { text-align: right; }
        
        .amount-word-section {
            background: #ecfdf5;
            padding: 15px;
            border-radius: 8px;
            margin-bottom: 30px;
            border-left: 4px solid #10b981;
        }
        .word-label { font-size: 9px; font-weight: 700; color: #065f46; text-transform: uppercase; margin-bottom: 4px; }
        .word-value { font-size: 12px; font-weight: 600; color: #047857; }

        .footer {
            margin-top: 50px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
        }
        .footer-note { font-size: 10px; color: #9ca3af; max-width: 300px; }
        .signature-box { text-align: center; }
        .signature-img { max-height: 60px; margin-bottom: 10px; }
        .signature-line { border-top: 1px solid #d1d5db; width: 200px; padding-top: 8px; font-weight: 600; font-size: 10px; }

        @media print {
            body { padding: 0; }
            .advice-container { width: 100%; }
        }
    </style>
</head>
<body>
    <div class="advice-container">
        <div class="header">
            <div class="company-brand">
                ${company.logoUrl ? `<img src="${company.logoUrl}" class="logo-img">` : `<div class="logo-box">${companyInitials}</div>`}
                <div class="company-details">
                    <h1>${company.name || ''}</h1>
                    <p>${company.address || ''}</p>
                    <p>${company.email || ''} | ${company.phone || ''}</p>
                    ${company.gstin ? `<p>GSTIN: ${company.gstin}</p>` : ''}
                </div>
            </div>
            <div class="advice-meta">
                <div class="advice-title">Payment Advice</div>
                <div class="meta-row">
                    <span class="meta-label">No:</span>
                    <span class="meta-value">${payment.receiptNumber || ''}</span>
                </div>
                <div class="meta-row">
                    <span class="meta-label">Date:</span>
                    <span class="meta-value">${formatDate(payment.paymentDate || payment.completedAt)}</span>
                </div>
            </div>
        </div>

        <div class="billing-grid">
            <div class="vendor-info">
                <div class="section-label">Paid To</div>
                <h2>${payment.vendorName || vendor.name || ''}</h2>
                <p>${vendor.addressLine1 || ''} ${vendor.city || ''}</p>
                <p>${vendor.state || ''} ${vendor.zipcode || ''}</p>
                ${vendor.gstin ? `<p>GSTIN: ${vendor.gstin}</p>` : ''}
            </div>
            <div class="bank-details-placeholder">
                <!-- Can add company bank details if needed for reference -->
            </div>
        </div>

        <div class="payment-summary">
            <div class="payment-grid">
                <div class="summary-item">
                    <label>Amount Paid</label>
                    <span class="amount-highlight">${formatCurrency(payment.amount)}</span>
                </div>
                <div class="summary-item">
                    <label>Payment Method</label>
                    <span>${payment.method}</span>
                </div>
                <div class="summary-item">
                    <label>Reference / UTR</label>
                    <span>${payment.referenceNumber || '-'}</span>
                </div>
            </div>
        </div>

        <div class="table-section">
            <div class="section-label">Settlement Details</div>
            <table>
                <thead>
                    <tr>
                        <th>Reference</th>
                        <th>Type</th>
                        <th>Date</th>
                        <th class="text-right">Settled Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${po.id ? `
                    <tr>
                        <td>${po.poNumber}</td>
                        <td>Purchase Order</td>
                        <td>${formatDate(po.createdAt)}</td>
                        <td class="text-right">${formatCurrency(payment.amount)}</td>
                    </tr>
                    ` : `
                    <tr>
                        <td>${payment.referenceNumber || 'Direct Payment'}</td>
                        <td>${payment.paymentType || 'General'}</td>
                        <td>${formatDate(payment.paymentDate || payment.completedAt)}</td>
                        <td class="text-right">${formatCurrency(payment.amount)}</td>
                    </tr>
                    `}
                </tbody>
            </table>
        </div>

        <div class="amount-word-section">
            <div class="word-label">Amount in Words</div>
            <div class="word-value">${amountInWords} Only</div>
        </div>

        <div class="footer">
            <div class="footer-note">
                This is an electronically generated document and does not require a physical signature. 
                For any discrepancies, please contact us at ${company.email || 'our support email'}.
            </div>
            <div class="signature-box">
                ${company.signatureUrl ? `<img src="${company.signatureUrl}" class="signature-img">` : '<div style="height: 60px;"></div>'}
                <div class="signature-line">Authorized Signatory</div>
            </div>
        </div>
    </div>
</body>
</html>
    `;
};
