/**
 * Professional Vendor Credit (Debit Note) PDF Template
 */

import { numberToWords } from '../../utils/invoice/currencyUtils.js';

export const vendorCreditTemplate = (credit) => {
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

    const company = credit.company || {};
    const vendor = credit.vendor || {};

    // Get company initials for logo placeholder
    const companyInitials = (company.name || '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    // Amount in words
    const amountInWords = numberToWords(credit.totalAmount);

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Debit Note ${credit.creditNumber || ''}</title>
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
        .container { max-width: 800px; margin: 0 auto; }
        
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
            background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%);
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
        
        .meta-info { text-align: right; }
        .document-title {
            font-size: 12px;
            font-weight: 700;
            color: #4f46e5;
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
            color: #4f46e5;
            margin-bottom: 10px;
            letter-spacing: 0.5px;
        }
        .vendor-info h2 { font-size: 14px; font-weight: 600; margin-bottom: 5px; }
        .vendor-info p { font-size: 11px; color: #4b5563; line-height: 1.6; }

        .summary-box {
            background: #f9fafb;
            border-radius: 12px;
            padding: 20px;
            margin-bottom: 30px;
        }
        .summary-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 20px;
        }
        .summary-item label { display: block; font-size: 9px; color: #6b7280; text-transform: uppercase; margin-bottom: 4px; }
        .summary-item span { font-size: 13px; font-weight: 600; color: #111827; }
        .amount-highlight { color: #4f46e5 !important; font-size: 15px !important; }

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
        
        .amount-words {
            background: #eef2ff;
            padding: 15px;
            border-radius: 8px;
            margin-bottom: 30px;
            border-left: 4px solid #4f46e5;
        }
        .word-label { font-size: 9px; font-weight: 700; color: #3730a3; text-transform: uppercase; margin-bottom: 4px; }
        .word-value { font-size: 12px; font-weight: 600; color: #4338ca; }

        .notes-section { margin-bottom: 30px; }
        .notes-section h3 { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #6b7280; margin-bottom: 8px; }
        .notes-text { font-size: 11px; color: #4b5563; white-space: pre-wrap; }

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
            .container { width: 100%; }
        }
    </style>
</head>
<body>
    <div class="container">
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
            <div class="meta-info">
                <div class="document-title">Debit Note (Vendor Credit)</div>
                <div class="meta-row">
                    <span class="meta-label">No:</span>
                    <span class="meta-value">${credit.creditNumber || ''}</span>
                </div>
                <div class="meta-row">
                    <span class="meta-label">Date:</span>
                    <span class="meta-value">${formatDate(credit.date)}</span>
                </div>
                ${credit.referenceNumber ? `
                <div class="meta-row">
                    <span class="meta-label">Ref No:</span>
                    <span class="meta-value">${credit.referenceNumber}</span>
                </div>` : ''}
            </div>
        </div>

        <div class="billing-grid">
            <div class="vendor-info">
                <div class="section-label">Vendor Information</div>
                <h2>${vendor.name || ''}</h2>
                <p>${vendor.addressLine1 || ''} ${vendor.city || ''}</p>
                <p>${vendor.state || ''} ${vendor.zipcode || ''}</p>
                ${vendor.gstin ? `<p>GSTIN: ${vendor.gstin}</p>` : ''}
            </div>
            <div class="credit-reason">
                <div class="section-label">Reason for Credit</div>
                <p>${credit.reason || 'Returns / Adjustments'}</p>
            </div>
        </div>

        <div class="summary-box">
            <div class="summary-grid">
                <div class="summary-item">
                    <label>Total Value</label>
                    <span class="amount-highlight">${formatCurrency(credit.totalAmount)}</span>
                </div>
                <div class="summary-item">
                    <label>Tax Amount</label>
                    <span>${formatCurrency(credit.taxAmount)}</span>
                </div>
                <div class="summary-item">
                    <label>Balance Amount</label>
                    <span>${formatCurrency(credit.balanceAmount)}</span>
                </div>
            </div>
        </div>

        <div class="table-section">
            <div class="section-label">Item Details</div>
            <table>
                <thead>
                    <tr>
                        <th style="width: 40%">Description</th>
                        <th class="text-right">Qty</th>
                        <th class="text-right">Rate</th>
                        <th class="text-right">Tax (%)</th>
                        <th class="text-right">Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${(credit.items || []).map(item => `
                    <tr>
                        <td>${item.description || 'Item'}</td>
                        <td class="text-right">${item.quantity || 1}</td>
                        <td class="text-right">${formatCurrency(item.rate)}</td>
                        <td class="text-right">${item.taxRate || 0}%</td>
                        <td class="text-right">${formatCurrency(item.amount)}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <div class="amount-words">
            <div class="word-label">Amount in Words</div>
            <div class="word-value">${amountInWords} Only</div>
        </div>

        ${credit.notes ? `
        <div class="notes-section">
            <h3>Notes</h3>
            <div class="notes-text">${credit.notes}</div>
        </div>` : ''}

        <div class="footer">
            <div class="footer-note">
                This is an electronically generated Debit Note and does not require a physical signature. 
                Reference to original bill is recorded in our accounting system.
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
