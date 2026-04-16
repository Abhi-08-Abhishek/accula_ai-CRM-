/**
 * Invoice Template — Exact mirror of ModernTemplate.tsx
 * Same CSS, same HTML structure, same filler rows, same full-page layout
 */

import { numberToWords } from '../../utils/invoice/currencyUtils.js';

export const invoiceTemplate = (invoice) => {
    const fmt = (v) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0);

    const fmtDate = (d) => {
        if (!d) return '';
        return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    const company = invoice.company || {};
    const customer = invoice.customer || {};
    const items = invoice.items || [];
    const ITEMS_PER_PAGE = 8;
    const companyInitials = (company.name || '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    const amountInWords = numberToWords(invoice.totalAmount);

    // Discount column
    const showDiscount = items.some(it => Number(it.discount || 0) > 0);

    // HSN / Tax breakup (same as ModernTemplate's aggregateHSN)
    const taxMap = {};
    items.forEach(item => {
        const rate = item.gstRate || 0;
        const qty = Number(item.quantity || 0);
        const taxableValue = (qty * Number(item.rate || 0)) - Number(item.discount || 0);
        const gstAmount = (taxableValue * rate) / 100;
        const key = (item.hsnCode || item.hsn || '-') + '_' + rate;
        if (!taxMap[key]) {
            taxMap[key] = { hsn: item.hsnCode || item.hsn || '-', taxRate: rate, taxableValue: 0, cgst: 0, sgst: 0, totalTax: 0 };
        }
        taxMap[key].taxableValue += taxableValue;
        taxMap[key].cgst += gstAmount / 2;
        taxMap[key].sgst += gstAmount / 2;
        taxMap[key].totalTax += gstAmount;
    });
    const hsnRows = Object.values(taxMap);

    // Items HTML
    const itemsHtml = items.map((item, index) => {
        const baseValue = Number(item.quantity || 0) * Number(item.rate || 0);
        const taxableValue = baseValue - Number(item.discount || 0);
        const gstAmount = (taxableValue * (item.gstRate || 0)) / 100;
        const totalAmount = taxableValue + gstAmount;
        return `
                                <tr>
                                    <td class="text-center">${index + 1}</td>
                                    <td>
                                        <div class="m-item-title">${item.title || item.description || ''} ${item.variety ? `<span style="font-size: 8px; color: #6366f1;">(${item.variety})</span>` : ''}</div>
                                        ${item.description && item.title && item.description !== item.title ? `<div class="m-item-desc">${item.description}</div>` : ''}
                                        ${item.location ? `<div class="m-item-desc" style="color: #059669;">Loc: ${item.location}</div>` : ''}
                                    </td>
                                    <td class="text-center">${item.hsnCode || item.item?.hsnCode || ''}</td>
                                    <td class="text-center">${item.unit || item.item?.unit || 'Nos'}</td>
                                    <td class="text-right">${item.quantity || 0}</td>
                                    <td class="text-right">${fmt(item.rate)}</td>
                                    ${showDiscount ? `<td class="text-right">${fmt(item.discount || 0)}</td>` : ''}
                                    <td class="text-right">${fmt(taxableValue)}</td>
                                    <td class="text-center">${item.gstRate || 0}%</td>
                                    <td class="text-right" style="font-weight:600">${fmt(totalAmount)}</td>
                                </tr>`;
    }).join('');

    // Filler rows (exact same as ModernTemplate line 291-298)
    const fillerCount = Math.max(0, ITEMS_PER_PAGE - items.length);
    const fillerHtml = Array.from({ length: fillerCount }).map(() => `
                                <tr>
                                    <td class="text-center" style="height:22px">&nbsp;</td>
                                    <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
                                    ${showDiscount ? `<td>&nbsp;</td>` : ''}
                                    <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
                                </tr>`).join('');

    // Tax breakup HTML (same as ModernTemplate line 327-335)
    const taxBreakupHtml = hsnRows.map(row => `
                                            <tr>
                                                <td class="text-center">${row.taxRate}%</td>
                                                <td class="text-right">${fmt(row.taxableValue)}</td>
                                                <td class="text-right">${fmt(row.cgst)}</td>
                                                <td class="text-right">${fmt(row.sgst)}</td>
                                                <td class="text-right" style="font-weight:600">${fmt(row.totalTax)}</td>
                                            </tr>`).join('');

    const hasBank = company.bankName || company.accountNumber || company.ifscCode || company.upiId;

    // ────────────────────────────────────────────────────────────
    // CSS: Exact copy of ModernTemplate.tsx lines 31-157
    // HTML: Exact copy of ModernTemplate.tsx lines 160-436
    // ────────────────────────────────────────────────────────────
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice ${invoice.invoiceNumber || ''}</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }

        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            background: #fff;
            color: #1a1a2e;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }

        @media print {
          body { margin: 0; padding: 0; }
          .modern-page { box-shadow: none !important; margin: 0 !important; border: none !important; padding: 12mm 14mm !important; }
          @page { size: A4; margin: 0; }
        }

        .modern-page {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          max-width: 210mm;
          min-height: 297mm;
          margin: 0 auto;
          background: #fff;
          color: #1a1a2e;
          font-size: 10.5px;
          line-height: 1.35;
          padding: 18px 24px;
          display: flex;
          flex-direction: column;
          position: relative;
        }

        /* ── Header ── */
        .m-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 2px solid #e8e8ef; }
        .m-company-section { display: flex; gap: 12px; align-items: flex-start; flex: 1; }
        .m-logo { width: 52px; height: 52px; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%); border-radius: 12px; display: flex; align-items: center; justify-content: center; color: white; font-size: 18px; font-weight: 800; letter-spacing: -1px; flex-shrink: 0; box-shadow: 0 4px 12px rgba(99,102,241,0.35); overflow: hidden; }
        .m-logo img { width: 100%; height: 100%; object-fit: contain; border-radius: 12px; }
        .m-company-name { font-size: 17px; font-weight: 700; color: #1a1a2e; margin-bottom: 3px; }
        .m-company-detail { font-size: 10px; color: #6b7280; line-height: 1.5; }
        .m-invoice-meta { text-align: right; }
        .m-badge { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; padding: 7px 16px; border-radius: 8px; font-size: 10px; font-weight: 700; letter-spacing: 1.5px; display: inline-block; margin-bottom: 6px; box-shadow: 0 3px 10px rgba(99,102,241,0.3); }
        .m-inv-number { font-size: 14px; font-weight: 600; color: #1a1a2e; margin-bottom: 3px; }
        .m-inv-dates { font-size: 9px; color: #6b7280; line-height: 1.5; }

        /* ── Place of Supply ── */
        .m-supply { background: #fef3c7; border-left: 3px solid #f59e0b; padding: 7px 12px; margin-bottom: 14px; border-radius: 0 4px 4px 0; display: flex; gap: 8px; align-items: center; }
        .m-supply-label { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #92400e; }
        .m-supply-value { font-size: 11px; font-weight: 600; color: #78350f; }

        /* ── Billing cards ── */
        .m-billing { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 14px; }
        .m-billing-box { background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border-radius: 8px; padding: 10px 12px; border: 1px solid #e2e8f0; }
        .m-billing-label { font-size: 7px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #6366f1; margin-bottom: 4px; }
        .m-billing-name { font-size: 11px; font-weight: 600; color: #1a1a2e; margin-bottom: 3px; }
        .m-billing-details { font-size: 9px; color: #6b7280; line-height: 1.4; }

        /* ── Transport ── */
        .m-transport { background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 1px solid #86efac; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; }
        .m-transport-title { font-size: 7px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #166534; margin-bottom: 6px; padding-bottom: 3px; border-bottom: 1px dashed #86efac; }
        .m-transport-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 12px; font-size: 9px; color: #166534; }
        .m-transport-grid strong { color: #14532d; }

        /* ── Items table ── */
        .m-items { margin-bottom: 0; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.04); border: 1px solid #e2e8f0; }
        .m-table { width: 100%; border-collapse: collapse; }
        .m-table thead { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); }
        .m-table th { padding: 9px 6px; text-align: left; font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.6px; color: white; }
        .m-table td { padding: 8px 6px; border-bottom: 1px solid #e8e8ef; vertical-align: top; font-size: 10px; }
        .m-table tbody tr:last-child td { border-bottom: none; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .m-item-title { font-weight: 500; color: #1a1a2e; }
        .m-item-desc { font-size: 9px; color: #9ca3af; margin-top: 1px; }

        /* ── GST Breakup ── */
        .m-tax { margin-top: 14px; background: #fef3c7; border-radius: 8px; padding: 12px; }
        .m-tax-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #92400e; margin-bottom: 8px; }
        .m-tax-table { width: 100%; border-collapse: collapse; }
        .m-tax-table th { background: #fbbf24; padding: 7px 6px; text-align: center; font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: #78350f; }
        .m-tax-table td { padding: 7px 6px; border-bottom: 1px solid #fde68a; font-size: 10px; }
        .m-tax-table tbody tr:last-child td { border-bottom: none; }

        /* ── Bottom section ── */
        .m-bottom { display: flex; gap: 18px; margin-top: 14px; }
        .m-left { flex: 1; }

        /* Amount in words */
        .m-words-box { background: #eff6ff; border-left: 4px solid #3b82f6; padding: 8px 10px; border-radius: 0 6px 6px 0; margin-bottom: 8px; }
        .m-words-label { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #1e40af; margin-bottom: 3px; }
        .m-words-value { font-size: 10px; font-weight: 600; color: #1e3a8a; }

        /* Notes */
        .m-notes-box { background: #fffbeb; border-left: 4px solid #f59e0b; padding: 10px 12px; border-radius: 0 6px 6px 0; margin-bottom: 12px; }
        .m-notes-title { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #d97706; margin-bottom: 3px; }
        .m-notes-content { font-size: 10px; color: #92400e; }

        /* Bank card */
        .m-bank-box { background: #f8f9fc; padding: 10px 12px; border-radius: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-start; }
        .m-bank-title { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #667eea; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px solid #e8e8ef; }
        .m-bank-row { display: flex; margin-bottom: 3px; font-size: 10px; }
        .m-bank-label { width: 90px; color: #6b7280; flex-shrink: 0; }
        .m-bank-value { font-weight: 500; color: #1a1a2e; }
        .m-qr-container { text-align: center; margin-left: 16px; }
        .m-qr-code { width: 72px; height: 72px; }
        .m-qr-label { font-size: 8px; color: #64748b; margin-top: 4px; font-weight: 500; }

        /* Totals */
        .m-totals { width: 260px; flex-shrink: 0; }
        .m-totals-box { background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border-radius: 12px; padding: 14px; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.04); }
        .m-total-row { display: flex; justify-content: space-between; padding: 7px 0; font-size: 11px; border-bottom: 1px solid #e8e8ef; }
        .m-total-row:last-child { border-bottom: none; }
        .m-total-label { color: #6b7280; }
        .m-total-value { font-weight: 500; color: #1a1a2e; }
        .m-grand-row { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); margin: 8px -14px -14px; padding: 12px 14px; border-radius: 0 0 12px 12px; border: none; }
        .m-grand-row .m-total-label { font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.9); }
        .m-grand-row .m-total-value { font-size: 14px; font-weight: 800; color: white; }

        /* Footer */
        .m-footer { margin-top: 18px; padding-top: 12px; border-top: 1px solid #e8e8ef; }
        .m-declaration { background: #f8fafc; padding: 10px 12px; border-radius: 8px; margin-bottom: 10px; border: 1px solid #e2e8f0; }
        .m-declaration-title { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #374151; margin-bottom: 4px; }
        .m-declaration-text { font-size: 9px; color: #4b5563; line-height: 1.5; }

        .m-signature { display: flex; justify-content: space-between; margin-top: 16px; }
        .m-sig-box { text-align: center; }
        .m-sig-line { border-top: 1px dashed #94a3b8; margin-top: 45px; padding-top: 6px; font-size: 8px; color: #64748b; }
        .m-sig-label { font-size: 9px; font-weight: 600; color: #374151; }

        .m-footer-note { font-size: 8px; color: #9ca3af; text-align: center; margin-top: 12px; }
        .m-footer-brand { font-size: 8px; color: #64748b; text-align: center; margin-top: 6px; padding: 6px 14px; background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border-radius: 18px; display: inline-block; }
        .m-footer-brand strong { color: #6366f1; font-weight: 700; }

        .m-page-indicator { text-align: right; font-size: 9px; color: #9ca3af; margin-top: 6px; }

        /* Watermark */
        .m-watermark { position: absolute; top: 40%; left: 10%; transform: rotate(-30deg); font-size: 100px; font-weight: 700; color: rgba(102,126,234,0.06); pointer-events: none; user-select: none; white-space: nowrap; z-index: 0; }
    </style>
</head>
<body>
    <div class="modern-page">

        <!-- Watermark -->
        <div class="m-watermark">Accula AI</div>

        <!-- ── Header ── (ModernTemplate line 163-188) -->
        <div class="m-header">
            <div class="m-company-section">
                ${company.logoUrl
            ? `<div class="m-logo"><img src="${company.logoUrl}" alt="Logo"></div>`
            : `<div class="m-logo">${companyInitials}</div>`}
                <div>
                    <div class="m-company-name">${company.name || ''}</div>
                    <div class="m-company-detail">
                        ${[company.address, company.addressLine1, company.addressLine2, company.city, company.state, company.zipcode].filter(Boolean).join(', ')}
                        ${company.gstin ? `<br>GSTIN: ${company.gstin}` : ''}
                        ${(company.email || company.phone) ? `<br>${[company.email, company.phone].filter(Boolean).join(' | ')}` : ''}
                    </div>
                </div>
            </div>
            <div class="m-invoice-meta">
                <div class="m-badge">${invoice.status === 'Proforma' ? 'PRO-FORMA INVOICE' : 'TAX INVOICE'}</div>
                <div class="m-inv-number">${invoice.invoiceNumber || ''}</div>
                <div class="m-inv-dates">
                    Date: ${fmtDate(invoice.issueDate)}<br>
                    ${invoice.dueDate ? `Due: ${fmtDate(invoice.dueDate)}` : ''}
                </div>
            </div>
        </div>

        <!-- ── Place of Supply ── (ModernTemplate line 190-196) -->
        ${(invoice.placeOfSupply || company.state || customer.state) ? `
        <div class="m-supply">
            <span class="m-supply-label">Place of Supply</span>
            <span class="m-supply-value">${invoice.placeOfSupply || customer.state || company.state || ''}</span>
        </div>
        ` : ''}

        <!-- ── Billing Cards ── (ModernTemplate line 198-228) -->
        <div class="m-billing">
            <div class="m-billing-box">
                <div class="m-billing-label">Bill From</div>
                <div class="m-billing-name">${company.name || ''}</div>
                <div class="m-billing-details">
                    ${[company.addressLine1, company.city, company.state].filter(Boolean).join(', ')}
                    ${company.gstin ? `<br>GSTIN: ${company.gstin}` : ''}
                </div>
            </div>
            <div class="m-billing-box">
                <div class="m-billing-label">Bill To</div>
                <div class="m-billing-name">${customer.name || ''}</div>
                <div class="m-billing-details">
                    ${customer.email ? `${customer.email}<br>` : ''}
                    ${[customer.addressLine1, customer.city, customer.state].filter(Boolean).join(', ')}
                    ${customer.gstin ? `<br>GSTIN: ${customer.gstin}` : ''}
                </div>
            </div>
            ${(invoice.shippingName || invoice.shippingAddress) ? `
            <div class="m-billing-box">
                <div class="m-billing-label">Shipped To</div>
                <div class="m-billing-name">${invoice.shippingName || customer.name || ''}</div>
                <div class="m-billing-details">
                    ${invoice.shippingAddress ? `${invoice.shippingAddress}<br>` : ''}
                    ${[invoice.shippingCity, invoice.shippingState, invoice.shippingPincode].filter(Boolean).join(', ')}
                    ${invoice.shippingGstin ? `<br>GSTIN: ${invoice.shippingGstin}` : ''}
                </div>
            </div>
            ` : ''}
        </div>

        <!-- ── Transport ── (ModernTemplate line 230-246) -->
        ${(invoice.vehicleNumber || invoice.driverName || invoice.transporterName || invoice.biltyNumber) ? `
        <div class="m-transport">
            <div class="m-transport-title">Transport Details</div>
            <div class="m-transport-grid">
                ${invoice.truckOwner ? `<div><strong>Owner:</strong> ${invoice.truckOwner}</div>` : ''}
                ${invoice.driverName ? `<div><strong>Driver:</strong> ${invoice.driverName}</div>` : ''}
                ${invoice.driverLicense ? `<div><strong>License:</strong> ${invoice.driverLicense}</div>` : ''}
                ${invoice.driverMobile ? `<div><strong>Mobile:</strong> ${invoice.driverMobile}</div>` : ''}
                ${invoice.vehicleNumber ? `<div><strong>Vehicle:</strong> ${invoice.vehicleNumber}</div>` : ''}
                ${invoice.engineNumber ? `<div><strong>Engine:</strong> ${invoice.engineNumber}</div>` : ''}
                ${invoice.chassisNumber ? `<div><strong>Chassis:</strong> ${invoice.chassisNumber}</div>` : ''}
                ${invoice.transporterName ? `<div><strong>Transporter:</strong> ${invoice.transporterName}</div>` : ''}
                ${invoice.biltyNumber ? `<div><strong>Bilty/LR:</strong> ${invoice.biltyNumber}</div>` : ''}
                ${invoice.brokerName || invoice.broker?.name ? `<div><strong>Broker:</strong> ${invoice.brokerName || invoice.broker?.name}</div>` : ''}
                ${invoice.cd ? `<div><strong>CD:</strong> ${invoice.cd}%</div>` : ''}
                ${invoice.variety ? `<div><strong>Variety:</strong> ${invoice.variety}</div>` : ''}
            </div>
        </div>
        ` : ''}

        <!-- ── Items Table ── (ModernTemplate line 248-301) -->
        <div class="m-items">
            <table class="m-table">
                <thead>
                    <tr>
                        <th style="width: 28px;">#</th>
                        <th>Item Description</th>
                        <th style="width: 60px;">HSN/SAC</th>
                        <th style="width: 38px;">Unit</th>
                        <th style="width: 38px;">Qty</th>
                        <th style="width: 68px;">Rate</th>
                        ${showDiscount ? `<th style="width: 50px;">Disc</th>` : ''}
                        <th style="width: 75px;">Taxable</th>
                        <th style="width: 42px;">GST%</th>
                        <th style="width: 82px;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHtml}
                    ${fillerHtml}
                </tbody>
            </table>
        </div>

        <!-- ── GST Breakup ── (ModernTemplate line 316-339) -->
        ${hsnRows.length > 0 ? `
        <div class="m-tax">
            <div class="m-tax-title">GST Breakup</div>
            <table class="m-tax-table">
                <thead>
                    <tr>
                        <th>GST Rate</th><th>Taxable Value</th><th>CGST</th><th>SGST</th><th>Total Tax</th>
                    </tr>
                </thead>
                <tbody>
                    ${taxBreakupHtml}
                </tbody>
            </table>
        </div>
        ` : ''}

        <!-- ── Bottom: Words + Bank + Totals ── (ModernTemplate line 341-404) -->
        <div class="m-bottom">
            <div class="m-left">
                <div class="m-words-box">
                    <div class="m-words-label">Amount in Words</div>
                    <div class="m-words-value">${amountInWords}</div>
                </div>

                ${invoice.notes ? `
                <div class="m-notes-box">
                    <div class="m-notes-title">Notes</div>
                    <div class="m-notes-content">${invoice.notes}</div>
                </div>
                ` : ''}

                ${hasBank ? `
                <div class="m-bank-box">
                    <div>
                        <div class="m-bank-title">Bank Details for Payment</div>
                        ${company.bankName ? `<div class="m-bank-row"><span class="m-bank-label">Bank Name:</span><span class="m-bank-value">${company.bankName}</span></div>` : ''}
                        ${company.accountHolder ? `<div class="m-bank-row"><span class="m-bank-label">Account Holder:</span><span class="m-bank-value">${company.accountHolder}</span></div>` : ''}
                        ${company.accountNumber ? `<div class="m-bank-row"><span class="m-bank-label">Account No:</span><span class="m-bank-value">${company.accountNumber}</span></div>` : ''}
                        ${company.ifscCode ? `<div class="m-bank-row"><span class="m-bank-label">IFSC:</span><span class="m-bank-value">${company.ifscCode}</span></div>` : ''}
                        ${company.upiId ? `<div class="m-bank-row"><span class="m-bank-label">UPI ID:</span><span class="m-bank-value">${company.upiId}</span></div>` : ''}
                    </div>
                    ${(invoice.qrCodeDataUrl && Number(invoice.totalAmount) < 50000) ? `
                    <div class="m-qr-container">
                        <img src="${invoice.qrCodeDataUrl}" alt="QR Code" class="m-qr-code">
                        <div class="m-qr-label">${company.upiId ? 'Scan to Pay via UPI' : 'Scan to Verify'}</div>
                    </div>
                    ` : ''}
                </div>
                ` : ''}
            </div>

            <div class="m-totals">
                <div class="m-totals-box">
                    <div class="m-total-row">
                        <span class="m-total-label">Subtotal</span>
                        <span class="m-total-value">₹${fmt(invoice.subTotal)}</span>
                    </div>
                    ${invoice.cgst ? `
                    <div class="m-total-row">
                        <span class="m-total-label">CGST</span>
                        <span class="m-total-value">₹${fmt(invoice.cgst)}</span>
                    </div>` : ''}
                    ${invoice.sgst ? `
                    <div class="m-total-row">
                        <span class="m-total-label">SGST</span>
                        <span class="m-total-value">₹${fmt(invoice.sgst)}</span>
                    </div>` : ''}
                    ${invoice.igst ? `
                    <div class="m-total-row">
                        <span class="m-total-label">IGST</span>
                        <span class="m-total-value">₹${fmt(invoice.igst)}</span>
                    </div>` : ''}
                    <div class="m-total-row m-grand-row">
                        <span class="m-total-label">Grand Total</span>
                        <span class="m-total-value">₹${fmt(invoice.totalAmount)}</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- ── Footer ── (ModernTemplate line 406-431) -->
        <div class="m-footer">
            <div class="m-declaration">
                <div class="m-declaration-title">Terms &amp; Conditions</div>
                <div class="m-declaration-text">
                    ${(() => {
            const notes = invoice.notes ? invoice.notes.trim() : '';
            const terms = company.termsAndConditions ? company.termsAndConditions.trim() : '';
            if (notes) return notes.split('\n').filter(Boolean).map(line => `<div>${line}</div>`).join('');
            if (terms) return terms.split('\n').filter(Boolean).map(line => `<div>${line}</div>`).join('');
            return `
                            <div>1. Goods once sold will not be taken back or exchanged.</div>
                            <div>2. Interest 18% p.a. will be charged if payment is not made within the due.</div>
                            <div>3. All disputes are subject to ${company.state || 'local'} jurisdiction only.</div>`;
        })()}
                </div>
            </div>

            <div class="m-signature">
                <div class="m-sig-box">
                    <div class="m-sig-label">Customer Signature</div>
                    <div class="m-sig-line"></div>
                </div>
                <div class="m-sig-box">
                    <div class="m-sig-label">For ${company.name || ''}</div>
                    <div class="m-sig-line">Authorized Signatory</div>
                </div>
            </div>

            <div class="m-footer-note">This is a computer-generated invoice.</div>
            <div style="text-align:center">
                <div class="m-footer-brand">Powered by <strong>${company.brandName || 'Accula AI'}</strong> — Smart Invoice &amp; Transaction Management</div>
            </div>
        </div>

        <!-- Page indicator (ModernTemplate line 434-435) -->
        <div class="m-page-indicator">Page 1 of 1</div>
    </div>
</body>
</html>
    `;
};

export default invoiceTemplate;
