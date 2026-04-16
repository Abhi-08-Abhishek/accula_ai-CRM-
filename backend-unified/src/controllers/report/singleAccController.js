// src/controller/singleAccController.js
import prisma from "../../utils/prisma.js";
import { generateLedgerPDF } from "../../utils/report/ledgerPdf.js";
import { sendEmailWithAttachment } from "../../utils/report/sendEmail.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";
import { ReportHistoryService } from "../../services/reports/ReportHistoryService.js";

export const getLedgerByAccount = async (req, res) => {
  const { userId, employeeId, companyId } = req.context;

  // Accept either userId (regular user) or employeeId (employee)
  if ((!userId && !employeeId) || !companyId)
    return res.status(401).json({ success: false, message: "Unauthorized: Missing company context" });

  try {
    const accountId = req.params.id;
    const { from, to } = req.query;
    if (!accountId) return res.status(400).json({ success: false, message: "Account id required" });

    const report = await ReportingEngine.getLedgerData(companyId, accountId, { from, to });

    return res.json({
      success: true,
      ...report
    });
  } catch (err) {
    console.error("getLedgerByAccount error:", err);
    return res.status(500).json({ success: false, message: "Error fetching ledger", error: err.message });
  }
};

export const downloadLedgerPDF = async (req, res) => {
  // console.log('🔍 singleAccController.downloadLedgerPDF called with id:', req.params.id);
  const { companyId } = req.context;
  const accountId = req.params.id;

  try {
    if (!companyId) return res.status(401).json({ success: false, message: "Missing company context" });
    if (!accountId) return res.status(400).json({ success: false, message: "Account id required" });

    const { from, to } = req.query;
    const company = await prisma.company.findFirst({
      where: { id: companyId },
      select: { id: true, name: true, email: true }
    });

    const { account, entries: ledgerData, closingBalance } = await ReportingEngine.getLedgerData(companyId, accountId, { from, to });

    const pdfBuffer = await generateLedgerPDF(account, ledgerData, closingBalance, { companyName: company?.name || "" });

    const result = await ReportHistoryService.recordReport({
      companyId,
      buffer: pdfBuffer,
      fileName: `Ledger-${safeAccount}-${Date.now()}.pdf`,
      reportType: "ledger",
      period: periodLabel,
      sentTo: "Direct Download",
      metadata: { accountId, accountName: account.name, from, to, action: 'export' }
    });

    if (result.downloadUrl) {
      return res.json({ success: true, downloadUrl: result.downloadUrl });
    }

    // Direct fallback (streaming)
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Ledger-${safeAccount}.pdf`);
    return res.send(pdfBuffer);

  } catch (err) {
    console.error("downloadLedgerPDF error:", err);
    return res.status(500).json({ success: false, message: "Error generating PDF", error: err.message });
  }
};

export const emailLedgerPDF = async (req, res) => {
  const { companyId } = req.context;
  const accountId = req.params.id;

  try {
    if (!companyId) return res.status(401).json({ success: false, message: "Missing company context" });
    if (!accountId) return res.status(400).json({ success: false, message: "Account id required" });

    const company = await prisma.company.findFirst({
      where: { id: companyId },
      select: { id: true, name: true, email: true }
    });
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });
    if (!company.email) return res.status(400).json({ success: false, message: "Company email not configured" });

    const { from, to } = req.query;
    const { account, entries: ledgerData, closingBalance } = await ReportingEngine.getLedgerData(companyId, accountId, { from, to });

    const pdfBuffer = await generateLedgerPDF(account, ledgerData, closingBalance, { companyName: company?.name || "" });

    // Record history via service
    const historyResult = await ReportHistoryService.recordReport({
      companyId,
      buffer: pdfBuffer,
      fileName: `Ledger-${(account.name || "account").replace(/[^\w\-_.]+/g, "")}-${Date.now()}.pdf`,
      reportType: "ledger-email",
      period: from && to ? `${from} to ${to}` : new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' }),
      sentTo: company.email,
      metadata: { accountId, accountName: account.name, from, to, action: 'email' }
    });

    return res.json({ success: true, message: "Ledger emailed successfully", fileUrl: historyResult.fileUrl });
  } catch (err) {
    console.error("emailLedgerPDF error:", err);
    return res.status(500).json({ success: false, message: "Email sending failed", error: err.message });
  }
};
