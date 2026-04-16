import {
  createSchedule,
  createMultipleSchedules,
  getSchedules,
  getScheduleById,
  cancelSchedule,
  deleteAllSchedulesForInvoice,
} from "../../services/reminder/scheduleService.js";
import { executeSchedule } from "../../services/reminder/reminderJobService.js"

export async function createScheduleController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const { scheduledAt, ruleId, channel = "call", language, tone } = req.body;

    const result = await createSchedule({
      invoiceId,
      companyId,
      scheduledAt,
      ruleId,
      channel,
      language,
      tone,
    });

    return res.status(result.success ? 201 : 400).json({ message: "Schedule created successfully", result });
  } catch (err) {
    console.error("createScheduleController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function createMultipleSchedulesController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const { scheduledTimes, ruleId, channel = "call", language, tone } = req.body;

    const result = await createMultipleSchedules({
      invoiceId,
      companyId,
      scheduledTimes,
      ruleId,
      channel,
      language,
      tone,
    });

    return res.status(result.success ? 201 : 400).json({ message: "Multi Schedules created successfully", result });
  } catch (err) {
    console.error("createMultipleSchedulesController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function getSchedulesController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const result = await getSchedules({
      invoiceId,
      companyId,
      query: req.query,
    });

    return res.json(result);
  } catch (err) {
    console.error("getSchedulesController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function getScheduleByIdController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { scheduleId } = req.params;
    const result = await getScheduleById({ scheduleId, companyId });
    return res.json(result);
  } catch (err) {
    console.error("getScheduleByIdController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function cancelScheduleController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { scheduleId } = req.params;
    const result = await cancelSchedule({ scheduleId, companyId });
    return res.json(result);
  } catch (err) {
    console.error("cancelScheduleController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function deleteAllSchedulesController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id: invoiceId } = req.params;
    const result = await deleteAllSchedulesForInvoice({ invoiceId, companyId });
    return res.json(result);
  } catch (err) {
    console.error("deleteAllSchedulesController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

export async function executeScheduleController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { scheduleId } = req.params;
    const result = await executeSchedule({ scheduleId });

    return res.json(result);
  } catch (err) {
    console.error("executeScheduleController", err);
    return res
      .status(500)
      .json({ success: false, message: err.message || "Server error" });
  }
}

