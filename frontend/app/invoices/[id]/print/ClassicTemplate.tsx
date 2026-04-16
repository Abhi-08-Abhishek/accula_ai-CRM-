'use client';

import {
    type ItemPage, type HSNRow,
    fmt, fmtDate, fmtTime, calcLineAmount, hasAnyDiscount,
    numberToWordsIndian, getAutoTerms, buildUpiQrUrl, ITEMS_PER_PAGE,
} from './invoicePrintUtils';

/* ═══════════════════════════════════════════════════
 *  Classic Invoice Template — Busy/Tally style
 *  Black & white, bordered tables, print-friendly
 * ═══════════════════════════════════════════════════ */

const KV = ({ label, value }: { label: string; value: string | number | null | undefined }) => (
    <div className="kv-row">
        <span className="kv-label">{label}</span>
        <span className="kv-sep">:</span>
        <span className="kv-value">{value ?? ''}</span>
    </div>
);

interface ClassicTemplateProps {
    invoice: any;
    company: any;
    customer: any;
    items: any[];
    pages: ItemPage[];
    hsnRows: HSNRow[];
}

export default function ClassicTemplate({ invoice, company, customer, items, pages, hsnRows }: ClassicTemplateProps) {
    const showDiscount = hasAnyDiscount(items);
    const qrUrl = buildUpiQrUrl(company, invoice);
    const terms = getAutoTerms(company, invoice);
    const colCount = showDiscount ? 8 : 7;

    return (
        <>
            <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

        @media print {
          body { margin: 0; padding: 0; }
          .no-print { display: none !important; }
          .classic-page { box-shadow: none !important; margin: 0 !important; border: none !important; padding: 10mm 12mm !important; }
          @page { size: A4; margin: 0; }
          .page-break { page-break-after: always; }
          .page-break:last-child { page-break-after: auto; }
        }

        .classic-page {
          font-family: 'Inter', Arial, sans-serif;
          max-width: 210mm;
          min-height: 297mm;
          margin: 20px auto;
          background: #fff;
          color: #1a1a1a;
          font-size: 10.5px;
          line-height: 1.35;
          padding: 12px 18px;
          box-shadow: 0 2px 20px rgba(0,0,0,0.08);
          border: 1px solid #e5e7eb;
          display: flex;
          flex-direction: column;
          position: relative;
        }

        /* Watermark */
        .c-watermark { position: absolute; top: 40%; left: 10%; transform: rotate(-30deg); font-size: 100px; font-weight: 700; color: rgba(0,0,0,0.04); pointer-events: none; user-select: none; white-space: nowrap; z-index: 0; }

        /* ── Header ── */
        .c-header { display: flex; align-items: flex-start; gap: 14px; border-bottom: 2px solid #1a1a1a; padding-bottom: 10px; margin-bottom: 8px; }
        .c-logo { width: 70px; height: 70px; border: 1px solid #ccc; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #999; flex-shrink: 0; background: #f9f9f9; border-radius: 4px; overflow: hidden; }
        .c-logo img { width: 100%; height: 100%; object-fit: contain; }
        .c-company-info { flex: 1; }
        .c-company-name { font-size: 16px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
        .c-company-detail { font-size: 10px; color: #444; margin-top: 2px; }
        .c-header-right { text-align: right; font-size: 10px; color: #444; }

        /* ── KV ── */
        .kv-row { display: flex; gap: 4px; margin-bottom: 2px; font-size: 10.5px; }
        .kv-label { font-weight: 600; min-width: 100px; flex-shrink: 0; color: #333; }
        .kv-sep { flex-shrink: 0; }
        .kv-value { color: #1a1a1a; word-break: break-word; }

        /* ── Details grid ── */
        .c-details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; border: 1px solid #333; padding: 6px 12px; margin-bottom: 5px; }

        /* ── Party ── */
        .c-party-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; border: 1px solid #333; margin-bottom: 5px; }
        .c-party-box { padding: 8px 12px; }
        .c-party-box + .c-party-box { border-left: 1px solid #333; }
        .c-party-title { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #555; margin-bottom: 4px; }
        .c-party-name { font-weight: 600; font-size: 11px; }

        .c-party-contact-row { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #333; border-top: none; margin-bottom: 6px; }
        .c-party-contact-cell { padding: 5px 14px; font-size: 10px; }
        .c-party-contact-cell + .c-party-contact-cell { border-left: 1px solid #333; }

        /* ── Items table ── */
        .c-table { width: 100%; border-collapse: collapse; margin-bottom: 0; font-size: 10.5px; }
        .c-table th, .c-table td { border: 1px solid #333; padding: 5px 8px; }
        .c-table th { background: #f0f0f0; font-weight: 600; text-align: center; font-size: 10px; text-transform: uppercase; }
        .c-table td { vertical-align: top; }
        .c-table .text-right { text-align: right; }
        .c-table .text-center { text-align: center; }

        /* ── HSN table ── */
        .c-hsn-table { width: 100%; border-collapse: collapse; font-size: 10px; }
        .c-hsn-table th, .c-hsn-table td { border: 1px solid #333; padding: 4px 8px; }
        .c-hsn-table th { background: #f0f0f0; font-weight: 600; text-align: center; font-size: 9.5px; }
        .c-hsn-table .text-right { text-align: right; }
        .c-hsn-table .text-center { text-align: center; }

        /* ── Totals ── */
        .c-grand-total { display: flex; justify-content: flex-end; font-weight: 700; font-size: 13px; padding: 8px 10px; border: 1px solid #333; border-top: none; background: #f5f5f5; }
        .c-words { border: 1px solid #333; border-top: none; padding: 6px 14px; font-size: 10.5px; font-weight: 500; }

        /* ── Bank ── */
        .c-bank { border: 1px solid #333; border-top: none; padding: 10px 14px; font-size: 10.5px; display: flex; justify-content: space-between; align-items: flex-start; }
        .c-bank-title { font-weight: 700; margin-bottom: 4px; text-transform: uppercase; font-size: 10.5px; }
        .c-qr-container { text-align: center; margin-left: 20px; }
        .c-qr-code { width: 80px; height: 80px; border: 1px solid #eee; padding: 4px; background: #fff; }
        .c-qr-label { font-size: 8px; color: #666; margin-top: 4px; font-weight: 500; }

        /* ── Footer ── */
        .c-footer { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #333; border-top: none; flex-grow: 1; min-height: 80px; }
        .c-footer-left { padding: 10px 14px; font-size: 10px; border-right: 1px solid #333; }
        .c-footer-left-title { font-weight: 700; margin-bottom: 6px; font-size: 10.5px; }
        .c-footer-right { padding: 10px 14px; text-align: right; display: flex; flex-direction: column; justify-content: space-between; }
        .c-footer-for { font-size: 10.5px; font-weight: 600; }
        .c-footer-sig { font-size: 10.5px; font-weight: 700; margin-top: auto; }

        /* ── Page indicator ── */
        .c-page-indicator { text-align: right; font-size: 9px; color: #999; margin-top: 4px; padding-top: 4px; }
        .c-continued { text-align: center; font-size: 9px; color: #888; font-style: italic; padding: 6px 0; border: 1px solid #333; border-top: none; }
      `}</style>

            {pages.map((page) => (
                <div key={page.pageNumber} className={`classic-page ${!page.isLastPage ? 'page-break' : ''}`}>

                    {/* Watermark */}
                    <div className="c-watermark">Accula AI</div>

                    {/* ── Company Header ── */}
                    <div className="c-header">
                        <div className="c-logo">
                            {company?.logoUrl ? <img src={company.logoUrl} alt="Logo" /> : 'Logo'}
                        </div>
                        <div className="c-company-info">
                            <div className="c-company-name">{company?.name || 'Company Name'}</div>
                            <div className="c-company-detail">
                                {[company?.addressLine1, company?.addressLine2, company?.city, company?.state, company?.zipcode].filter(Boolean).join(', ')}
                            </div>
                            {company?.gstin && <div className="c-company-detail"><strong>GSTIN :</strong> {company.gstin}</div>}
                            {company?.phone && <div className="c-company-detail"><strong>Tel :</strong> {company.phone}</div>}
                            {company?.website && <div className="c-company-detail">{company.website}</div>}
                        </div>
                        <div className="c-header-right">
                            <div style={{ fontStyle: 'italic', color: '#666', fontSize: '10px' }}>Original Copy</div>
                        </div>
                    </div>

                    {/* ── Invoice + Transport Details ── */}
                    <div className="c-details-grid">
                        <div>
                            <KV label="Invoice No." value={invoice.invoiceNumber} />
                            <KV label="Date" value={fmtDate(invoice.issueDate) + (fmtTime(invoice.issueDate) ? ' ' + fmtTime(invoice.issueDate) : '')} />
                            <KV label="Due Date" value={fmtDate(invoice.dueDate)} />
                            <KV label="Place of Supply" value={invoice.placeOfSupply || company?.placeOfSupply || company?.state} />
                            <KV label="Vehicle No." value={invoice.vehicleNumber} />
                            <KV label="License No." value={invoice.driverLicense} />
                            <KV label="Mobile" value={invoice.driverMobile} />
                            <KV label="Driver" value={invoice.driverName} />
                            <KV label="Truck Owner" value={invoice.truckOwner} />
                            <KV label="Sales Person" value={invoice.salesPersonName} />
                        </div>
                        <div>
                            <KV label="Sale Order No." value={invoice.saleOrderNumber} />
                            <KV label="Reference No." value={invoice.referenceNumber} />
                            <KV label="Engine No." value={invoice.engineNumber} />
                            <KV label="Chassis No." value={invoice.chassisNumber} />
                            <KV label="Transporter" value={invoice.transporterName} />
                            <KV label="Transporter Ph." value={invoice.transporterPhone} />
                            <KV label="Bilty Number" value={invoice.biltyNumber} />
                            <KV label="Reverse Charge" value={invoice.reverseCharge ? 'Yes' : 'No'} />
                            <KV label="Currency" value={invoice.currency || 'INR'} />
                        </div>
                    </div>

                    {/* ── Billed To / Shipped To ── */}
                    <div className="c-party-grid">
                        <div className="c-party-box">
                            <div className="c-party-title">Billed To</div>
                            <div className="c-party-name">{customer?.name || '-'}</div>
                            {customer?.addressLine1 && <div>{customer.addressLine1}</div>}
                            {(customer?.city || customer?.state) && <div>{[customer.city, customer.state].filter(Boolean).join(', ')}</div>}
                        </div>
                        <div className="c-party-box">
                            <div className="c-party-title">Shipped To</div>
                            <div className="c-party-name">{invoice.shippingName || customer?.name || '-'}</div>
                            {(invoice.shippingAddress || customer?.addressLine1) && <div>{invoice.shippingAddress || customer?.addressLine1}</div>}
                            {(invoice.shippingCity || invoice.shippingState || customer?.city || customer?.state) && (
                                <div>{[invoice.shippingCity || customer?.city, invoice.shippingState || customer?.state, invoice.shippingPincode].filter(Boolean).join(', ')}</div>
                            )}
                        </div>
                    </div>

                    {/* ── Party contact ── */}
                    <div className="c-party-contact-row">
                        <div className="c-party-contact-cell">
                            <strong>Party Mobile No:</strong> {customer?.phone || ''}&nbsp;&nbsp;
                            <strong>GSTIN/UIN:</strong> {customer?.gstin || ''}
                        </div>
                        <div className="c-party-contact-cell">
                            <strong>Party Mobile No:</strong> {invoice.shippingPhone || ''}&nbsp;&nbsp;
                            <strong>GSTIN/UIN:</strong> {invoice.shippingGstin || ''}
                        </div>
                    </div>

                    {/* ── Items Table ── */}
                    <table className="c-table">
                        <thead>
                            <tr>
                                <th style={{ width: '30px' }}>S.No</th>
                                <th>Description of Goods</th>
                                <th style={{ width: '70px' }}>HSN/SAC</th>
                                <th style={{ width: '55px' }}>Qty</th>
                                <th style={{ width: '45px' }}>Unit</th>
                                <th style={{ width: '75px' }}>Rate</th>
                                {showDiscount && <th style={{ width: '65px' }}>Discount</th>}
                                <th style={{ width: '85px' }}>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {page.items.map((it: any, i: number) => {
                                const amount = calcLineAmount(it);
                                return (
                                    <tr key={i}>
                                        <td className="text-center">{page.startIndex + i + 1}</td>
                                        <td>
                                            <div style={{ fontWeight: 500 }}>{it.title || it.description || '-'}</div>
                                            {it.description && it.title && it.description !== it.title && (
                                                <div style={{ fontSize: '9px', color: '#666' }}>{it.description}</div>
                                            )}
                                        </td>
                                        <td className="text-center">{it.hsnCode || it.hsn || '-'}</td>
                                        <td className="text-center">{it.quantity || 0}</td>
                                        <td className="text-center">{it.unit || 'Nos'}</td>
                                        <td className="text-right">{fmt(it.rate || 0)}</td>
                                        {showDiscount && <td className="text-right">{fmt(Number(it.discount || 0))}</td>}
                                        <td className="text-right">{fmt(amount)}</td>
                                    </tr>
                                );
                            })}
                            {/* Filler rows on last page */}
                            {page.isLastPage && Array.from({ length: Math.max(0, ITEMS_PER_PAGE - page.items.length) }).map((_, i) => (
                                <tr key={`empty-${i}`}>
                                    <td className="text-center" style={{ height: '22px' }}>&nbsp;</td>
                                    <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
                                    {showDiscount && <td>&nbsp;</td>}
                                    <td>&nbsp;</td>
                                </tr>
                            ))}
                            {/* Page subtotal */}
                            <tr style={{ fontWeight: 600 }}>
                                <td className="text-center" colSpan={3}>{page.isLastPage ? 'Total' : `Subtotal (Page ${page.pageNumber})`}</td>
                                <td className="text-center">
                                    {page.items.reduce((a: number, it: any) => a + (it.quantity || 0), 0)}
                                </td>
                                <td></td><td></td>
                                {showDiscount && <td></td>}
                                <td className="text-right" style={{ fontWeight: 700 }}>{fmt(page.pageSubtotal)}</td>
                            </tr>
                        </tbody>
                    </table>

                    {/* ── Continued notice (non-last pages) ── */}
                    {!page.isLastPage && (
                        <div className="c-continued">Continued on next page...</div>
                    )}

                    {/* ── Last page: HSN + Grand Total + Bank + Terms ── */}
                    {page.isLastPage && (
                        <>
                            {/* HSN Summary */}
                            {hsnRows.length > 0 && (
                                <table className="c-hsn-table">
                                    <thead>
                                        <tr>
                                            <th>HSN/SAC</th><th>Tax Rate</th><th>Qty</th><th>UQC</th>
                                            <th>Taxable Amt</th><th>CGST</th><th>SGST</th><th>Total Tax</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {hsnRows.map((row, i) => (
                                            <tr key={i}>
                                                <td className="text-center">{row.hsn}</td>
                                                <td className="text-center">{row.taxRate}%</td>
                                                <td className="text-center">{row.qty}</td>
                                                <td className="text-center">{row.unit}</td>
                                                <td className="text-right">{fmt(row.taxable)}</td>
                                                <td className="text-right">{fmt(row.cgst)}</td>
                                                <td className="text-right">{fmt(row.sgst)}</td>
                                                <td className="text-right">{fmt(row.totalTax)}</td>
                                            </tr>
                                        ))}
                                        <tr style={{ fontWeight: 600 }}>
                                            <td colSpan={4} className="text-center">Total</td>
                                            <td className="text-right">{fmt(hsnRows.reduce((a, r) => a + r.taxable, 0))}</td>
                                            <td className="text-right">{fmt(hsnRows.reduce((a, r) => a + r.cgst, 0))}</td>
                                            <td className="text-right">{fmt(hsnRows.reduce((a, r) => a + r.sgst, 0))}</td>
                                            <td className="text-right">{fmt(hsnRows.reduce((a, r) => a + r.totalTax, 0))}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            )}

                            {/* Grand Total */}
                            <div className="c-grand-total">
                                <span style={{ marginRight: 30 }}>Grand Total ₹</span>
                                <span>{fmt(invoice.totalAmount || 0)}</span>
                            </div>

                            {/* Amount in words */}
                            <div className="c-words">
                                <strong>Rupees:</strong> {numberToWordsIndian(invoice.totalAmount || 0)}
                            </div>

                            {/* Bank Details + QR */}
                            <div className="c-bank">
                                <div>
                                    <div className="c-bank-title">Bank Details :</div>
                                    <div><strong>Bank Name:</strong> {company?.bankName || ''}</div>
                                    <div><strong>A/C No:</strong> {company?.accountNumber || ''}</div>
                                    <div><strong>IFS Code:</strong> {company?.ifscCode || ''}</div>
                                    <div><strong>Branch:</strong> {company?.accountHolder || ''}</div>
                                    <div><strong>UPI:</strong> {company?.upiId || ''}</div>
                                </div>
                                {qrUrl && (
                                    <div className="c-qr-container">
                                        <img src={qrUrl} alt="Payment QR" className="c-qr-code" />
                                        <div className="c-qr-label">Scan to Pay via UPI</div>
                                    </div>
                                )}
                            </div>

                            {/* Terms + Signatory */}
                            <div className="c-footer">
                                <div className="c-footer-left">
                                    <div className="c-footer-left-title">Terms &amp; Conditions</div>
                                    <div style={{ fontSize: '9px', lineHeight: '1.5' }}>
                                        {terms.map((t, i) => <div key={i}>{t}</div>)}
                                    </div>
                                </div>
                                <div className="c-footer-right">
                                    <div className="c-footer-for">for {company?.name || 'Company'}</div>
                                    {company?.signatureUrl && (
                                        <img src={company.signatureUrl} alt="Signature" style={{ maxHeight: 40, marginLeft: 'auto', marginTop: 6 }} />
                                    )}
                                    <div className="c-footer-sig">Authorized Signatory</div>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Page counter */}
                    <div className="c-page-indicator">Page {page.pageNumber} of {page.totalPages}</div>
                </div>
            ))}
        </>
    );
}
