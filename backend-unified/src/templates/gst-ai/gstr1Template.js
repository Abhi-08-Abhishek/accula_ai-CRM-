/**
 * Modern GSTR-1 Report Template
 * Professional GST Report Design with HTML/CSS
 */

export const gstr1Template = (report) => {
    const formatCurrency = (num) => {
        const value = isNaN(Number(num)) ? 0 : Number(num);
        return new Intl.NumberFormat('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(value);
    };

    const formatPeriod = (period) => {
        if (!period) return 'N/A';
        const [month, year] = period.split('-');
        const date = new Date(year, month - 1);
        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    };

    const company = report.company || {};
    const b2bInvoices = report.b2bInvoices || [];
    const b2cInvoices = report.b2cInvoices || [];
    const hsnSummary = report.hsnSummary || [];

    // Generate B2B invoices table
    const b2bHtml = b2bInvoices.length > 0 ? b2bInvoices.map((inv, i) => `
        <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
            <td>${inv.invoiceNumber || 'N/A'}</td>
            <td>${inv.invoiceDate || 'N/A'}</td>
            <td class="gstin">${inv.ctin || 'N/A'}</td>
            <td class="text-right">₹${formatCurrency(inv.taxableValue || 0)}</td>
            <td class="text-right">₹${formatCurrency((inv.cgstAmount || 0) + (inv.sgstAmount || 0) + (inv.igstAmount || 0))}</td>
            <td class="text-right font-semibold">₹${formatCurrency(inv.invoiceValue || 0)}</td>
        </tr>
    `).join('') : '<tr><td colspan="6" class="empty-state">No B2B invoices found for this period</td></tr>';

    // Generate B2C invoices table
    const b2cHtml = b2cInvoices.length > 0 ? b2cInvoices.map((inv, i) => `
        <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
            <td>${inv.placeOfSupply || 'N/A'}</td>
            <td class="text-center">${inv.rate || 0}%</td>
            <td class="text-right">₹${formatCurrency(inv.taxableValue || 0)}</td>
            <td class="text-right">₹${formatCurrency((inv.cgstAmount || 0) + (inv.sgstAmount || 0) + (inv.igstAmount || 0))}</td>
            <td class="text-center">${inv.invoiceCount || 0}</td>
        </tr>
    `).join('') : '<tr><td colspan="5" class="empty-state">No B2C invoices found for this period</td></tr>';

    // Generate HSN summary table
    const hsnHtml = hsnSummary.length > 0 ? hsnSummary.map((hsn, i) => `
        <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
            <td class="hsn-code">${hsn.hsnCode || 'N/A'}</td>
            <td>${(hsn.description || 'N/A').substring(0, 30)}</td>
            <td class="text-center">${hsn.totalQuantity || 0}</td>
            <td class="text-right">₹${formatCurrency(hsn.taxableValue || 0)}</td>
            <td class="text-right font-semibold">₹${formatCurrency((hsn.cgstAmount || 0) + (hsn.sgstAmount || 0) + (hsn.igstAmount || 0))}</td>
        </tr>
    `).join('') : '<tr><td colspan="5" class="empty-state">No HSN summary data found</td></tr>';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GSTR-1 Report - ${report.period}</title>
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
            font-size: 12px;
            line-height: 1.5;
            padding: 0;
        }

        .report-page {
            max-width: 800px;
            margin: 0 auto;
            padding: 35px;
            background: #ffffff;
        }

        /* Header */
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 3px solid #059669;
        }

        .gst-badge {
            background: linear-gradient(135deg, #059669 0%, #047857 100%);
            color: white;
            padding: 12px 30px;
            border-radius: 8px;
            font-size: 18px;
            font-weight: 700;
            letter-spacing: 2px;
            display: inline-block;
            margin-bottom: 15px;
        }

        .period-info {
            font-size: 14px;
            color: #374151;
            font-weight: 500;
        }

        .period-info span {
            color: #059669;
            font-weight: 600;
        }

        /* Company Section */
        .company-section {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
            padding: 20px;
            border-radius: 12px;
            margin-bottom: 25px;
        }

        .company-info h2 {
            font-size: 18px;
            font-weight: 700;
            color: #1a1a2e;
            margin-bottom: 8px;
        }

        .company-info p {
            font-size: 11px;
            color: #6b7280;
            line-height: 1.6;
        }

        .gstin-box {
            background: white;
            padding: 12px 20px;
            border-radius: 8px;
            border: 2px solid #059669;
        }

        .gstin-label {
            font-size: 9px;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #059669;
            font-weight: 600;
        }

        .gstin-value {
            font-size: 14px;
            font-weight: 700;
            color: #1a1a2e;
            letter-spacing: 1px;
        }

        /* Summary Cards */
        .summary-section {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 12px;
            margin-bottom: 30px;
        }

        .summary-card {
            background: #f8fafc;
            padding: 15px;
            border-radius: 10px;
            text-align: center;
            border-left: 4px solid #059669;
        }

        .summary-card.highlight {
            background: linear-gradient(135deg, #059669 0%, #047857 100%);
            border-left: none;
        }

        .summary-card.highlight .summary-label,
        .summary-card.highlight .summary-value {
            color: white;
        }

        .summary-label {
            font-size: 9px;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #6b7280;
            margin-bottom: 5px;
        }

        .summary-value {
            font-size: 14px;
            font-weight: 700;
            color: #1a1a2e;
        }

        /* Section Headers */
        .section {
            margin-bottom: 25px;
        }

        .section-header {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 12px;
            padding-bottom: 8px;
            border-bottom: 2px solid #e5e7eb;
        }

        .section-icon {
            width: 28px;
            height: 28px;
            background: linear-gradient(135deg, #059669 0%, #047857 100%);
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 12px;
            font-weight: 700;
        }

        .section-title {
            font-size: 14px;
            font-weight: 600;
            color: #1a1a2e;
        }

        .section-subtitle {
            font-size: 10px;
            color: #6b7280;
        }

        /* Tables */
        .data-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10px;
        }

        .data-table thead {
            background: linear-gradient(135deg, #059669 0%, #047857 100%);
        }

        .data-table th {
            padding: 10px 8px;
            text-align: left;
            font-size: 9px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: white;
        }

        .data-table th:first-child {
            border-radius: 8px 0 0 0;
        }

        .data-table th:last-child {
            border-radius: 0 8px 0 0;
        }

        .data-table td {
            padding: 10px 8px;
            border-bottom: 1px solid #e5e7eb;
            color: #374151;
        }

        .data-table tr.even { background: #ffffff; }
        .data-table tr.odd { background: #f9fafb; }

        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .font-semibold { font-weight: 600; }

        .gstin { font-family: monospace; font-size: 10px; }
        .hsn-code { font-family: monospace; font-weight: 600; color: #059669; }

        .empty-state {
            text-align: center;
            color: #9ca3af;
            padding: 20px;
            font-style: italic;
        }

        /* Footer */
        .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #e5e7eb;
            text-align: center;
        }

        .footer-note {
            font-size: 9px;
            color: #9ca3af;
            margin-bottom: 5px;
        }

        .footer-brand {
            font-size: 10px;
            color: #6b7280;
        }

        .footer-brand strong {
            color: #059669;
        }

        .generated-info {
            display: flex;
            justify-content: space-between;
            font-size: 9px;
            color: #9ca3af;
            margin-top: 15px;
        }

        .status-badge {
            display: inline-block;
            padding: 3px 10px;
            border-radius: 12px;
            font-size: 9px;
            font-weight: 600;
            text-transform: uppercase;
        }

        .status-draft { background: #fef3c7; color: #92400e; }
        .status-generated { background: #dbeafe; color: #1e40af; }
        .status-filed { background: #d1fae5; color: #065f46; }

        /* Print Styles */
        @media print {
            body { padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .report-page { padding: 15px; max-width: 100%; }
        }

        @page { size: A4; margin: 10mm; }
    </style>
</head>
<body>
    <div class="report-page">
        <!-- Header -->
        <div class="header">
            <div class="gst-badge">GSTR-1 REPORT</div>
            <div class="period-info">
                Period: <span>${formatPeriod(report.period)}</span> | Financial Year: <span>${report.fyYear || 'N/A'}</span>
            </div>
        </div>

        <!-- Company Section -->
        <div class="company-section">
            <div class="company-info">
                <h2>${company.name || 'Company Name'}</h2>
                <p>
                    ${[company.addressLine1, company.addressLine2, company.city, company.state, company.zipcode].filter(Boolean).join(', ') || 'Address not available'}
                </p>
            </div>
            <div class="gstin-box">
                <div class="gstin-label">GSTIN</div>
                <div class="gstin-value">${report.gstin || company.gstin || 'N/A'}</div>
            </div>
        </div>

        <!-- Summary Cards -->
        <div class="summary-section">
            <div class="summary-card highlight">
                <div class="summary-label">Total Sales</div>
                <div class="summary-value">₹${formatCurrency(report.totalSales)}</div>
            </div>
            <div class="summary-card">
                <div class="summary-label">Total GST</div>
                <div class="summary-value">₹${formatCurrency(report.totalGST)}</div>
            </div>
            <div class="summary-card">
                <div class="summary-label">CGST</div>
                <div class="summary-value">₹${formatCurrency(report.cgst)}</div>
            </div>
            <div class="summary-card">
                <div class="summary-label">SGST</div>
                <div class="summary-value">₹${formatCurrency(report.sgst)}</div>
            </div>
            <div class="summary-card">
                <div class="summary-label">IGST</div>
                <div class="summary-value">₹${formatCurrency(report.igst)}</div>
            </div>
        </div>

        <!-- B2B Section -->
        <div class="section">
            <div class="section-header">
                <div class="section-icon">B2B</div>
                <div>
                    <div class="section-title">B2B Invoices</div>
                    <div class="section-subtitle">Business to Business - ${b2bInvoices.length} invoice(s)</div>
                </div>
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Invoice No</th>
                        <th>Date</th>
                        <th>Buyer GSTIN</th>
                        <th style="text-align: right;">Taxable Value</th>
                        <th style="text-align: right;">GST Amount</th>
                        <th style="text-align: right;">Invoice Value</th>
                    </tr>
                </thead>
                <tbody>
                    ${b2bHtml}
                </tbody>
            </table>
        </div>

        <!-- B2C Section -->
        <div class="section">
            <div class="section-header">
                <div class="section-icon">B2C</div>
                <div>
                    <div class="section-title">B2C Invoices</div>
                    <div class="section-subtitle">Business to Consumer - ${b2cInvoices.length} record(s)</div>
                </div>
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Place of Supply</th>
                        <th style="text-align: center;">Rate %</th>
                        <th style="text-align: right;">Taxable Value</th>
                        <th style="text-align: right;">GST Amount</th>
                        <th style="text-align: center;">Invoice Count</th>
                    </tr>
                </thead>
                <tbody>
                    ${b2cHtml}
                </tbody>
            </table>
        </div>

        <!-- HSN Section -->
        <div class="section">
            <div class="section-header">
                <div class="section-icon">HSN</div>
                <div>
                    <div class="section-title">HSN Summary</div>
                    <div class="section-subtitle">Harmonized System Nomenclature - ${hsnSummary.length} item(s)</div>
                </div>
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>HSN Code</th>
                        <th>Description</th>
                        <th style="text-align: center;">Quantity</th>
                        <th style="text-align: right;">Taxable Value</th>
                        <th style="text-align: right;">Total GST</th>
                    </tr>
                </thead>
                <tbody>
                    ${hsnHtml}
                </tbody>
            </table>
        </div>

        <!-- Footer -->
        <div class="footer">
            <div class="generated-info">
                <span>Generated: ${report.generatedAt ? new Date(report.generatedAt).toLocaleString('en-IN') : 'N/A'}</span>
                <span class="status-badge status-${(report.status || 'draft').toLowerCase()}">${report.status || 'Draft'}</span>
            </div>
            <div class="footer-note">This is a system-generated GSTR-1 report for internal use and filing reference.</div>
            <div class="footer-brand">Powered by <strong>Accula AI</strong> — GST Compliance Made Simple</div>
        </div>
    </div>
</body>
</html>
    `;
};

export default gstr1Template;
