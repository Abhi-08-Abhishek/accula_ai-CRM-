import prisma from "../../utils/prisma.js";
import { generateFullReportPDF } from "../../utils/report/fullReportPdf.js";
import { generateFullReportExcel } from "../../utils/report/excelReport.js";
import { generateTabularExcel } from "../../utils/report/tabularExcel.js";
import { generateTabularPDF } from "../../utils/report/tabularPdf.js";
import { sendEmailWithAttachment } from "../../utils/report/sendEmail.js";
import { uploadPDFToS3, generateDownloadUrl, isS3Configured } from "../../utils/report/uploadToS3.js";
import { generateLedgerPDF } from "../../utils/report/ledgerPdf.js";
import { aiInsightsService } from "../../services/gst-ai/aiInsightsService.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";
import { ReportHistoryService } from "../../services/reports/ReportHistoryService.js";



export const getTrialBalance = async (req, res) => {
  const companyId = req.context?.companyId || req.auth?.companyId;
  try {
    if (!companyId) {
      return res.status(401).json({ success: false, message: "No active company selected" });
    }

    const { trialData, totals, isBalanced } = await ReportingEngine.getTrialBalance(companyId);

    res.json({
      success: true,
      trialData,
      totals,
      isBalanced,
    });
  } catch (err) {
    console.error('getTrialBalance ERROR:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};


export const getProfitAndLoss = async (req, res) => {
  try {
    const companyId = req.context?.companyId || req.auth?.companyId;
    if (!companyId) {
      return res.status(401).json({ success: false, message: "No active company selected" });
    }

    const { revenue, expenses, netProfit } = await ReportingEngine.getProfitAndLoss(companyId);

    let aiAnalysis = null;
    if (req.query.aiAnalysis === 'true' && aiInsightsService.isAvailable()) {
      aiAnalysis = await aiInsightsService.generateFinancialInsight('Profit & Loss Statement', {
        revenue,
        expenses,
        netProfit
      });
    }

    res.json({ success: true, revenue, expenses, netProfit, aiAnalysis });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


export const getBalanceSheet = async (req, res) => {
  try {
    const companyId = req.context?.companyId || req.auth?.companyId;
    if (!companyId) {
      return res.status(401).json({ success: false, message: "No active company selected" });
    }

    const { assets, liabilities, equity, totals, isBalanced } = await ReportingEngine.getBalanceSheet(companyId);

    return res.json({
      success: true,
      assets,
      liabilities,
      equity,
      totals,
      isBalanced,
      aiAnalysis: (req.query.aiAnalysis === 'true' && aiInsightsService.isAvailable())
        ? await aiInsightsService.generateFinancialInsight('Balance Sheet', {
          totalAssets: totals.totalAssets,
          totalLiabilities: totals.totalLiabilities,
          totalEquity: totals.totalEquity,
          isBalanced
        })
        : null
    });
  } catch (err) {
    console.error('getBalanceSheet ERROR:', err);
    res.status(500).json({ success: false, message: "Error generating balance sheet", error: err.message });
  }
};




const fetchAllReportData = async (companyId) => {
  const trialBalance = await ReportingEngine.getTrialBalance(companyId);
  const profitLoss = await ReportingEngine.getProfitAndLoss(companyId);
  const balanceSheetResult = await ReportingEngine.getBalanceSheet(companyId);

  return {
    trialBalance,
    profitLoss,
    balanceSheet: {
      assets: balanceSheetResult.totals.totalAssets,
      liabilities: balanceSheetResult.totals.totalLiabilities,
      equity: balanceSheetResult.totals.totalEquity
    }
  };
};

export const exportFullReport = async (req, res) => {
  try {
    const companyId = req.context?.companyId || req.auth?.companyId;
    const { format } = req.query; // 'pdf' or 'excel'
    const company = await prisma.company.findUnique({ where: { id: companyId } });

    const reportData = await fetchAllReportData(companyId);
    const periodLabel = new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });
    const safeCompanyName = (company.name || 'company').replace(/[^\w\-_.]+/g, '');

    if (format === 'excel') {
      const buffer = await generateFullReportExcel(company, reportData, periodLabel);
      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName: `Financial_Report_${safeCompanyName}.xlsx`,
        reportType: "full-financial-report",
        period: periodLabel,
        metadata: { format: 'excel', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      // Fallback for non-S3
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=Financial_Report_${safeCompanyName}.xlsx`);
      return res.send(buffer);
    } else {
      const buffer = await generateFullReportPDF(company, reportData, periodLabel);
      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName: `Financial_Report_${safeCompanyName}.pdf`,
        reportType: "full-financial-report",
        period: periodLabel,
        metadata: { format: 'pdf', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      // Direct Stream Fallback
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=Financial_Report_${safeCompanyName}.pdf`);
      return res.send(buffer);
    }
  } catch (err) {
    console.error("Export Error:", err);
    res.status(500).json({ success: false, message: "Failed to export report" });
  }
};

export const emailFullReport = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const company = await prisma.company.findUnique({ where: { id: companyId } });

    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    if (!company.email) {
      return res.status(400).json({ success: false, message: "Company email not set. Please update your company settings with an email address." });
    }

    const reportData = await fetchAllReportData(companyId);
    const periodLabel = new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });

    const buffer = await generateFullReportPDF(company, reportData, periodLabel);
    const safeCompanyName = (company.name || 'company').replace(/[^\w\-_.]+/g, '');

    const result = await ReportHistoryService.recordReport({
      companyId,
      buffer,
      fileName: `Financial_Report_${periodLabel}.pdf`,
      reportType: "full-financial-report-email",
      period: periodLabel,
      sentTo: company.email,
      metadata: { action: 'email' }
    });

    await sendEmailWithAttachment(
      company.email,
      `Financial Report - ${periodLabel}`,
      buffer,
      `Financial_Report_${periodLabel}.pdf`
    );

    res.json({ success: true, message: "Report emailed successfully", fileUrl: result.fileUrl });
  } catch (err) {
    console.error("Email Error:", err);
    res.status(500).json({ success: false, message: "Failed to email report" });
  }
};


// Local fetchLedgerData removed as it is now in ReportingEngine

export const getLedger = async (req, res) => {
  try {
    const { accountId } = req.params;
    const { companyId } = req.auth;
    const { from, to } = req.query;

    const report = await ReportingEngine.getLedgerData(companyId, accountId, { from, to });
    res.json({ success: true, ...report });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const downloadLedgerPDF = async (req, res) => {
  try {
    const { accountId } = req.params;
    const { companyId } = req.auth;
    const { from, to } = req.query;

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const { account, entries: ledgerData, closingBalance } = await ReportingEngine.getLedgerData(companyId, accountId, { from, to });
    const buffer = await generateLedgerPDF(account, ledgerData, closingBalance, { companyName: company?.name || "" });

    const periodLabel = from && to ? `${from} to ${to}` : new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });
    const safeAccount = (account.name || "account").replace(/[^\w\-_.]+/g, "");

    const result = await ReportHistoryService.recordReport({
      companyId,
      buffer,
      fileName: `${safeAccount}-ledger-${Date.now()}.pdf`,
      reportType: "ledger",
      period: periodLabel,
      metadata: { accountId, accountName: account.name, from, to, action: 'export' },
      folder: 'reports/ledgers'
    });

    if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

    // Fallback
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Ledger-${safeAccount}.pdf`);
    return res.send(buffer);
  } catch (err) {
    console.error("PDF Download Error:", err);
    res.status(500).json({ success: false, message: "Failed to download PDF" });
  }
};

export const emailLedgerPDF = async (req, res) => {
  try {
    const { accountId } = req.params;
    const { companyId } = req.auth;

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });
    if (!company.email) return res.status(400).json({ success: false, message: "Company email not set" });

    const { from, to } = req.query;
    const { account, entries: ledgerData, closingBalance } = await ReportingEngine.getLedgerData(companyId, accountId, { from, to });
    const buffer = await generateLedgerPDF(account, ledgerData, closingBalance, { companyName: company.name });

    const result = await ReportHistoryService.recordReport({
      companyId,
      buffer,
      fileName: `${account.name || 'Ledger'}-statement.pdf`,
      reportType: "ledger-email",
      period: from && to ? `${from} to ${to}` : new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' }),
      sentTo: company.email,
      metadata: { accountId, accountName: account.name, from, to, action: 'email' },
      folder: 'reports/ledgers'
    });

    await sendEmailWithAttachment(company.email, `Ledger Statement - ${account.name}`, buffer, `${account.name}-ledger.pdf`);

    res.json({ success: true, message: "Ledger emailed successfully", fileUrl: result.fileUrl });
  } catch (err) {
    console.error("Email Ledger Error:", err.message, err.stack);
    res.status(500).json({ success: false, message: err.message || "Failed to email ledger" });
  }
};

export const getReportHistory = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const history = await prisma.reportHistory.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: history });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to fetch history" });
  }
};

export const downloadHistoryReport = async (req, res) => {
  try {
    const { historyId } = req.params;
    const { companyId } = req.auth;

    const historyItem = await prisma.reportHistory.findUnique({
      where: { id: historyId }
    });

    if (!historyItem || historyItem.companyId !== companyId) {
      return res.status(404).json({ success: false, message: "Report not found" });
    }

    if (historyItem.fileUrl && isS3Configured()) {
      try {
        const presignedUrl = await ReportHistoryService.getDownloadUrl(historyItem);
        return res.json({ success: true, downloadUrl: presignedUrl });
      } catch (err) {
        console.warn('⚠️ Failed to generate pre-signed URL:', err.message);
      }
    }

    // Otherwise, regenerate based on type (Direct delivery)
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const disposition = req.query.view === 'true' ? 'inline' : 'attachment';

    if (historyItem.reportType === 'full-financial-report' || historyItem.reportType === 'full-financial-report-email') {
      const reportData = await fetchAllReportData(companyId);
      const periodLabel = (historyItem.period || new Date(historyItem.createdAt).toLocaleDateString('default', { month: 'long', year: 'numeric' })) + " (Reprint)";

      const format = historyItem.metadata?.format || 'pdf';

      if (format === 'excel') {
        const buffer = await generateFullReportExcel(company, reportData, periodLabel);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=Report_${historyItem.id}.xlsx`);
        return res.send(buffer);
      } else {
        const buffer = await generateFullReportPDF(company, reportData, periodLabel);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `${disposition}; filename=Report_${historyItem.id}.pdf`);
        return res.send(buffer);
      }
    }
    else if (historyItem.reportType === 'ledger' || historyItem.reportType === 'ledger-email') {
      const accountId = historyItem.metadata?.accountId;
      if (!accountId) return res.status(400).json({ success: false, message: "Cannot regenerate: Missing account details" });

      const { from, to } = historyItem.metadata || {};
      const { account, entries: ledgerData, closingBalance } = await ReportingEngine.getLedgerData(companyId, accountId, { from, to });
      const buffer = await generateLedgerPDF(account, ledgerData, closingBalance, { companyName: company?.name || '' });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `${disposition}; filename=Ledger_${account.name}_${historyItem.id}.pdf`);
      return res.send(buffer);
    }

    return res.status(400).json({ success: false, message: "Unknown or unsupported report type for regeneration" });

  } catch (err) {
    console.error("Download History Error:", err);
    res.status(500).json({ success: false, message: "Failed to download report" });
  }
};


// ============================================
// AR/AP AGING REPORTS
// ============================================

/**
 * Accounts Receivable Aging Report
 * Groups unpaid invoices by aging buckets: Current, 1-30, 31-60, 61-90, 90+
 */
export const getARAgingReport = async (req, res) => {
  try {
    const { companyId } = req.auth;
    if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const report = await ReportingEngine.getARAging(companyId);
    res.json({ success: true, data: report });
  } catch (err) {
    console.error("ARAging error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};


export const getAPAgingReport = async (req, res) => {
  try {
    const { companyId } = req.auth;
    if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const report = await ReportingEngine.getAPAging(companyId);
    res.json({ success: true, data: report });
  } catch (err) {
    console.error("APAging error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

export const exportARAging = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { format } = req.query; // 'pdf' or 'excel'
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const report = await ReportingEngine.getARAging(companyId);

    const columns = [
      { header: 'Customer', key: 'name', width: 30 },
      { header: 'Current', key: 'current', width: 15 },
      { header: '1-30 Days', key: 'days1_30', width: 15 },
      { header: '31-60 Days', key: 'days31_60', width: 15 },
      { header: '61-90 Days', key: 'days61_90', width: 15 },
      { header: '90+ Days', key: 'days90plus', width: 15 },
      { header: 'Total', key: 'total', width: 15 }
    ];

    const fileName = `AR_Aging_Report_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
    const period = new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });

    if (format === 'excel') {
      const buffer = await generateTabularExcel({
        title: 'Accounts Receivable Aging',
        columns,
        data: report.byCustomer,
        company,
        period
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'ar-aging',
        period,
        metadata: { format: 'excel', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    } else {
      const buffer = await generateTabularPDF({
        title: 'Accounts Receivable Aging',
        columns,
        data: report.byCustomer,
        company,
        period,
        footerData: { label: 'Total Outstanding', value: report.totalOutstanding }
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'ar-aging',
        period,
        metadata: { format: 'pdf', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    }
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const exportAPAging = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { format } = req.query;
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const report = await ReportingEngine.getAPAging(companyId);

    const columns = [
      { header: 'Vendor', key: 'name', width: 30 },
      { header: 'Current', key: 'current', width: 15 },
      { header: '1-30 Days', key: 'days1_30', width: 15 },
      { header: '31-60 Days', key: 'days31_60', width: 15 },
      { header: '61-90 Days', key: 'days61_90', width: 15 },
      { header: '90+ Days', key: 'days90plus', width: 15 },
      { header: 'Total', key: 'total', width: 15 }
    ];

    const fileName = `AP_Aging_Report_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
    const period = new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });

    if (format === 'excel') {
      const buffer = await generateTabularExcel({
        title: 'Accounts Payable Aging',
        columns,
        data: report.byVendor,
        company,
        period
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'ap-aging',
        period,
        metadata: { format: 'excel', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    } else {
      const buffer = await generateTabularPDF({
        title: 'Accounts Payable Aging',
        columns,
        data: report.byVendor,
        company,
        period,
        footerData: { label: 'Total Outstanding', value: report.totalOutstanding }
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'ap-aging',
        period,
        metadata: { format: 'pdf', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    }
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


/**
 * Sales by Item Report
 * Groups sales by product/item
 */
export const getSalesByItemReport = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { from, to } = req.query;

    if (!companyId) {
      return res.status(401).json({ success: false, message: "No active company selected" });
    }

    const result = await ReportingEngine.getSalesByItem(companyId, { from, to });

    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    console.error("Sales by Item Error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};


/**
 * Sales by Customer Report
 * Groups sales by customer
 */
export const getSalesByCustomerReport = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { from, to } = req.query;

    if (!companyId) {
      return res.status(401).json({ success: false, message: "No active company selected" });
    }

    const result = await ReportingEngine.getSalesByCustomer(companyId, { from, to });

    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    console.error("Sales by Customer Error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Export Sales by Item
 */
export const exportSalesByItem = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { format, from, to } = req.query;
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const report = await ReportingEngine.getSalesByItem(companyId, { from, to });

    const columns = [
      { header: 'Item', key: 'name', width: 40 },
      { header: 'Quantity Sold', key: 'quantity', width: 15 },
      { header: 'Revenue', key: 'revenue', width: 20 },
      { header: 'Invoices', key: 'invoiceCount', width: 15 }
    ];

    const fileName = `Sales_By_Item_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
    const period = (from || to) ? `${from || 'Start'} to ${to || 'Today'}` : 'All Time';

    if (format === 'excel') {
      const buffer = await generateTabularExcel({
        title: 'Sales by Item',
        columns,
        data: report.items,
        company,
        period
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'sales-by-item',
        period,
        metadata: { format: 'excel', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    } else {
      const buffer = await generateTabularPDF({
        title: 'Sales by Item',
        columns,
        data: report.items,
        company,
        period,
        footerData: { label: 'Total Revenue', value: report.totalRevenue }
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'sales-by-item',
        period,
        metadata: { format: 'pdf', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    }
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Export Sales by Customer
 */
export const exportSalesByCustomer = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { format, from, to } = req.query;
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const report = await ReportingEngine.getSalesByCustomer(companyId, { from, to });

    const columns = [
      { header: 'Customer', key: 'name', width: 40 },
      { header: 'Invoices', key: 'invoiceCount', width: 15 },
      { header: 'Revenue', key: 'revenue', width: 20 },
      { header: 'Paid Amount', key: 'paidAmount', width: 20 },
      { header: 'Outstanding', key: 'outstandingAmount', width: 20 }
    ];

    const fileName = `Sales_By_Customer_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
    const period = (from || to) ? `${from || 'Start'} to ${to || 'Today'}` : 'All Time';

    if (format === 'excel') {
      const buffer = await generateTabularExcel({
        title: 'Sales by Customer',
        columns,
        data: report.customers,
        company,
        period
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'sales-by-customer',
        period,
        metadata: { format: 'excel', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    } else {
      const buffer = await generateTabularPDF({
        title: 'Sales by Customer',
        columns,
        data: report.customers,
        company,
        period,
        footerData: { label: 'Total Revenue', value: report.totalRevenue }
      });

      const result = await ReportHistoryService.recordReport({
        companyId,
        buffer,
        fileName,
        reportType: 'sales-by-customer',
        period,
        metadata: { format: 'pdf', action: 'export' }
      });

      if (result.downloadUrl) return res.json({ success: true, downloadUrl: result.downloadUrl });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    }
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================
// REPORTING PREFERENCES
// ============================================

export const getReportingPreferences = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const preferences = await ReportingEngine.getPreferences(companyId);
    res.json({ success: true, data: preferences });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to fetch preferences" });
  }
};

export const updateReportingPreferences = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const {
      ltvVipThreshold,
      ltvPremiumThreshold,
      ltvRegularThreshold,
      reliabilityScoreDeduction,
      supplyRiskBaseline,
      agingBuckets
    } = req.body;

    const preferences = await prisma.reportingPreference.update({
      where: { companyId },
      data: {
        ltvVipThreshold: Number(ltvVipThreshold),
        ltvPremiumThreshold: Number(ltvPremiumThreshold),
        ltvRegularThreshold: Number(ltvRegularThreshold),
        reliabilityScoreDeduction: Number(reliabilityScoreDeduction),
        supplyRiskBaseline: Number(supplyRiskBaseline),
        agingBuckets
      }
    });

    res.json({ success: true, message: "Preferences updated successfully", data: preferences });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to update preferences" });
  }
};

export const compareProfitLoss = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { currentFrom, currentTo, previousFrom, previousTo } = req.query;

    if (!currentFrom || !currentTo || !previousFrom || !previousTo) {
      return res.status(400).json({
        success: false,
        message: "All period parameters (currentFrom, currentTo, previousFrom, previousTo) are required."
      });
    }

    const report = await ReportingEngine.getComparativePL(
      companyId,
      currentFrom,
      currentTo,
      previousFrom,
      previousTo
    );

    res.json({ success: true, data: report });
  } catch (error) {
    console.error("Comparative P&L Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET Dashboard Metrics - Consolidated financial data for dashboard
 */
export const getDashboardMetrics = async (req, res) => {
  try {
    const companyId = req.context?.companyId || req.auth?.companyId;
    if (!companyId) {
      return res.status(401).json({ success: false, message: "No active company selected" });
    }

    const { from, to } = req.query;
    const metrics = await ReportingEngine.getDashboardMetrics(companyId, { from, to });

    res.json({
      success: true,
      data: metrics
    });
  } catch (err) {
    console.error('getDashboardMetrics ERROR:', err);
    res.status(500).json({ success: false, message: "Error fetching dashboard metrics", error: err.message });
  }
};
