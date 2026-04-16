/**
 * Generic Document Template — For Estimates, Sales Orders, and Invoices
 * Tally/Busy style, black & white, bordered tables
 */

import { numberToWords } from '../../utils/invoice/currencyUtils.js';

export const genericDocumentTemplate = (data, title = 'Invoice') => {
    const fmt = (v) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0);

    const fmtDate = (d) => {
        if (!d) return '';
        return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    const fmtTime = (d) => {
        if (!d) return '';
        return new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const company = data.company || {};
    const customer = data.customer || data.vendor || {};
    const items = data.items || [];
    const ITEMS_PER_PAGE = 8;
    const amountInWords = numberToWords(data.totalAmount);
    const qrUrl = data.qrCodeDataUrl;

    const docNumber = data.estimateNumber || data.orderNumber || data.invoiceNumber || data.poNumber || '';
    const docDate = data.date || data.issueDate || new Date();

    // Discount column
    const showDiscount = items.some(it => Number(it.discount || 0) > 0);

    // HSN / Tax breakup
    const taxMap = {};
    items.forEach(item => {
        const rate = item.gstRate || item.taxRate || 0;
        const qty = Number(item.quantity || 0);
        const taxableValue = (qty * Number(item.rate || 0)) - Number(item.discount || 0);
        const gstAmount = (taxableValue * rate) / 100;
        const hsn = item.hsnCode || item.hsn || '-';
        const key = hsn + '_' + rate;

        if (!taxMap[key]) {
            taxMap[key] = { hsn: hsn, taxRate: rate, qty: 0, unit: item.unit || 'Nos', taxable: 0, cgst: 0, sgst: 0, totalTax: 0 };
        }
        taxMap[key].qty += qty;
        taxMap[key].taxable += taxableValue;
        taxMap[key].cgst += gstAmount / 2;
        taxMap[key].sgst += gstAmount / 2;
        taxMap[key].totalTax += gstAmount;
    });
    const hsnRows = Object.values(taxMap);

    // Pagination logic
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE) || 1;
    const pages = [];

    for (let p = 0; p < totalPages; p++) {
        const start = p * ITEMS_PER_PAGE;
        const pageItems = items.slice(start, start + ITEMS_PER_PAGE);
        const pageSubtotal = pageItems.reduce((sum, it) => {
            const line = (Number(it.rate) || 0) * (Number(it.quantity) || 0);
            return sum + line - Number(it.discount || 0);
        }, 0);

        pages.push({
            pageNumber: p + 1,
            totalPages,
            items: pageItems,
            pageSubtotal,
            isLastPage: p === totalPages - 1,
            startIndex: start
        });
    }

    const renderPage = (page) => {
        const itemsHtml = page.items.map((item, index) => {
            const amount = (Number(item.quantity || 0) * Number(item.rate || 0)) - Number(item.discount || 0);
            return `
                <tr>
                    <td class="text-center">${page.startIndex + index + 1}</td>
                    <td>
                        <div style="font-weight: 500;">${item.title || item.description || '-'}</div>
                        ${item.description && item.title && item.description !== item.title ? `<div style="font-size: 9px; color: #666;">${item.description}</div>` : ''}
                    </td>
                    <td class="text-center">${item.hsnCode || item.hsn || '-'}</td>
                    <td class="text-center">${item.quantity || 0}</td>
                    <td class="text-center">${item.unit || 'Nos'}</td>
                    <td class="text-right">${fmt(item.rate)}</td>
                    ${showDiscount ? `<td class="text-right">${fmt(item.discount || 0)}</td>` : ''}
                    <td class="text-right">${fmt(amount)}</td>
                </tr>`;
        }).join('');

        const fillerCount = Math.max(0, ITEMS_PER_PAGE - page.items.length);
        const fillerHtml = Array.from({ length: fillerCount }).map(() => `
            <tr>
                <td class="text-center" style="height: 22px;">&nbsp;</td>
                <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
                ${showDiscount ? `<td>&nbsp;</td>` : ''}
                <td>&nbsp;</td>
            </tr>`).join('');

        return `
        <div class="classic-page ${!page.isLastPage ? 'page-break' : ''}">
            <div class="c-watermark">Accula AI</div>

            <!-- Header -->
            <div class="c-header">
                <div class="c-logo">
                    ${company.logoUrl ? `<img src="${company.logoUrl}" alt="Logo">` : 'Logo'}
                </div>
                <div class="c-company-info">
                    <div class="c-company-name">${company.name || ''}</div>
                    <div class="c-company-detail">${[company.addressLine1, company.addressLine2, company.city, company.state, company.zipcode].filter(Boolean).join(', ')}</div>
                    ${company.gstin ? `<div class="c-company-detail"><strong>GSTIN :</strong> ${company.gstin}</div>` : ''}
                    ${company.phone ? `<div class="c-company-detail"><strong>Tel :</strong> ${company.phone}</div>` : ''}
                </div>
                <div class="c-header-right">
                    <div style="font-size: 14px; font-weight: 700; text-transform: uppercase;">${title}</div>
                    <div style="font-size: 9px; color: #666;">Original Copy</div>
                </div>
            </div>

            <!-- Details Grid -->
            <div class="c-details-grid">
                <div>
                    <div class="kv-row"><span class="kv-label">${title} No.</span><span>:</span><span class="kv-value">${docNumber}</span></div>
                    <div class="kv-row"><span class="kv-label">Date</span><span>:</span><span class="kv-value">${fmtDate(docDate)} ${fmtTime(docDate)}</span></div>
                    <div class="kv-row"><span class="kv-label">Place of Supply</span><span>:</span><span class="kv-value">${data.placeOfSupply || company.state || ''}</span></div>
                    ${data.vehicleNumber ? `<div class="kv-row"><span class="kv-label">Vehicle No.</span><span>:</span><span class="kv-value">${data.vehicleNumber}</span></div>` : ''}
                </div>
                <div>
                    ${data.referenceNumber ? `<div class="kv-row"><span class="kv-label">Ref No.</span><span>:</span><span class="kv-value">${data.referenceNumber}</span></div>` : ''}
                    <div class="kv-row"><span class="kv-label">Currency</span><span>:</span><span class="kv-value">${data.currency || 'INR'}</span></div>
                    ${data.expiryDate ? `<div class="kv-row"><span class="kv-label">Expiry Date</span><span>:</span><span class="kv-value">${fmtDate(data.expiryDate)}</span></div>` : ''}
                </div>
            </div>

            <!-- Party Grid -->
            <div class="c-party-grid">
                <div class="c-party-box">
                    <div class="c-party-title">${title === 'Purchase Order' ? 'Vendor' : 'Billed To'}</div>
                    <div class="c-party-name">${customer.name || '-'}</div>
                    <div class="c-address-line">${customer.addressLine1 || ''}</div>
                    <div class="c-address-line">${[customer.city, customer.state].filter(Boolean).join(', ')}</div>
                </div>
                <div class="c-party-box">
                    <div class="c-party-title">Shipped To</div>
                    <div class="c-party-name">${data.shippingName || customer.name || '-'}</div>
                    <div class="c-address-line">${data.shippingAddress || customer.addressLine1 || ''}</div>
                    <div class="c-address-line">${[data.shippingCity || customer.city, data.shippingState || customer.state, data.shippingPincode].filter(Boolean).join(', ')}</div>
                </div>
            </div>

            <div class="c-party-contact-row">
                <div class="c-party-contact-cell"><strong>Mobile:</strong> ${customer.phone || ''} &nbsp; <strong>GSTIN:</strong> ${customer.gstin || ''}</div>
                <div class="c-party-contact-cell"><strong>Mobile:</strong> ${data.shippingPhone || ''} &nbsp; <strong>GSTIN:</strong> ${data.shippingGstin || ''}</div>
            </div>

            <!-- Items Table -->
            <table class="c-table">
                <thead>
                    <tr>
                        <th style="width: 35px;">S.No</th>
                        <th>Description</th>
                        <th style="width: 70px;">HSN/SAC</th>
                        <th style="width: 50px;">Qty</th>
                        <th style="width: 45px;">Unit</th>
                        <th style="width: 80px;">Rate</th>
                        ${showDiscount ? `<th style="width: 65px;">Disc</th>` : ''}
                        <th style="width: 90px;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHtml}
                    ${fillerHtml}
                    <tr style="font-weight: 700; background: #fafafa;">
                        <td colspan="3" class="text-center">${page.isLastPage ? 'Total' : `Subtotal (Page ${page.pageNumber})`}</td>
                        <td class="text-center">${page.items.reduce((a, it) => a + Number(it.quantity || 0), 0)}</td>
                        <td></td><td></td>
                        ${showDiscount ? `<td></td>` : ''}
                        <td class="text-right">${fmt(page.pageSubtotal)}</td>
                    </tr>
                </tbody>
            </table>

            ${!page.isLastPage ? '<div class="c-continued">Continued on next page...</div>' : ''}

            ${page.isLastPage ? `
                <div class="c-grand-total">
                    <span style="margin-right: 30px;">Total Amount ₹</span>
                    <span>${fmt(data.totalAmount)}</span>
                </div>

                <div class="c-words"><strong>Rupees:</strong> ${amountInWords}</div>

                <div class="c-footer">
                    <div class="c-footer-left">
                        <div style="font-weight:700; margin-bottom:4px;">Notes / Terms</div>
                        <div style="line-height:1.4; font-size: 9px;">
                            ${(() => {
                    const notes = data.notes ? data.notes.trim() : '';
                    const terms = data.terms ? data.terms.trim() : (company.termsAndConditions ? company.termsAndConditions.trim() : '');
                    const combined = [notes, terms].filter(Boolean).join('\n');
                    if (combined) return combined.split('\n').filter(Boolean).map(line => `<div>${line}</div>`).join('');
                    return `<div>1. Valid for 30 days.</div><div>2. Subject to availability.</div>`;
                })()}
                        </div>
                    </div>
                    <div class="c-footer-right">
                        <div style="font-weight:600;">for ${company.name || ''}</div>
                        ${company.signatureUrl ? `<img src="${company.signatureUrl}" style="max-height: 40px; margin-left: auto; margin-top: 6px;">` : ''}
                        <div style="font-weight:700; margin-top: auto;">Authorized Signatory</div>
                    </div>
                </div>
            ` : ''}

            <div class="c-page-indicator">Page ${page.pageNumber} of ${page.totalPages}</div>
        </div>`;
    };

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>${title} ${docNumber}</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Inter', Arial, sans-serif; background: #fff; color: #1a1a1a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }

        @media print {
          @page { size: A4; margin: 0; }
          .classic-page { box-shadow: none !important; margin: 0 !important; border: none !important; }
          .page-break { page-break-after: always; }
        }

        .classic-page {
          max-width: 210mm;
          min-height: 297mm;
          margin: 0 auto;
          background: #fff;
          font-size: 10.5px;
          line-height: 1.35;
          padding: 12px 18px;
          display: flex;
          flex-direction: column;
          position: relative;
          border: 1px solid #e5e7eb;
        }

        .c-watermark { position: absolute; top: 40%; left: 10%; transform: rotate(-30deg); font-size: 100px; font-weight: 700; color: rgba(0,0,0,0.04); pointer-events: none; user-select: none; white-space: nowrap; z-index: 0; }
        .c-header { display: flex; align-items: flex-start; gap: 14px; border-bottom: 2px solid #1a1a1a; padding-bottom: 10px; margin-bottom: 8px; }
        .c-logo { width: 70px; height: 70px; border: 1px solid #ccc; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #999; flex-shrink: 0; background: #f9f9f9; border-radius: 4px; overflow: hidden; }
        .c-logo img { width: 100%; height: 100%; object-fit: contain; }
        .c-company-info { flex: 1; }
        .c-company-name { font-size: 16px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
        .c-company-detail { font-size: 10px; color: #444; margin-top: 2px; }
        .c-header-right { text-align: right; font-size: 10px; color: #444; }

        .c-details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; border: 1px solid #333; padding: 6px 12px; margin-bottom: 5px; }
        .kv-row { display: flex; gap: 4px; margin-bottom: 2px; font-size: 10.5px; }
        .kv-label { font-weight: 600; min-width: 100px; flex-shrink: 0; color: #333; }
        .kv-value { color: #1a1a1a; word-break: break-word; }

        .c-party-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; border: 1px solid #333; margin-bottom: 5px; }
        .c-party-box { padding: 8px 12px; }
        .c-party-box + .c-party-box { border-left: 1px solid #333; }
        .c-party-title { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #555; margin-bottom: 4px; }
        .c-party-name { font-weight: 600; font-size: 11px; }

        .c-party-contact-row { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #333; border-top: none; margin-bottom: 6px; }
        .c-party-contact-cell { padding: 5px 14px; font-size: 10px; border-right: 1px solid #333; }
        .c-party-contact-cell:last-child { border-right: none; }

        .c-table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 0; }
        .c-table th, .c-table td { border: 1px solid #333; padding: 5px 8px; }
        .c-table th { background: #f0f0f0; font-weight: 600; text-transform: uppercase; font-size: 10px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }

        .c-grand-total { display: flex; justify-content: flex-end; font-weight: 700; font-size: 13px; padding: 8px 10px; border: 1px solid #333; border-top: none; background: #f5f5f5; }
        .c-words { border: 1px solid #333; border-top: none; padding: 6px 14px; font-size: 10.5px; font-weight: 500; }
        .c-footer { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #333; border-top: none; flex-grow: 1; min-height: 80px; }
        .c-footer-left { padding: 10px 14px; font-size: 9px; border-right: 1px solid #333; }
        .c-footer-right { padding: 10px 14px; text-align: right; display: flex; flex-direction: column; justify-content: space-between; }
        .c-page-indicator { text-align: right; font-size: 9px; color: #999; margin-top: auto; padding-top: 10px; }
        .c-continued { text-align: center; font-size: 9px; color: #888; font-style: italic; padding: 6px 0; border: 1px solid #333; border-top: none; }
        .c-address-line { line-height: 1.2; margin-top: 1px; }
    </style>
</head>
<body>
    ${pages.map(p => renderPage(p)).join('')}
</body>
</html>
    `;
};
