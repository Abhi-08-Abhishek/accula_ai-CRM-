/**
 * Modern GSTR-3B Report Template
 * Professional GST Report Design with HTML/CSS
 */

export const gstr3bTemplate = (report) => {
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
    const outwardSupply = report.outwardSupply || {};
    const itcClaimed = report.itcClaimed || {};
    const availableITC = itcClaimed.availableITC || {};

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GSTR-3B Report - ${report.period}</title>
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
            grid-template-columns: repeat(4, 1fr);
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
            <div class="gst-badge">GSTR-3B REPORT</div>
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
                <div class="summary-label">Net Tax Payable</div>
                <div class="summary-value">₹${formatCurrency(report.totalGST)}</div>
            </div>
            <div class="summary-card">
                <div class="summary-label">Total Outward Supplies</div>
                <div class="summary-value">₹${formatCurrency(report.totalSales)}</div>
            </div>
            <div class="summary-card">
                <div class="summary-label">Eligible ITC</div>
                <div class="summary-value">₹${formatCurrency((availableITC.igst || 0) + (availableITC.cgst || 0) + (availableITC.sgst || 0))}</div>
            </div>
             <div class="summary-card">
                <div class="summary-label">Input Tax Credit (IGST)</div>
                <div class="summary-value">₹${formatCurrency(availableITC.igst)}</div>
            </div>
        </div>

        <!-- Table 3.2 -->
        <div class="section">
            <div class="section-header">
                <div class="section-icon">3.2</div>
                <div>
                    <div class="section-title">Inter-state Supplies</div>
                    <div class="section-subtitle">Table 3.2: Supplies made to unregistered persons, composition taxable persons and UIN holders</div>
                </div>
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Category & Place of Supply</th>
                        <th style="text-align: right;">Total Taxable Value</th>
                        <th style="text-align: right;">Integrated Tax</th>
                    </tr>
                </thead>
                <tbody>
                    <tr style="background: #f1f5f9;">
                        <td class="font-semibold">Supplies to Unregistered Persons</td>
                        <td class="text-right font-semibold">₹${formatCurrency(report.inwardSupply?.unregistered?.taxableValue)}</td>
                        <td class="text-right font-semibold">₹${formatCurrency(report.inwardSupply?.unregistered?.igst)}</td>
                    </tr>
                    ${(report.inwardSupply?.unregistered?.details || []).map(d => `
                    <tr>
                        <td style="padding-left: 20px;">• ${d.pos.charAt(0).toUpperCase() + d.pos.slice(1)}</td>
                        <td class="text-right">₹${formatCurrency(d.txval)}</td>
                        <td class="text-right">₹${formatCurrency(d.iamt)}</td>
                    </tr>
                    `).join('')}

                    <tr style="background: #f1f5f9;">
                        <td class="font-semibold">Supplies to Composition Taxable Persons</td>
                        <td class="text-right font-semibold">₹${formatCurrency(report.inwardSupply?.composition?.taxableValue)}</td>
                        <td class="text-right font-semibold">₹${formatCurrency(report.inwardSupply?.composition?.igst)}</td>
                    </tr>
                    ${(report.inwardSupply?.composition?.details || []).map(d => `
                    <tr>
                        <td style="padding-left: 20px;">• ${d.pos.charAt(0).toUpperCase() + d.pos.slice(1)}</td>
                        <td class="text-right">₹${formatCurrency(d.txval)}</td>
                        <td class="text-right">₹${formatCurrency(d.iamt)}</td>
                    </tr>
                    `).join('')}

                    <tr style="background: #f1f5f9;">
                        <td class="font-semibold">Supplies to UIN holders</td>
                        <td class="text-right font-semibold">₹${formatCurrency(report.inwardSupply?.uinHolders?.taxableValue)}</td>
                        <td class="text-right font-semibold">₹${formatCurrency(report.inwardSupply?.uinHolders?.igst)}</td>
                    </tr>
                    ${(report.inwardSupply?.uinHolders?.details || []).map(d => `
                    <tr>
                        <td style="padding-left: 20px;">• ${d.pos.charAt(0).toUpperCase() + d.pos.slice(1)}</td>
                        <td class="text-right">₹${formatCurrency(d.txval)}</td>
                        <td class="text-right">₹${formatCurrency(d.iamt)}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <!-- Table 4 -->
        <div class="section">
            <div class="section-header">
                <div class="section-icon">4</div>
                <div>
                    <div class="section-title">Eligible ITC</div>
                    <div class="section-subtitle">Table 4: Details of eligible Input Tax Credit</div>
                </div>
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Details</th>
                        <th style="text-align: right;">IGST</th>
                        <th style="text-align: right;">CGST</th>
                        <th style="text-align: right;">SGST</th>
                        <th style="text-align: right;">Cess</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="font-semibold">(A) ITC Available (whether in full or part)</td>
                        <td class="text-right"></td>
                        <td class="text-right"></td>
                        <td class="text-right"></td>
                        <td class="text-right"></td>
                    </tr>
                    <tr>
                        <td style="padding-left: 20px;">(2) Import of Services</td>
                        <td class="text-right">₹${formatCurrency(itcClaimed.importServices?.igst)}</td>
                        <td class="text-right">₹0.00</td>
                        <td class="text-right">₹0.00</td>
                        <td class="text-right">₹${formatCurrency(itcClaimed.importServices?.cess)}</td>
                    </tr>
                    <tr>
                        <td style="padding-left: 20px;">(5) All other ITC</td>
                        <td class="text-right">₹${formatCurrency((availableITC.igst || 0) - (itcClaimed.importServices?.igst || 0))}</td>
                        <td class="text-right">₹${formatCurrency(availableITC.cgst)}</td>
                        <td class="text-right">₹${formatCurrency(availableITC.sgst)}</td>
                        <td class="text-right">₹${formatCurrency((availableITC.cess || 0) - (itcClaimed.importServices?.cess || 0))}</td>
                    </tr>
                    <tr style="background: #f1f5f9;">
                        <td class="font-semibold">(C) Net ITC Available (A) - (B)</td>
                        <td class="text-right font-semibold">₹${formatCurrency(availableITC.igst)}</td>
                        <td class="text-right font-semibold">₹${formatCurrency(availableITC.cgst)}</td>
                        <td class="text-right font-semibold">₹${formatCurrency(availableITC.sgst)}</td>
                        <td class="text-right font-semibold">₹${formatCurrency(availableITC.cess)}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Table 5 -->
        <div class="section">
            <div class="section-header">
                <div class="section-icon">5</div>
                <div>
                    <div class="section-title">Exempt/Nil-Rated Inward Supplies</div>
                    <div class="section-subtitle">Table 5: Values of exempt, nil-rated and non-GST inward supplies</div>
                </div>
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Nature of Supplies</th>
                        <th style="text-align: right;">Inter-state Supplies</th>
                        <th style="text-align: right;">Intra-state Supplies</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Supplies from Composition Dealers, Exempt/Nil-Rated and Non-GST inward supplies</td>
                        <td class="text-right">₹${formatCurrency(report.taxPayable?.interstate)}</td>
                        <td class="text-right">₹${formatCurrency(report.taxPayable?.intrastate)}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Verification Section (Signatures) -->
        <div style="margin-top: 60px; page-break-inside: avoid;">
            <div style="display: flex; justify-content: space-between; align-items: flex-end;">
                <div style="text-align: left; width: 45%;">
                    <div style="font-size: 11px; font-weight: 600; margin-bottom: 40px; border-bottom: 1px dashed #9ca3af; padding-bottom: 5px;">Verification</div>
                    <p style="font-size: 10px; color: #4b5563;">I hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.</p>
                </div>
                <div style="text-align: center; width: 35%;">
                    <div style="height: 60px;"></div>
                    <div style="border-top: 1px solid #1a1a2e; padding-top: 5px; font-size: 11px; font-weight: 700;">Authorized Signatory</div>
                    <div style="font-size: 9px; color: #6b7280;">(Name & Designation)</div>
                </div>
            </div>
        </div>

        <!-- Footer -->
        <div class="footer">
            <div class="generated-info">
                <span>Generated: ${report.generatedAt ? new Date(report.generatedAt).toLocaleString('en-IN') : 'N/A'}</span>
                <span class="status-badge status-${(report.status || 'draft').toLowerCase()}">${report.status || 'Draft'}</span>
            </div>
            <div class="footer-note">This is a system-generated GSTR-3B report for internal use and filing reference.</div>
            <div class="footer-brand">Powered by <strong>Accula AI</strong> — GST Compliance Made Simple</div>
        </div>
    </div>
</body>
</html>
    `;
};

export default gstr3bTemplate;
