
import prisma from "../../utils/prisma.js";
import { createSchedulesFromPlan } from "./scheduleEngine.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("autoScheduleService");

export const SchedulePresets = {
  COMPREHENSIVE: {
    mode: "slab",
    slab: {
      callsPerDay: 1, // Reduced from 3 to be professional
      times: ["11:00"],
      beforeDays: 3,
      afterDays: 7,
      weekendOnly: false,
      channel: "whatsapp", // Default to WhatsApp for less friction
    },
  },
  GENTLE_ESCALATION: {
    mode: "auto",
    auto: {
      beforeDays: 3,
      beforeTimes: ["10:30"],
      onTimes: ["10:00"],
      afterEnabled: true,
      afterDays: 7,
      afterTimes: ["11:00"],
      channel: "whatsapp",
    }
  }
};

export const CommonPatterns = {
  SINGLE_DAILY_WHATSAPP: {
    mode: "slab",
    slab: {
      callsPerDay: 1,
      times: ["11:00"],
      beforeDays: 3,
      afterDays: 3,
      weekendOnly: false,
      channel: "whatsapp",
    },
  },
  PROFESSIONAL_FOLLOWUP: {
    mode: "auto",
    auto: {
      beforeDays: 2,
      beforeTimes: ["11:00"],
      onTimes: ["10:00"],
      afterEnabled: true,
      afterDays: 14,
      afterTimes: ["12:00"],
      channel: "email",
    }
  },
  GENTLE_REMINDERS: {
    mode: "slab",
    slab: {
      callsPerDay: 1,
      times: ["10:30"],
      beforeDays: 3,
      afterDays: 14,
      weekendOnly: false,
      channel: "whatsapp",
    }
  },
  DAILY_AFTER_DUE: {
    mode: "slab",
    slab: {
      callsPerDay: 1,
      times: ["10:00"],
      beforeDays: 0,
      afterDays: 7,
      weekendOnly: false,
      channel: "call",
    },
  },
  HOURLY_AFTER_DUE: {
    mode: "slab",
    slab: {
      callsPerDay: "hourly",
      beforeDays: 0,
      afterDays: 2,
      weekendOnly: false,
      channel: "email",
    }
  }
};

export async function autoScheduleInvoiceReminders(
  invoiceId,
  companyId,
  options = {}
) {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { customer: true },
    });

    if (!invoice)
      return { success: false, message: "Invoice not found", count: 0 };

    if (!["Unpaid", "PartiallyPaid"].includes(invoice.status))
      return {
        success: false,
        message: `Invoice status is ${invoice.status}`,
        count: 0,
      };
    if (!invoice.dueDate)
      return { success: false, message: "Invoice has no due date", count: 0 };

    let plan = null;
    if (options.preset) {
      // Search in presets first, then common patterns
      plan = SchedulePresets[options.preset] || CommonPatterns[options.preset] || SchedulePresets.COMPREHENSIVE;
    } else if (options.config) {
      plan = options.config;
    } else {
      plan = {
        mode: "auto",
        auto: {
          beforeDays: 1,
          beforeTimes: ["10:00"],
          onTimes: ["10:00"],
          afterEnabled: false,
          afterDays: 0,
          afterTimes: ["10:00"],
          channel: "call",
        },
      };
    }

    // Skip if schedules already exist (unless skipExistingCheck is true)
    if (!options.skipExistingCheck) {
      const existing = await prisma.invoiceReminderSchedule.count({
        where: { invoiceId },
      });
      if (existing > 0)
        return {
          success: true,
          message: "Existing schedules present, skipping auto-creation",
          count: 0,
        };
    }

    // Fetch professional hours config & AI timing
    const config = await prisma.reminderAutomationConfig.findUnique({
      where: { companyId }
    });

    const channel = plan.channel || plan.slab?.channel || plan.auto?.channel || "call";

    // Channel-aware validation
    if (['call', 'whatsapp', 'sms'].includes(channel)) {
      if (!invoice.customer?.phone && !invoice.customerPhone) {
        return { success: false, message: `Customer has no phone for ${channel}`, count: 0 };
      }
    } else if (channel === 'email') {
      if (!invoice.customer?.email && !invoice.customerEmail) {
        return { success: false, message: "Customer has no email", count: 0 };
      }
    }

    let optimalTime = null;
    if (config?.aiTimingEnabled) {
      try {
        const { getSmartReminderSuggestion } = await import("./ReminderAnalyticsService.js");
        const suggestion = await getSmartReminderSuggestion(invoiceId, companyId);
        if (suggestion.success && suggestion.suggestion) {
          optimalTime = suggestion.suggestion.optimalTime;
        }
      } catch (err) {
        logger.warn("Failed to fetch AI optimal time", err);
      }
    }

    const scheduleDates = createSchedulesFromPlan(
      plan,
      invoice.dueDate,
      invoice.issueDate || invoice.createdAt,
      {
        professionalStartHour: config?.professionalStartHour,
        professionalEndHour: config?.professionalEndHour,
        optimalTime
      }
    );

    if (scheduleDates.length === 0)
      return {
        success: false,
        message: "No future schedules generated",
        count: 0,
      };

    const created = await prisma.$transaction(
      scheduleDates.map((dt) =>
        prisma.invoiceReminderSchedule.create({
          data: {
            invoiceId,
            companyId,
            scheduledAt: dt,
            status: "Pending",
            channel,
          },
        })
      )
    );

    return {
      success: true,
      message: `Created ${created.length} reminder schedule(s)`,
      count: created.length,
      schedules: created,
    };
  } catch (err) {
    logger.error("autoScheduleInvoiceReminders error:", err);
    return { success: false, message: err.message, count: 0 };
  }
}

export async function generateSchedulesForInvoice(
  invoiceId,
  companyId,
  pattern,
  customConfig
) {
  // Reuse logic from autoScheduleInvoiceReminders for consistency
  return autoScheduleInvoiceReminders(invoiceId, companyId, {
    preset: pattern,
    config: customConfig,
    skipExistingCheck: true
  });
}

export function getAvailablePatterns() {
  return {
    PROFESSIONAL_FOLLOWUP: {
      name: "Professional Follow-up (Auto)",
      config: CommonPatterns.PROFESSIONAL_FOLLOWUP,
    },
    GENTLE_REMINDERS: {
      name: "Gentle Reminders (WhatsApp)",
      config: CommonPatterns.GENTLE_REMINDERS,
    },
    HOURLY_AFTER_DUE: {
      name: "Escalated: Hourly Email (Post-Due)",
      config: CommonPatterns.HOURLY_AFTER_DUE,
    },
    DAILY_AFTER_DUE: {
      name: "Firm: Daily Call (Post-Due)",
      config: CommonPatterns.DAILY_AFTER_DUE,
    },
    COMPREHENSIVE: {
      name: "Comprehensive SaaS Default",
      config: SchedulePresets.COMPREHENSIVE,
    },
  };
}
