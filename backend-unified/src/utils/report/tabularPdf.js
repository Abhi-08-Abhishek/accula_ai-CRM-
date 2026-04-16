import puppeteer from "puppeteer";

/**
 * Generic utility to generate a professional PDF for tabular data.
 * @param {Object} params
 * @param {string} params.title - Report Title
 * @param {Array} params.columns - Array of { header: string, key: string, width: string/number }
 * @param {Array} params.data - Array of data objects
 * @param {Object} params.company - Company details { name, logoUrl }
 * @param {string} params.period - Reporting period string
 * @param {Object} params.footerData - Optional { label, value } for a summary row at the bottom
 */
export const generateTabularPDF = async ({ title, columns, data, company, period, footerData }) => {
    const browser = await puppeteer.launch({
        headless: "new",
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();

    const escapeHtml = (text = "") => {
        return String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    };

    const formatValue = (val) => {
        if (typeof val === 'number') {
            return `₹${val.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
        }
        return val || "";
    };

    const headersHtml = columns
        .map(col => `<th style="width:${col.width || 'auto'};">${escapeHtml(col.header)}</th>`)
        .join("");

    const rowsHtml = data
        .map(row => {
            const cells = columns
                .map(col => {
                    const val = row[col.key];
                    const isNumeric = typeof val === 'number';
                    return `<td style="${isNumeric ? 'text-align:right;' : ''}">${escapeHtml(formatValue(val))}</td>`;
                })
                .join("");
            return `<tr>${cells}</tr>`;
        })
        .join("");

    const html = `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @page { size: A4; margin: 80px 40px 80px 40px; }
        body { font-family: 'Helvetica', Arial, sans-serif; font-size: 11px; color: #222; margin: 0; padding: 0; }
        header { position: fixed; top: -60px; left: 0; right: 0; height: 60px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; }
        .company-info { display: flex; align-items: center; }
        .logo { height: 35px; margin-right: 10px; }
        .company-name { font-weight: 700; font-size: 15px; }
        .report-meta { text-align: right; }
        .report-title { font-size: 18px; font-weight: 700; text-align: center; margin: 20px 0 10px; color: #111; text-transform: uppercase; letter-spacing: 1px; }
        .period { text-align: center; color: #666; margin-bottom: 20px; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th { background: #f8f9fa; padding: 10px 8px; text-align: left; border-bottom: 2px solid #dee2e6; font-weight: 700; color: #495057; text-transform: uppercase; font-size: 10px; }
        td { padding: 8px; border-bottom: 1px solid #eee; word-wrap: break-word; }
        footer { position: fixed; bottom: -60px; left: 0; right: 0; height: 40px; font-size: 10px; color: #999; border-top: 1px solid #eee; padding-top: 10px; display: flex; justify-content: space-between; }
        .footer-summary { margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 4px; text-align: right; border: 1px solid #dee2e6; }
        .footer-summary-label { font-weight: 700; font-size: 13px; margin-right: 15px; }
        .footer-summary-value { font-weight: 700; font-size: 16px; color: #007bff; }
      </style>
    </head>
    <body>
      <header>
        <div class="company-info">
          ${company.logoUrl ? `<img src="${company.logoUrl}" class="logo" />` : ""}
          <div class="company-name">${escapeHtml(company.name)}</div>
        </div>
        <div class="report-meta">
          <div>Generated on ${new Date().toLocaleDateString("en-IN")}</div>
          <div>${escapeHtml(period)}</div>
        </div>
      </header>

      <div class="report-title">${escapeHtml(title)}</div>
      <div class="period">Reporting Period: ${escapeHtml(period)}</div>

      <table>
        <thead>
          <tr>${headersHtml}</tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      ${footerData ? `
        <div class="footer-summary">
          <span class="footer-summary-label">${escapeHtml(footerData.label)}:</span>
          <span class="footer-summary-value">${formatValue(footerData.value)}</span>
        </div>
      ` : ""}

      <footer>
        <div>${escapeHtml(company.name)} - Confidential</div>
        <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
      </footer>
    </body>
  </html>
  `;

    await page.setContent(html, { waitUntil: "networkidle0" });

    const pdf = await page.pdf({
        format: "A4",
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<div></div>',
        footerTemplate: '<div style="width:100%; font-size:10px; padding: 0 40px; display:flex; justify-content:space-between; color:#999;"><span>Generated by Antigravity AI</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
        margin: { top: "100px", bottom: "80px", left: "40px", right: "40px" },
    });

    await browser.close();
    return pdf;
};
