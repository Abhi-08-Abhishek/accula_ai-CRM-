import puppeteer from "puppeteer";

export const generateFullReportPDF = async (company, reportData, periodLabel) => {
    const { trialBalance, profitLoss, balanceSheet } = reportData;

    const browser = await puppeteer.launch({
        headless: "new",
        args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });

    const formatCurrency = (amount) => "₹" + (amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    // Trial Balance HTML
    const tbRows = (trialBalance.trialData || []).map(row => `
        <tr>
            <td>${row.name}</td>
            <td>${row.category}</td>
            <td class="amount">${row.side === 'Debit' ? formatCurrency(Math.abs(row.balance)) : '-'}</td>
            <td class="amount">${row.side === 'Credit' ? formatCurrency(Math.abs(row.balance)) : '-'}</td>
        </tr>
    `).join("");

    const tbTotalHtml = `
        <tr class="total-row">
             <td colspan="2">Total</td>
             <td class="amount">${formatCurrency(trialBalance.totals?.totalDebit || 0)}</td>
             <td class="amount">${formatCurrency(trialBalance.totals?.totalCredit || 0)}</td>
        </tr>
    `;

    // Profit & Loss HTML
    const plRows = `
        <tr><td>Total Revenue</td><td class="amount">${formatCurrency(profitLoss.revenue)}</td></tr>
        <tr><td>Total Expenses</td><td class="amount">${formatCurrency(profitLoss.expenses)}</td></tr>
        <tr class="total-row"><td>Net Profit</td><td class="amount">${formatCurrency(profitLoss.netProfit)}</td></tr>
    `;

    // Balance Sheet HTML
    const bsRows = `
        <tr><td>Total Assets</td><td class="amount">${formatCurrency(balanceSheet.assets)}</td></tr>
        <tr><td>Total Liabilities</td><td class="amount">${formatCurrency(balanceSheet.liabilities)}</td></tr>
        <tr><td>Total Equity</td><td class="amount">${formatCurrency(balanceSheet.equity)}</td></tr>
    `;

    const html = `
    <html>
      <head>
        <style>
          @page { size: A4; margin: 100px 40px 60px 40px; }
          body { font-family: "Helvetica", Arial, sans-serif; color: #333; font-size: 13px; }
          header { position: fixed; top: -80px; left: 0; right: 0; height: 60px; border-bottom: 2px solid #444; padding-bottom: 10px; }
          .logo { height: 40px; float: left; }
          .title { float: right; text-align: right; font-weight: bold; font-size: 16px; }
          footer { position: fixed; bottom: -40px; left: 0; right: 0; height: 30px; font-size: 11px; text-align: center; color: #666; border-top: 1px solid #ccc; padding-top: 5px; }
          h1, h2 { text-align: center; color: #111; }
          h2 { margin-top: 30px; border-bottom: 1px solid #eee; padding-bottom: 5px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { border: 1px solid #ddd; padding: 8px; }
          th { background: #f9f9f9; font-weight: bold; }
          .amount { text-align: right; font-family: 'Courier New', monospace; }
          .total-row { font-weight: bold; background-color: #f0f0f0; }
          .section { margin-bottom: 40px; page-break-inside: avoid; }
        </style>
      </head>
      <body>
        <header>
           ${company.logoUrl ? `<img src="${company.logoUrl}" class="logo" />` : ''}
           <div class="title">${company.name}<br/>Financial Report - ${periodLabel}</div>
        </header>
        <footer>Page <span class="pagenum"></span> | Generated on ${new Date().toLocaleString()}</footer>

        <h1>Financial Report</h1>

        <div class="section">
            <h2>Profit & Loss</h2>
            <table>
                <thead><tr><th>Item</th><th>Amount</th></tr></thead>
                <tbody>${plRows}</tbody>
            </table>
        </div>

        <div class="section">
            <h2>Balance Sheet</h2>
            <table>
                <thead><tr><th>Category</th><th>Amount</th></tr></thead>
                <tbody>${bsRows}</tbody>
            </table>
        </div>

        <div class="section">
            <h2>Trial Balance</h2>
            <table>
                <thead><tr><th>Account</th><th>Category</th><th>Debit</th><th>Credit</th></tr></thead>
                <tbody>${tbRows}${tbTotalHtml}</tbody>
            </table>
        </div>
      </body>
    </html>
    `;

    await page.setContent(html, { waitUntil: "load" });
    const pdf = await page.pdf({ format: "A4", printBackground: true });
    await browser.close();
    return pdf;
};
