'use client';

import {
    type ItemPage, type HSNRow,
    fmt, fmtDate, calcLineAmount, hasAnyDiscount,
    numberToWordsIndian, getAutoTerms, buildUpiQrUrl, ITEMS_PER_PAGE,
} from './invoicePrintUtils';

/* ═══════════════════════════════════════════════════
 *  Modern Invoice Template — Premium SaaS style
 *  Gradients, cards, color badges, professional layout
 * ═══════════════════════════════════════════════════ */

interface ModernTemplateProps {
    invoice: any;
    company: any;
    customer: any;
    items: any[];
    pages: ItemPage[];
    hsnRows: HSNRow[];
}

export default function ModernTemplate({ invoice, company, customer, items, pages, hsnRows }: ModernTemplateProps) {
    const showDiscount = hasAnyDiscount(items);
    const qrUrl = buildUpiQrUrl(company, invoice);
    const terms = getAutoTerms(company, invoice);
    const companyInitials = (company?.name || '').split(' ').map((w: string) => w[0]).join('').substring(0, 2).toUpperCase();

    return (
        <>
            <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

        @media print {
          body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
          .modern-page { box-shadow: none !important; margin: 0 !important; border: none !important; padding: 12mm 14mm !important; }
          @page { size: A4; margin: 0; }
          .page-break { page-break-after: always; }
          .page-break:last-child { page-break-after: auto; }
        }

        .modern-page {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          max-width: 210mm;
          min-height: 297mm;
          margin: 20px auto;
          background: #fff;
          color: #1a1a2e;
          font-size: 10.5px;
          line-height: 1.35;
          padding: 18px 24px;
          box-shadow: 0 4px 30px rgba(0,0,0,0.08);
          border: 1px solid #e5e7eb;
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
        .m-table .text-center { text-align: center; }
        .m-table .text-right { text-align: right; }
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
        .m-words-box { background: #eff6ff; border-left: 4px solid #3b82f6; padding: 10px 12px; border-radius: 0 6px 6px 0; margin-bottom: 12px; }
        .m-words-label { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #1e40af; margin-bottom: 3px; }
        .m-words-value { font-size: 11px; font-weight: 600; color: #1e3a8a; }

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

        /* Watermark */
        .m-watermark { position: absolute; top: 40%; left: 10%; transform: rotate(-30deg); font-size: 100px; font-weight: 700; color: rgba(102,126,234,0.06); pointer-events: none; user-select: none; white-space: nowrap; z-index: 0; }

        /* Page indicator */
        .m-page-indicator { text-align: right; font-size: 9px; color: #9ca3af; margin-top: 6px; }
        .m-continued { text-align: center; font-size: 9px; color: #8b5cf6; font-style: italic; padding: 8px 0; }
      `}</style>

            {pages.map((page) => (
                <div key={page.pageNumber} className={`modern-page ${!page.isLastPage ? 'page-break' : ''}`}>

                    {/* Watermark */}
                    <div className="m-watermark">Accula AI</div>

                    {/* ── Header ── */}
                    <div className="m-header">
                        <div className="m-company-section">
                            <div className="m-logo">
                                {company?.logoUrl ? <img src={company.logoUrl} alt="Logo" /> : companyInitials}
                            </div>
                            <div>
                                <div className="m-company-name">{company?.name || ''}</div>
                                <div className="m-company-detail">
                                    {[company?.addressLine1, company?.addressLine2, company?.city, company?.state, company?.zipcode].filter(Boolean).join(', ')}
                                    {company?.gstin && <><br />GSTIN: {company.gstin}</>}
                                    {(company?.email || company?.phone) && (
                                        <><br />{[company.email, company.phone].filter(Boolean).join(' | ')}</>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="m-invoice-meta">
                            <div className="m-badge">{invoice.status === 'Proforma' ? 'PRO-FORMA INVOICE' : 'TAX INVOICE'}</div>
                            <div className="m-inv-number">{invoice.invoiceNumber || ''}</div>
                            <div className="m-inv-dates">
                                Date: {fmtDate(invoice.issueDate)}<br />
                                {invoice.dueDate ? `Due: ${fmtDate(invoice.dueDate)}` : ''}
                            </div>
                        </div>
                    </div>

                    {/* ── Place of Supply ── */}
                    {(invoice.placeOfSupply || company?.state) && (
                        <div className="m-supply">
                            <span className="m-supply-label">Place of Supply</span>
                            <span className="m-supply-value">{invoice.placeOfSupply || customer?.state || company?.state || ''}</span>
                        </div>
                    )}

                    {/* ── Billing Cards ── */}
                    <div className="m-billing">
                        <div className="m-billing-box">
                            <div className="m-billing-label">Bill From</div>
                            <div className="m-billing-name">{company?.name || ''}</div>
                            <div className="m-billing-details">
                                {[company?.addressLine1, company?.city, company?.state].filter(Boolean).join(', ')}
                                {company?.gstin && <><br />GSTIN: {company.gstin}</>}
                            </div>
                        </div>
                        <div className="m-billing-box">
                            <div className="m-billing-label">Bill To</div>
                            <div className="m-billing-name">{customer?.name || ''}</div>
                            <div className="m-billing-details">
                                {customer?.email && <>{customer.email}<br /></>}
                                {[customer?.addressLine1, customer?.city, customer?.state].filter(Boolean).join(', ')}
                                {customer?.gstin && <><br />GSTIN: {customer.gstin}</>}
                            </div>
                        </div>
                        {(invoice.shippingName || invoice.shippingAddress) && (
                            <div className="m-billing-box">
                                <div className="m-billing-label">Shipped To</div>
                                <div className="m-billing-name">{invoice.shippingName || customer?.name || ''}</div>
                                <div className="m-billing-details">
                                    {invoice.shippingAddress && <>{invoice.shippingAddress}<br /></>}
                                    {[invoice.shippingCity, invoice.shippingState, invoice.shippingPincode].filter(Boolean).join(', ')}
                                    {invoice.shippingGstin && <><br />GSTIN: {invoice.shippingGstin}</>}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* ── Transport (only on page 1) ── */}
                    {page.pageNumber === 1 && (invoice.vehicleNumber || invoice.driverName || invoice.transporterName || invoice.biltyNumber) && (
                        <div className="m-transport">
                            <div className="m-transport-title">Transport Details</div>
                            <div className="m-transport-grid">
                                {invoice.truckOwner && <div><strong>Owner:</strong> {invoice.truckOwner}</div>}
                                {invoice.driverName && <div><strong>Driver:</strong> {invoice.driverName}</div>}
                                {invoice.driverLicense && <div><strong>License:</strong> {invoice.driverLicense}</div>}
                                {invoice.driverMobile && <div><strong>Mobile:</strong> {invoice.driverMobile}</div>}
                                {invoice.vehicleNumber && <div><strong>Vehicle:</strong> {invoice.vehicleNumber}</div>}
                                {invoice.engineNumber && <div><strong>Engine:</strong> {invoice.engineNumber}</div>}
                                {invoice.chassisNumber && <div><strong>Chassis:</strong> {invoice.chassisNumber}</div>}
                                {invoice.transporterName && <div><strong>Transporter:</strong> {invoice.transporterName}</div>}
                                {invoice.biltyNumber && <div><strong>Bilty/LR:</strong> {invoice.biltyNumber}</div>}
                            </div>
                        </div>
                    )}

                    {/* ── Items Table ── */}
                    <div className="m-items">
                        <table className="m-table">
                            <thead>
                                <tr>
                                    <th style={{ width: '28px' }}>#</th>
                                    <th>Item Description</th>
                                    <th style={{ width: '60px' }}>HSN/SAC</th>
                                    <th style={{ width: '38px' }}>Unit</th>
                                    <th style={{ width: '38px' }}>Qty</th>
                                    <th style={{ width: '68px' }}>Rate</th>
                                    {showDiscount && <th style={{ width: '50px' }}>Disc</th>}
                                    <th style={{ width: '75px' }}>Taxable</th>
                                    <th style={{ width: '42px' }}>GST%</th>
                                    <th style={{ width: '82px' }}>Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {page.items.map((it: any, i: number) => {
                                    const taxable = calcLineAmount(it);
                                    const gstAmt = (taxable * (it.gstRate || it.taxRate || 0)) / 100;
                                    const total = taxable + gstAmt;
                                    return (
                                        <tr key={i}>
                                            <td className="text-center">{page.startIndex + i + 1}</td>
                                            <td>
                                                <div className="m-item-title">{it.title || it.description || ''}</div>
                                                {it.description && it.title && it.description !== it.title && (
                                                    <div className="m-item-desc">{it.description}</div>
                                                )}
                                            </td>
                                            <td className="text-center">{it.hsnCode || it.hsn || ''}</td>
                                            <td className="text-center">{it.unit || 'Nos'}</td>
                                            <td className="text-right">{it.quantity || 0}</td>
                                            <td className="text-right">{fmt(it.rate || 0)}</td>
                                            {showDiscount && <td className="text-right">{fmt(Number(it.discount || 0))}</td>}
                                            <td className="text-right">{fmt(taxable)}</td>
                                            <td className="text-center">{it.gstRate || it.taxRate || 0}%</td>
                                            <td className="text-right" style={{ fontWeight: 600 }}>{fmt(total)}</td>
                                        </tr>
                                    );
                                })}
                                {/* Filler rows on last page */}
                                {page.isLastPage && Array.from({ length: Math.max(0, ITEMS_PER_PAGE - page.items.length) }).map((_, i) => (
                                    <tr key={`empty-${i}`}>
                                        <td className="text-center" style={{ height: '22px' }}>&nbsp;</td>
                                        <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
                                        {showDiscount && <td>&nbsp;</td>}
                                        <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* ── Page subtotal for non-last pages ── */}
                    {!page.isLastPage && (
                        <>
                            <div style={{ textAlign: 'right', fontWeight: 600, fontSize: '11px', padding: '6px 8px', background: '#f1f5f9', borderRadius: '0 0 8px 8px', border: '1px solid #e2e8f0', borderTop: 'none' }}>
                                Page Subtotal: ₹{fmt(page.pageSubtotal)}
                            </div>
                            <div className="m-continued">Continued on next page...</div>
                        </>
                    )}

                    {/* ── Last page: Tax + Totals + Bank + Footer ── */}
                    {page.isLastPage && (
                        <>
                            {/* GST Breakup */}
                            {hsnRows.length > 0 && (
                                <div className="m-tax">
                                    <div className="m-tax-title">GST Breakup</div>
                                    <table className="m-tax-table">
                                        <thead>
                                            <tr>
                                                <th>GST Rate</th><th>Taxable Value</th><th>CGST</th><th>SGST</th><th>Total Tax</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {hsnRows.map((row, i) => (
                                                <tr key={i}>
                                                    <td className="text-center">{row.taxRate}%</td>
                                                    <td className="text-right">{fmt(row.taxable)}</td>
                                                    <td className="text-right">{fmt(row.cgst)}</td>
                                                    <td className="text-right">{fmt(row.sgst)}</td>
                                                    <td className="text-right" style={{ fontWeight: 600 }}>{fmt(row.totalTax)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* Bottom: words + bank + totals */}
                            <div className="m-bottom">
                                <div className="m-left">
                                    <div className="m-words-box" style={{ padding: '8px 10px', marginBottom: '8px' }}>
                                        <div className="m-words-label">Amount in Words</div>
                                        <div className="m-words-value" style={{ fontSize: '10px' }}>{numberToWordsIndian(invoice.totalAmount || 0)}</div>
                                    </div>

                                    {invoice.notes && (
                                        <div style={{ background: '#fffbeb', borderLeft: '4px solid #f59e0b', padding: '10px 12px', borderRadius: '0 6px 6px 0', marginBottom: 12 }}>
                                            <div style={{ fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#d97706', marginBottom: 3 }}>Notes</div>
                                            <div style={{ fontSize: '10px', color: '#92400e' }}>{invoice.notes}</div>
                                        </div>
                                    )}

                                    <div className="m-bank-box">
                                        <div>
                                            <div className="m-bank-title">Bank Details for Payment</div>
                                            {company?.bankName && <div className="m-bank-row"><span className="m-bank-label">Bank Name:</span><span className="m-bank-value">{company.bankName}</span></div>}
                                            {company?.accountHolder && <div className="m-bank-row"><span className="m-bank-label">Account Holder:</span><span className="m-bank-value">{company.accountHolder}</span></div>}
                                            {company?.accountNumber && <div className="m-bank-row"><span className="m-bank-label">Account No:</span><span className="m-bank-value">{company.accountNumber}</span></div>}
                                            {company?.ifscCode && <div className="m-bank-row"><span className="m-bank-label">IFSC:</span><span className="m-bank-value">{company.ifscCode}</span></div>}
                                            {company?.upiId && <div className="m-bank-row"><span className="m-bank-label">UPI ID:</span><span className="m-bank-value">{company.upiId}</span></div>}
                                        </div>
                                        {qrUrl && (
                                            <div className="m-qr-container">
                                                <img src={qrUrl} alt="Payment QR" className="m-qr-code" />
                                                <div className="m-qr-label">Scan to Pay via UPI</div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="m-totals">
                                    <div className="m-totals-box">
                                        <div className="m-total-row">
                                            <span className="m-total-label">Subtotal</span>
                                            <span className="m-total-value">₹{fmt(invoice.subTotal || 0)}</span>
                                        </div>
                                        {invoice.cgst > 0 && (
                                            <div className="m-total-row">
                                                <span className="m-total-label">CGST</span>
                                                <span className="m-total-value">₹{fmt(invoice.cgst)}</span>
                                            </div>
                                        )}
                                        {invoice.sgst > 0 && (
                                            <div className="m-total-row">
                                                <span className="m-total-label">SGST</span>
                                                <span className="m-total-value">₹{fmt(invoice.sgst)}</span>
                                            </div>
                                        )}
                                        {invoice.igst > 0 && (
                                            <div className="m-total-row">
                                                <span className="m-total-label">IGST</span>
                                                <span className="m-total-value">₹{fmt(invoice.igst)}</span>
                                            </div>
                                        )}
                                        <div className="m-total-row m-grand-row">
                                            <span className="m-total-label">Grand Total</span>
                                            <span className="m-total-value">₹{fmt(invoice.totalAmount || 0)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="m-footer">
                                <div className="m-declaration">
                                    <div className="m-declaration-title">Terms &amp; Conditions</div>
                                    <div className="m-declaration-text">
                                        {terms.map((t, i) => <div key={i}>{t}</div>)}
                                    </div>
                                </div>

                                <div className="m-signature">
                                    <div className="m-sig-box">
                                        <div className="m-sig-label">Customer Signature</div>
                                        <div className="m-sig-line"></div>
                                    </div>
                                    <div className="m-sig-box">
                                        <div className="m-sig-label">For {company?.name || ''}</div>
                                        {company?.signatureUrl && (
                                            <img src={company.signatureUrl} alt="Signature" style={{ maxHeight: 36, marginLeft: 'auto', marginTop: 4 }} />
                                        )}
                                        <div className="m-sig-line">Authorized Signatory</div>
                                    </div>
                                </div>

                                <div className="m-footer-note">This is a computer-generated invoice.</div>
                            </div>
                        </>
                    )}

                    {/* Page counter */}
                    <div className="m-page-indicator">Page {page.pageNumber} of {page.totalPages}</div>
                </div>
            ))}
        </>
    );
}
