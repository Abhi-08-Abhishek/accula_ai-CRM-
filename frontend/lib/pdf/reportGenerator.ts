// lib/pdf/reportGenerator.ts
import PdfPrinter from "pdfmake";
import path from "path";

interface ReportData {
  company: { name: string; address?: string; logo?: string };
  trialBalance?: any;
  profitLoss?: any;
  balanceSheet?: any;
  forecast?: any;
}

export async function generateFinancialReportPDF(data: ReportData) {
  
  // Safety fallback
  if (!data.company?.name) throw new Error("Company info missing for PDF");

  const fonts = {
    Roboto: {
      normal: path.join(process.cwd(), "public/fonts/Roboto-Regular.ttf"),
      bold: path.join(process.cwd(), "public/fonts/Roboto-Bold.ttf"),
    },
  };

  const printer = new PdfPrinter(fonts);

  // Helper style generator
  const section = (title: string) => ({
    text: `\n${title}`,
    style: "sectionHeader",
    marginBottom: 4
  });

  const wrapTable = (headers: string[], rows: any[]) => ({
    table: {
      widths: headers.map(() => "*"),
      body: [
        headers.map((h) => ({ text: h, bold: true })),
        ...rows
      ],
    },
    layout: "lightHorizontalLines",
    margin: [0, 5, 0, 15]
  });

  const docDefinition: any = {
    pageMargins: [40, 60, 40, 50],

    footer: function(page: number, pages: number) {
      return {
        alignment: "center",
        text: `Page ${page} of ${pages}`,
        margin: [0, 20, 0, 0],
        fontSize: 9,
        color: "#555",
      };
    },

    content: [
      {
        columns: [
          data.company.logo
            ? { image: data.company.logo, width: 70 }
            : { text: "" },
          [
            { text: data.company.name, style: "companyTitle" },
            { text: data.company.address || "", style: "subtitle" }
          ]
        ],
        marginBottom: 20
      },

      { text: "FINANCIAL REPORT", style: "mainHeader" },
      {
        text: `Generated: ${new Date().toLocaleDateString()}`,
        fontSize: 10,
        color: "gray"
      },

      // TRIAL BALANCE
      data.trialBalance && data.trialBalance.trialData?.length
        ? [
            section("📘 Trial Balance"),
            wrapTable(
              ["Account", "Category", "Debit", "Credit"],
              data.trialBalance.trialData.map(function(row: any) {
                return [
                  row.name,
                  row.category,
                  row.side === "Debit" ? format(row.balance) : "-",
                  row.side === "Credit" ? format(row.balance) : "-"
                ];
              })
            )
          ]
        : "\n(NO Trial Balance Records)\n",

      // PROFIT LOSS
      data.profitLoss
        ? [
            section("📊 Profit & Loss"),
            wrapTable(
              ["Metric", "Amount"],
              [
                ["Income", format(data.profitLoss.income)],
                ["Expenses", format(data.profitLoss.expense)],
                ["Net Profit", format(data.profitLoss.netProfit)],
              ]
            )
          ]
        : "",

      // BALANCE SHEET
      data.balanceSheet
        ? [
            section("🏦 Balance Sheet"),
            wrapTable(
              ["Metric", "Value"],
              [
                ["Total Assets", format(data.balanceSheet.totals.totalAssets)],
                ["Total Liabilities", format(data.balanceSheet.totals.totalLiabilities)],
                ["Equity", format(data.balanceSheet.totals.totalEquity)],
                [
                  "Balanced?",
                  data.balanceSheet.isBalanced ? "YES ✓" : "NO ⚠️"
                ],
              ]
            )
          ]
        : "",

      // FORECAST
      data.forecast
        ? [
            section("📈 Forecast"),
            wrapTable(
              ["Metric", "Expected Value"],
              [
                ["Predicted Income", data.forecast.forecast.predictedIncome],
                ["Predicted Expenses", data.forecast.forecast.predictedExpenses],
                ["Projected ROI", data.forecast.forecast.roi],
              ]
            )
          ]
        : "",

      {
        text: "\nSignature: __________________________",
        marginTop: 20,
        italics: true
      }
    ],

    styles: {
      companyTitle: { fontSize: 22, bold: true },
      subtitle: { fontSize: 10, color: "gray" },
      mainHeader: { fontSize: 18, bold: true, marginBottom: 10 },
      sectionHeader: { fontSize: 14, bold: true, margin: [0, 15, 0, 6] },
    },
  };

  const pdfDoc = printer.createPdfKitDocument(docDefinition);
  const chunks: Uint8Array[] = [];

  return new Promise<Buffer>((resolve) => {
    pdfDoc.on("data", function(chunk: any) { chunks.push(chunk); });
    pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));
    pdfDoc.end();
  });
}

function format(v: any) {
  if (!v) return "₹0.00";
  return "₹" + Number(v).toLocaleString("en-IN");
}
