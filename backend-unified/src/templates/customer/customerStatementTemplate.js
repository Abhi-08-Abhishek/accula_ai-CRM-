
/**
 * Customer Statement Template
 * Highly professional, industrial-grade account statement for customers.
 */
export const customerStatementTemplate = (data) => {
    const {
        customer,
        company,
        statement,
        period,
        openingBalance = 0,
        closingBalance = 0,
        summary
    } = data;

    const formatDate = (date) => date ? new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
    const formatCurrency = (amt) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amt || 0);

    const rows = statement.map((row, index) => `
        <tr class="${index % 2 === 0 ? '' : 'bg-gray'}">
            <td style="border-left: 3px solid ${row.debit > 0 ? '#ef4444' : row.credit > 0 ? '#10b981' : '#e2e8f0'};">${formatDate(row.date)}</td>
            <td>
                <div class="description">${row.description}</div>
                ${row.reference ? `<div class="reference">Ref: ${row.reference}</div>` : ''}
            </td>
            <td class="text-right">${row.debit > 0 ? formatCurrency(row.debit) : '-'}</td>
            <td class="text-right">${row.credit > 0 ? formatCurrency(row.credit) : '-'}</td>
            <td class="text-right font-bold" style="color: ${row.balance > 0 ? '#ef4444' : '#10b981'};">${formatCurrency(row.balance)}</td>
        </tr>
    `).join('');

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1e293b; margin: 0; padding: 0; line-height: 1.5; background: #fff; }
        .container { padding: 40px; max-width: 1000px; margin: auto; }
        
        /* Header Styling */
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 1px solid #e2e8f0; }
        .brand-section { display: flex; align-items: center; gap: 15px; }
        .logo-placeholder { width: 48px; height: 48px; background: #3b82f6; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 24px; }
        .company-details h1 { margin: 0; font-size: 22px; font-weight: 700; color: #0f172a; }
        .company-details p { margin: 2px 0; font-size: 11px; color: #64748b; }
        
        .statement-meta { text-align: right; }
        .statement-meta h2 { margin: 0; font-size: 28px; font-weight: 800; color: #3b82f6; text-transform: uppercase; letter-spacing: -0.5px; }
        .statement-meta .period { font-size: 13px; font-weight: 600; color: #334155; margin-top: 5px; }
        .statement-meta .date-gen { font-size: 10px; color: #94a3b8; margin-top: 4px; }

        /* Summary Section */
        .info-grid { display: grid; grid-template-columns: 1fr 1.5fr; gap: 40px; margin-bottom: 35px; }
        .info-card h3 { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.05em; margin-bottom: 12px; }
        .customer-details { background: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; }
        .customer-details .name { font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 8px; }
        .customer-details p { margin: 3px 0; font-size: 12px; color: #475569; }
        
        .summary-stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; }
        .stat-box { padding: 15px; border-radius: 12px; border: 1px solid #e2e8f0; }
        .stat-box.highlight { background: #3b82f6; border-color: #3b82f6; color: white; grid-column: span 2; }
        .stat-label { font-size: 10px; font-weight: 600; text-transform: uppercase; opacity: 0.8; margin-bottom: 4px; display: block; }
        .stat-value { font-size: 16px; font-weight: 700; }
        .stat-box.highlight .stat-label { color: rgba(255,255,255,0.9); }
        .stat-box.highlight .stat-value { font-size: 24px; }

        /* Table Styling */
        table { width: 100%; border-collapse: separate; border-spacing: 0; margin-bottom: 40px; }
        th { background: #f1f5f9; color: #475569; font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 12px 15px; text-align: left; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; }
        th:first-child { border-top-left-radius: 8px; border-bottom-left-radius: 8px; border-left: 1px solid #e2e8f0; }
        th:last-child { border-top-right-radius: 8px; border-bottom-right-radius: 8px; border-right: 1px solid #e2e8f0; }
        
        td { padding: 14px 15px; font-size: 12px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
        .bg-gray { background: #f8fafc; }
        .text-right { text-align: right; }
        .font-bold { font-weight: 600; }
        .description { font-weight: 600; color: #1e293b; }
        .reference { font-size: 10px; color: #64748b; margin-top: 2px; }

        /* Footer */
        .footer { margin-top: 60px; padding-top: 30px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: flex-end; }
        .footer-info p { margin: 2px 0; font-size: 11px; color: #64748b; }
        .footer-brand { text-align: right; }
        .footer-brand .accula { font-size: 14px; font-weight: 700; color: #0f172a; }
        .footer-brand span { color: #3b82f6; }
        .computer-gen { font-size: 9px; color: #94a3b8; margin-bottom: 8px; }

        .address-section { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .address-box { width: 45%; }
        .address-box h3 { font-size: 11px; text-transform: uppercase; color: #64748b; margin-bottom: 10px; }
        .customer-name { font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 5px; }
        
        .summary-banner { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: #e2e8f0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; margin-bottom: 30px; }
        .summary-item { background: white; padding: 15px; display: flex; flex-direction: column; }
        .summary-label { font-size: 10px; font-weight: 600; color: #64748b; text-transform: uppercase; margin-bottom: 5px; }
        .summary-value { font-size: 14px; font-weight: 700; color: #1e293b; }
        .summary-value.highlight { color: #3b82f6; }

        @media print {
            .container { padding: 0; }
            body { -webkit-print-color-adjust: exact; }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="statement-title">
                <h2>Account Statement</h2>
                <div class="period">${period.from ? formatDate(period.from) : 'Beginning'} - ${period.to ? formatDate(period.to) : 'Present'}</div>
                <div style="margin-top: 10px; font-size: 11px; color: #64748b;">
                    Generated on ${new Date().toLocaleString('en-IN')}
                </div>
            </div>
            <div class="brand-section">
                <div class="company-details" style="text-align: right;">
                    <h1>${company.name}</h1>
                    <p>${company.address || ''}</p>
                    <p>${company.city || ''}, ${company.state || ''} ${company.pincode || ''}</p>
                    <p>GSTIN: ${company.gstin || 'N/A'}</p>
                </div>
            </div>
        </div>

        <div class="address-section">
            <div class="address-box">
                <h3>Statement For</h3>
                <p class="customer-name">${customer.name}</p>
                <p>${customer.address || ''}</p>
                <p>${customer.city || ''}, ${customer.state || ''} ${customer.pincode || ''}</p>
                <p>GSTIN: ${customer.gstin || 'N/A'}</p>
            </div>
            <div class="address-box" style="text-align: right;">
                <h3>Account Summary</h3>
                <p>Opening Balance: ${formatCurrency(openingBalance)}</p>
                <p>Total Invoiced (+): ${formatCurrency(summary.totalDebits)}</p>
                <p>Total Payments (-): ${formatCurrency(summary.totalCredits)}</p>
                <div style="margin-top: 10px; font-size: 18px; font-weight: bold; color: #3b82f6;">
                    Outstanding Balance: ${formatCurrency(closingBalance)}
                </div>
            </div>
        </div>

        <div class="summary-banner">
            <div class="summary-item">
                <span class="summary-label">Opening Balance</span>
                <span class="summary-value">${formatCurrency(openingBalance)}</span>
            </div>
            <div class="summary-item">
                <span class="summary-label">Total Invoiced (+)</span>
                <span class="summary-value">${formatCurrency(summary.totalDebits)}</span>
            </div>
            <div class="summary-item">
                <span class="summary-label">Total Payments (-)</span>
                <span class="summary-value">${formatCurrency(summary.totalCredits)}</span>
            </div>
            <div class="summary-item">
                <span class="summary-label">Closing Balance</span>
                <span class="summary-value highlight">${formatCurrency(closingBalance)}</span>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th width="15%">Date</th>
                    <th width="40%">Description & Details</th>
                    <th width="15%" class="text-right">Invoiced (Dr)</th>
                    <th width="15%" class="text-right">Received (Cr)</th>
                    <th width="15%" class="text-right">Balance</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>

        <div class="footer">
            <div style="width: 100%; display: flex; justify-content: space-between; align-items: flex-end;">
                <div class="footer-info">
                    <p><strong>${company.name}</strong></p>
                    <p>Email: ${company.email || 'N/A'}</p>
                    <p>Website: ${company.website || 'N/A'}</p>
                </div>
                <div class="footer-brand">
                    <p class="computer-gen">This is a computer generated document and does not require a signature.</p>
                    <p class="accula">Powered by <span>Accula AI</span></p>
                </div>
            </div>
        </div>
    </div>
</body>
</html>
    `;
};
