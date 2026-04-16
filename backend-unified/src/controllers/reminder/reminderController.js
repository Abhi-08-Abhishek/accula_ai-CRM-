import {
  remindInvoice,
  getPendingReminders,
  getReminderStatus,
  resetReminder,
  runReminderJob,
  getReminderConfig,
  updateReminderConfig,
  previewReminderContent,
} from "../../services/reminder/reminderJobService.js";

export async function remindInvoiceController(req, res) {
  try {
    const { userId, employeeId, companyId } = req.context;
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const { channel = "call", language, tone } = req.body; // call | sms | whatsapp | email

    const result = await remindInvoice({ invoiceId, companyId, channel, language, tone });
    return res.json(result);
  } catch (err) {
    console.error("remindInvoiceController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function getPendingRemindersController(req, res) {
  try {
    const { userId, employeeId, companyId } = req.context;
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const result = await getPendingReminders({ companyId });
    return res.json(result);
  } catch (err) {
    console.error("getPendingRemindersController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function getReminderStatusController(req, res) {
  try {
    const { userId, employeeId, companyId } = req.context;
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const result = await getReminderStatus({ invoiceId, companyId });
    return res.json(result);
  } catch (err) {
    console.error("getReminderStatusController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function resetReminderController(req, res) {
  try {
    const { userId, employeeId, companyId } = req.context;
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const result = await resetReminder({ invoiceId, companyId });
    return res.json(result);
  } catch (err) {
    console.error("resetReminderController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function triggerJobController(req, res) {
  try {
    const { mode = "manual", channel, language, tone } = req.body || {};
    const { companyId } = req.context;
    await runReminderJob(mode, { channel, language, tone, companyId });
    return res.json({ success: true, message: "Reminder job triggered" });
  } catch (err) {
    console.error("triggerJobController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function getReminderConfigController(req, res) {
  try {
    const { companyId } = req.context;
    if (!companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const result = await getReminderConfig(companyId);
    return res.json(result);
  } catch (err) {
    console.error("getReminderConfigController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function updateReminderConfigController(req, res) {
  try {
    const { companyId } = req.context;
    if (!companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const result = await updateReminderConfig(companyId, req.body);
    return res.json(result);
  } catch (err) {
    console.error("updateReminderConfigController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function previewReminderController(req, res) {
  try {
    const { companyId } = req.context;
    if (!companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const { channel = "email", tone = "polite", language } = req.body;

    const result = await previewReminderContent({ invoiceId, companyId, channel, tone, language });
    return res.json(result);
  } catch (err) {
    console.error("previewReminderController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}
