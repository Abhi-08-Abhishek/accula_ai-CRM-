

// src/utils/ledgerPdf.js
import puppeteer from "puppeteer";

export const generateLedgerPDF = async (account, ledgerData, closingBalance, opts = {}) => {
  const { companyName = "", periodLabel = "" , logoUrl = null } = opts;

  const browser = await puppeteer.launch({
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const page = await browser.newPage();

  // Build rows
  const rowsHtml = ledgerData
    .map((e) => {
      const date = e.date ? new Date(e.date).toLocaleDateString("en-IN") : "";
      const desc = e.description || "";
      const debit = e.debit ? `₹${Number(e.debit).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "";
      const credit = e.credit ? `₹${Number(e.credit).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "";
      const balance = `₹${Number(e.balance).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
      return `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e6e6e6;">${date}</td>
        <td style="padding:8px;border-bottom:1px solid #e6e6e6;">${escapeHtml(desc)}</td>
        <td style="padding:8px;border-bottom:1px solid #e6e6e6;text-align:right">${debit}</td>
        <td style="padding:8px;border-bottom:1px solid #e6e6e6;text-align:right">${credit}</td>
        <td style="padding:8px;border-bottom:1px solid #e6e6e6;text-align:right">${balance}</td>
      </tr>
    `;
    })
    .join("");

  // Inline CSS for professional look
  const html = `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @page {
          size: A4;
          margin: 80px 40px 80px 40px;
        }
        body { font-family: 'Helvetica', Arial, sans-serif; font-size: 12px; color: #222; }
        header { position: fixed; top: -60px; left: 0; right: 0; height: 60px; }
        footer { position: fixed; bottom: -60px; left: 0; right: 0; height: 60px; font-size: 11px; color: #666; }
        .header-inner { display:flex; justify-content:space-between; align-items:center; padding: 10px 0; border-bottom: 1px solid #e6e6e6; }
        .company { font-weight:700; font-size:18px; }
        .meta { text-align:right; font-size:12px; color:#333; }
        .watermark { position: fixed; top: 40%; left: 10%; transform: rotate(-30deg); font-size:72px; color: rgba(0,0,0,0.04); pointer-events:none; user-select:none; }
        .title { text-align:center; margin-top: 8px; font-size:16px; font-weight:700; }
        table { width:100%; border-collapse: collapse; margin-top: 12px; }
        th { background:#f7f7f7; padding:8px; text-align:left; border-bottom:1px solid #ddd; font-weight:600; }
        td { padding:8px; vertical-align:top; }
        .right { text-align:right; }
        .closing { margin-top:18px; font-size:14px; font-weight:700; text-align:right; }
      </style>
    </head>
    <body>
      <header>
        <div class="header-inner">
          <div class="company">
            ${logoUrl ? `<img src="${logoUrl}" style="height:40px;vertical-align:middle;margin-right:8px;" />` : ""}
            ${escapeHtml(companyName)}
          </div>
          <div class="meta">
            <div>${escapeHtml(account.name)} (${escapeHtml(account.category)})</div>
            <div>${escapeHtml(periodLabel)}</div>
            <div>Generated: ${new Date().toLocaleString("en-IN")}</div>
          </div>
        </div>
      </header>

      <div class="watermark">${escapeHtml(companyName || "")}</div>

      <main>
        <div class="title">Ledger Statement</div>

        <table>
          <thead>
            <tr>
              <th style="width:12%;">Date</th>
              <th style="width:48%;">Description</th>
              <th style="width:13%;text-align:right;">Debit</th>
              <th style="width:13%;text-align:right;">Credit</th>
              <th style="width:14%;text-align:right;">Balance</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="closing">Closing Balance: <span style="margin-left:8px;">₹${Number(closingBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
      </main>

      <footer>
        <div style="border-top:1px solid #eee; padding-top:8px; display:flex; justify-content:space-between;">
          <div>${escapeHtml(companyName || "")}</div>
          <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
        </div>
      </footer>
    </body>
  </html>
  `;

  await page.setContent(html, { waitUntil: "networkidle0" });

  const pdf = await page.pdf({
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: `<div></div>`,
    footerTemplate: `<div style="font-size:11px;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
    margin: { top: "80px", bottom: "80px", left: "40px", right: "40px" },
  });

  await browser.close();
  return pdf;
};

function escapeHtml(text = "") {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
