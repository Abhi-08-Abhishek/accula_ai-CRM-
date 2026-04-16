import prisma from "../../utils/prisma.js";
import {
  autoScheduleInvoiceReminders,
  generateSchedulesForInvoice,
  getAvailablePatterns,
  CommonPatterns,
  SchedulePresets,
} from "../../services/reminder/autoScheduleService.js";

export async function autoScheduleInvoiceController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)

    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const { preset, config, ...simpleOptions } = req.body;

    // Verify invoice
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      select: { id: true, dueDate: true, status: true },
    });

    if (!invoice) {
      return res
        .status(404)
        .json({ success: false, message: "Invoice not found" });
    }

    if (!invoice.dueDate) {
      return res.status(400).json({
        success: false,
        message: "Invoice must have a due date to auto-schedule reminders",
      });
    }

    const result = await autoScheduleInvoiceReminders(invoiceId, companyId, {
      preset,
      config,
      ...simpleOptions,
    });

    return res.status(result.success ? 201 : 400).json(result);
  } catch (err) {
    console.error("autoScheduleInvoiceController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function createSchedulePatternController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const { pattern, customConfig } = req.body;

    const result = await generateSchedulesForInvoice(
      invoiceId,
      companyId,
      pattern,
      customConfig
    );

    return res.status(result.success ? 201 : 400).json(result);
  } catch (err) {
    console.error("createSchedulePatternController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function getAvailablePatternsController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
   // console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const patterns = getAvailablePatterns();
    return res.json({ success: true, patterns });
  } catch (err) {
    console.error("getAvailablePatternsController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}
