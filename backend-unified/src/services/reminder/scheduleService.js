// src/services/scheduleService.js
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("scheduleService");

export async function createSchedule({
  invoiceId,
  companyId,
  scheduledAt,
  ruleId = null,
  channel = "call",
  language,
  tone,
}) {
  try {
    if (!scheduledAt)
      return { success: false, message: "scheduledAt is required" };

    const scheduledDate = new Date(scheduledAt);
    if (isNaN(scheduledDate.getTime()))
      return { success: false, message: "Invalid date format" };

    if (scheduledDate <= new Date())
      return {
        success: false,
        message: "Scheduled time must be in the future",
      };

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: { customer: true },
    });

    if (!invoice) return { success: false, message: "Invoice not found" };

    const schedule = await prisma.invoiceReminderSchedule.create({
      data: {
        invoiceId,
        companyId,
        scheduledAt: scheduledDate,
        ruleId,
        channel,
        status: "Pending",
        scheduleConfig: { language, tone },
      },
    });

    return { success: true, data: schedule };
  } catch (err) {
    logger.error("createSchedule error:", err);
    return { success: false, message: err.message };
  }
}

export async function createMultipleSchedules({
  invoiceId,
  companyId,
  scheduledTimes = [],
  ruleId = null,
  channel = "call",
  language,
  tone,
}) {
  try {
    if (!Array.isArray(scheduledTimes) || scheduledTimes.length === 0)
      return { success: false, message: "scheduledTimes required" };
    if (scheduledTimes.length > 50)
      return { success: false, message: "Too many schedules" };

    const now = new Date();
    const validated = [];
    for (const t of scheduledTimes) {
      const dt = new Date(t);
      if (isNaN(dt.getTime()))
        return { success: false, message: `Invalid date format: ${t}` };
      if (dt <= now)
        return {
          success: false,
          message: `Scheduled time must be in the future: ${t}`,
        };
      validated.push(dt);
    }

    const invoice = await prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        companyId,
        status: { in: ["Unpaid", "PartiallyPaid"] },
      },
      include: { customer: true },
    });
    if (!invoice)
      return {
        success: false,
        message: "Invoice not found or not eligible",
      };
    if (!invoice.customer?.phone && !invoice.customerPhone)
      return { success: false, message: "Customer has no phone" };

    const tx = validated.map((dt) =>
      prisma.invoiceReminderSchedule.create({
        data: {
          invoiceId,
          companyId,
          scheduledAt: dt,
          ruleId,
          status: "Pending",
          channel,
          scheduleConfig: { language, tone },
        },
      })
    );

    const created = await prisma.$transaction(tx);
    return {
      success: true,
      message: `Created ${created.length} schedules`,
      count: created.length,
      data: created,
    };
  } catch (err) {
    logger.error("createMultipleSchedules error:", err);
    return { success: false, message: err.message };
  }
}

export async function getSchedules({ invoiceId, companyId, query = {} }) {
  try {
    let schedules = await prisma.invoiceReminderSchedule.findMany({
      where: { invoiceId, companyId },
      include: {
        invoice: { select: { invoiceNumber: true } },
      },
      orderBy: { scheduledAt: "asc" },
    });

    if (query.status) {
      schedules = schedules.filter((s) => s.status === query.status);
    }

    return { success: true, count: schedules.length, data: schedules };
  } catch (err) {
    logger.error("getSchedules error:", err);
    return { success: false, message: err.message };
  }
}

export async function getScheduleById({ scheduleId, companyId }) {
  try {
    const schedule = await prisma.invoiceReminderSchedule.findFirst({
      where: { id: scheduleId, companyId },
      include: { invoice: { include: { customer: true } } },
    });
    if (!schedule) return { success: false, message: "Schedule not found" };
    return { success: true, data: schedule };
  } catch (err) {
    logger.error("getScheduleById error:", err);
    return { success: false, message: err.message };
  }
}

export async function cancelSchedule({ scheduleId, companyId }) {
  try {
    const schedule = await prisma.invoiceReminderSchedule.findFirst({
      where: { id: scheduleId, companyId, status: "Pending" },
    });
    if (!schedule)
      return {
        success: false,
        message: "Schedule not found or cannot be cancelled",
      };

    const cancelled = await prisma.invoiceReminderSchedule.update({
      where: { id: scheduleId },
      data: { status: "Cancelled", updatedAt: new Date() },
    });

    return { success: true, message: "Schedule cancelled", data: cancelled };
  } catch (err) {
    logger.error("cancelSchedule error:", err);
    return { success: false, message: err.message };
  }
}

export async function deleteAllSchedulesForInvoice({ invoiceId, companyId }) {
  try {
    const res = await prisma.invoiceReminderSchedule.deleteMany({
      where: { invoiceId, companyId },
    });
    return {
      success: true,
      message: `Deleted ${res.count} schedules`,
      count: res.count,
    };
  } catch (err) {
    logger.error("deleteAllSchedulesForInvoice error:", err);
    return { success: false, message: err.message };
  }
}
