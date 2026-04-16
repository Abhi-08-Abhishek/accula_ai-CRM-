/**
 * Classic Invoice Template — Backend HTML mirror of ClassicTemplate.tsx
 * Tally/Busy style, black & white, bordered tables
 */

import { numberToWords } from '../../utils/invoice/currencyUtils.js';

export const classicInvoiceTemplate = (invoice) => {
    const fmt = (v) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0);

    const fmtDate = (d) => {
        if (!d) return '';
        return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    const fmtTime = (d) => {
        if (!d) return '';
        return new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const company = invoice.company || {};
    const customer = invoice.customer || {};
    const items = invoice.items || [];
    const ITEMS_PER_PAGE = 8;
    const amountInWords = numberToWords(invoice.totalAmount);
    const qrUrl = invoice.qrCodeDataUrl; // Passed from generator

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
                    ${company.website ? `<div class="c-company-detail">${company.website}</div>` : ''}
                </div>
                <div class="c-header-right"><i>Original Copy</i></div>
            </div>

            <!-- Details Grid -->
            <div class="c-details-grid">
                <div>
                    <div class="kv-row"><span class="kv-label">Invoice No.</span><span>:</span><span class="kv-value">${invoice.invoiceNumber || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Date</span><span>:</span><span class="kv-value">${fmtDate(invoice.issueDate)} ${fmtTime(invoice.issueDate)}</span></div>
                    <div class="kv-row"><span class="kv-label">Due Date</span><span>:</span><span class="kv-value">${fmtDate(invoice.dueDate)}</span></div>
                    <div class="kv-row"><span class="kv-label">Place of Supply</span><span>:</span><span class="kv-value">${invoice.placeOfSupply || company.state || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Vehicle No.</span><span>:</span><span class="kv-value">${invoice.vehicleNumber || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">License No.</span><span>:</span><span class="kv-value">${invoice.driverLicense || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Mobile</span><span>:</span><span class="kv-value">${invoice.driverMobile || ''}</span></div>
                </div>
                <div>
                    <div class="kv-row"><span class="kv-label">Sale Order No.</span><span>:</span><span class="kv-value">${invoice.saleOrderNumber || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Reference No.</span><span>:</span><span class="kv-value">${invoice.referenceNumber || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Transporter</span><span>:</span><span class="kv-value">${invoice.transporterName || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Bilty Number</span><span>:</span><span class="kv-value">${invoice.biltyNumber || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Engine No.</span><span>:</span><span class="kv-value">${invoice.engineNumber || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Chassis No.</span><span>:</span><span class="kv-value">${invoice.chassisNumber || ''}</span></div>
                    <div class="kv-row"><span class="kv-label">Currency</span><span>:</span><span class="kv-value">${invoice.currency || 'INR'}</span></div>
                </div>
            </div>

            <!-- Party Grid -->
            <div class="c-party-grid">
                <div class="c-party-box">
                    <div class="c-party-title">Billed To</div>
                    <div class="c-party-name">${customer.name || '-'}</div>
                    <div class="c-address-line">${customer.addressLine1 || ''}</div>
                    <div class="c-address-line">${[customer.city, customer.state].filter(Boolean).join(', ')}</div>
                </div>
                <div class="c-party-box">
                    <div class="c-party-title">Shipped To</div>
                    <div class="c-party-name">${invoice.shippingName || customer.name || '-'}</div>
                    <div class="c-address-line">${invoice.shippingAddress || customer.addressLine1 || ''}</div>
                    <div class="c-address-line">${[invoice.shippingCity || customer.city, invoice.shippingState || customer.state, invoice.shippingPincode].filter(Boolean).join(', ')}</div>
                </div>
            </div>

            <div class="c-party-contact-row">
                <div class="c-party-contact-cell"><strong>Mobile:</strong> ${customer.phone || ''} &nbsp; <strong>GSTIN:</strong> ${customer.gstin || ''}</div>
                <div class="c-party-contact-cell"><strong>Mobile:</strong> ${invoice.shippingPhone || ''} &nbsp; <strong>GSTIN:</strong> ${invoice.shippingGstin || ''}</div>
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
                <!-- HSN Summary -->
                ${hsnRows.length > 0 ? `
                    <table class="c-hsn-table" style="margin-top: 5px;">
                        <thead>
                            <tr>
                                <th>HSN/SAC</th><th>Tax%</th><th>Qty</th><th>UQC</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>Total Tax</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${hsnRows.map(row => `
                                <tr>
                                    <td class="text-center">${row.hsn}</td>
                                    <td class="text-center">${row.taxRate}%</td>
                                    <td class="text-center">${row.qty}</td>
                                    <td class="text-center">${row.unit}</td>
                                    <td class="text-right">${fmt(row.taxable)}</td>
                                    <td class="text-right">${fmt(row.cgst)}</td>
                                    <td class="text-right">${fmt(row.sgst)}</td>
                                    <td class="text-right">${fmt(row.totalTax)}</td>
                                </tr>`).join('')}
                            <tr style="font-weight: 600;">
                                <td colspan="4" class="text-center">Total</td>
                                <td class="text-right">${fmt(hsnRows.reduce((a, r) => a + r.taxable, 0))}</td>
                                <td class="text-right">${fmt(hsnRows.reduce((a, r) => a + r.cgst, 0))}</td>
                                <td class="text-right">${fmt(hsnRows.reduce((a, r) => a + r.sgst, 0))}</td>
                                <td class="text-right">${fmt(hsnRows.reduce((a, r) => a + r.totalTax, 0))}</td>
                            </tr>
                        </tbody>
                    </table>
                ` : ''}

                <div class="c-grand-total">
                    <span style="margin-right: 30px;">Grand Total ₹</span>
                    <span>${fmt(invoice.totalAmount)}</span>
                </div>

                <div class="c-words"><strong>Rupees:</strong> ${amountInWords}</div>

                <div class="c-bank">
                    <div>
                        <div style="font-weight:700; margin-bottom:4px; text-transform:uppercase;">Bank Details :</div>
                        <div><strong>Bank Name:</strong> ${company.bankName || ''}</div>
                        <div><strong>A/C No:</strong> ${company.accountNumber || ''}</div>
                        <div><strong>IFS Code:</strong> ${company.ifscCode || ''}</div>
                        <div><strong>Branch:</strong> ${company.accountHolder || ''}</div>
                        <div><strong>UPI ID:</strong> ${company.upiId || ''}</div>
                    </div>
                    ${qrUrl ? `<div class="text-center"><img src="${qrUrl}" class="c-qr-code"><div>Scan to Pay via UPI</div></div>` : ''}
                </div>

                <div class="c-footer">
                    <div class="c-footer-left">
                        <div style="font-weight:700; margin-bottom:4px;">Terms & Conditions</div>
                        <div style="line-height:1.4; font-size: 9px;">
                            ${(() => {
                    const notes = invoice.notes ? invoice.notes.trim() : '';
                    const terms = company.termsAndConditions ? company.termsAndConditions.trim() : '';
                    if (notes) return notes.split('\n').filter(Boolean).map(line => `<div>${line}</div>`).join('');
                    if (terms) return terms.split('\n').filter(Boolean).map(line => `<div>${line}</div>`).join('');
                    return `
                                    <div>1. Goods once sold will not be taken back or exchanged.</div>
                                    <div>2. Interest 18% p.a. will be charged if payment is not made within the due.</div>
                                    <div>3. All disputes are subject to ${company.city || company.state || 'local'} jurisdiction only.</div>`;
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
    <title>Classic Invoice ${invoice.invoiceNumber || ''}</title>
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

        /* Watermark */
        .c-watermark { position: absolute; top: 40%; left: 10%; transform: rotate(-30deg); font-size: 100px; font-weight: 700; color: rgba(0,0,0,0.04); pointer-events: none; user-select: none; white-space: nowrap; z-index: 0; }

        /* Header */
        .c-header { display: flex; align-items: flex-start; gap: 14px; border-bottom: 2px solid #1a1a1a; padding-bottom: 10px; margin-bottom: 8px; }
        .c-logo { width: 70px; height: 70px; border: 1px solid #ccc; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #999; flex-shrink: 0; background: #f9f9f9; border-radius: 4px; overflow: hidden; }
        .c-logo img { width: 100%; height: 100%; object-fit: contain; }
        .c-company-info { flex: 1; }
        .c-company-name { font-size: 16px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
        .c-company-detail { font-size: 10px; color: #444; margin-top: 2px; }
        .c-header-right { text-align: right; font-size: 10px; color: #444; }

        /* Grid / Tables */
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

        .c-table, .c-hsn-table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 0; }
        .c-table th, .c-table td, .c-hsn-table th, .c-hsn-table td { border: 1px solid #333; padding: 5px 8px; }
        .c-table th, .c-hsn-table th { background: #f0f0f0; font-weight: 600; text-transform: uppercase; font-size: 10px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }

        /* Totals */
        .c-grand-total { display: flex; justify-content: flex-end; font-weight: 700; font-size: 13px; padding: 8px 10px; border: 1px solid #333; border-top: none; background: #f5f5f5; }
        .c-words { border: 1px solid #333; border-top: none; padding: 6px 14px; font-size: 10.5px; font-weight: 500; }
        .c-bank { border: 1px solid #333; border-top: none; padding: 10px 14px; font-size: 10.5px; display: flex; justify-content: space-between; align-items: flex-start; }

        .c-qr-code { width: 80px; height: 80px; border: 1px solid #eee; padding: 4px; background: #fff; }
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

export default classicInvoiceTemplate;
