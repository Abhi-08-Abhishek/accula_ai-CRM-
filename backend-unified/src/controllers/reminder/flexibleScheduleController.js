
import { autoScheduleInvoiceReminders, CommonPatterns } from "../../services/reminder/autoScheduleService.js";
import { generateSchedules, SchedulePresets } from "../../services/reminder/scheduleService.js";
import { scheduleRepository } from "../../services/reminder/scheduleService.js";
import prisma from "../../utils/prisma.js";

/**
 * POST /api/reminder/:id/auto-schedule
 * Auto-generate schedules for an invoice based on flexible configuration
 */
export const autoScheduleInvoice = async (req, res) => {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    // console.log("companyid userid",userId,companyId)
    if (!userId || !companyId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const { id: invoiceId } = req.params;
    const { preset, config, ...simpleOptions } = req.body;

    // Verify invoice exists and belongs to company
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        companyId
      },
      select: {
        id: true,
        invoiceNumber: true,
        dueDate: true,
        status: true
      }
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    if (!invoice.dueDate) {
      return res.status(400).json({
        success: false,
        message: "Invoice must have a due date to auto-schedule reminders"
      });
    }

    // Auto-generate schedules
    const result = await autoScheduleInvoiceReminders(invoiceId, companyId, {
      preset,
      config,
      ...simpleOptions
    });

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message,
        count: 0
      });
    }

    return res.status(201).json({
      success: true,
      message: result.message,
      count: result.count,
      schedules: result.schedules
    });
  } catch (error) {
    console.error("❌ Error auto-scheduling invoice:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to auto-schedule reminders",
      error: error.message
    });
  }
};

/**
 * POST /api/reminder/:id/schedule-pattern
 * Create schedules using a predefined pattern or custom configuration
 */
export const createSchedulePattern = async (req, res) => {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const { id: invoiceId } = req.params;
    const { pattern, customConfig } = req.body;

    // Get invoice
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        companyId
      },
      select: {
        id: true,
        invoiceNumber: true,
        dueDate: true,
        issueDate: true,
        status: true,
        createdAt: true,
        customer: {
          select: { phone: true }
        }
      }
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    if (!invoice.dueDate) {
      return res.status(400).json({
        success: false,
        message: "Invoice must have a due date"
      });
    }

    if (!invoice.customer?.phone) {
      return res.status(400).json({
        success: false,
        message: "Customer does not have a phone number"
      });
    }

    // Determine configuration
    let scheduleConfig;
    if (customConfig) {
      scheduleConfig = customConfig;
    } else if (pattern && CommonPatterns[pattern]) {
      scheduleConfig = CommonPatterns[pattern];
    } else if (pattern && SchedulePresets[pattern]) {
      scheduleConfig = SchedulePresets[pattern];
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid pattern. Use 'pattern' (THREE_CALLS_DAILY, DAILY_TWO_CALLS, etc.) or 'customConfig'"
      });
    }

    // Generate schedules
    const scheduleDates = generateSchedules(
      scheduleConfig,
      invoice.dueDate,
      invoice.issueDate || invoice.createdAt
    );

    if (scheduleDates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No schedules generated (all dates in past?)"
      });
    }

    // Create schedules
    const schedules = await scheduleRepository.createMultipleSchedules(
      invoiceId,
      companyId,
      scheduleDates,
      null
    );

    // Store config in first schedule
    if (schedules.length > 0) {
      await prisma.invoiceReminderSchedule.update({
        where: { id: schedules[0].id },
        data: { scheduleConfig: scheduleConfig }
      });
    }

    return res.status(201).json({
      success: true,
      message: `Created ${schedules.length} reminder schedule(s)`,
      count: schedules.length,
      pattern: pattern || "custom",
      schedules: schedules.map(s => ({
        id: s.id,
        scheduledAt: s.scheduledAt
      }))
    });
  } catch (error) {
    console.error("❌ Error creating schedule pattern:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create schedule pattern",
      error: error.message
    });
  }
};

/**
 * GET /api/reminder/patterns
 * Get list of available schedule patterns
 */
export const getAvailablePatterns = async (req, res) => {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    return res.json({
      success: true,
      patterns: {
        THREE_CALLS_DAILY: {
          name: "3 Calls Daily Before Due Date",
          description: "Call 3 times per day (10am, 2pm, 6pm) for 3 days before due date",
          config: CommonPatterns.THREE_CALLS_DAILY
        },
        DAILY_TWO_CALLS: {
          name: "Daily 2 Calls Before Due Date",
          description: "Call 2 times per day (10am, 6pm) for 5 days before due date",
          config: CommonPatterns.DAILY_TWO_CALLS
        },
        HOURLY_AFTER_DUE: {
          name: "Hourly After Due Date",
          description: "Call every hour after due date for 7 days",
          config: CommonPatterns.HOURLY_AFTER_DUE
        },
        DAILY_AFTER_DUE: {
          name: "Daily 2 Calls After Due Date",
          description: "Call 2 times per day (10am, 6pm) after due date for 7 days",
          config: CommonPatterns.DAILY_AFTER_DUE
        },
        COMPREHENSIVE: {
          name: "Comprehensive (Before + On + After)",
          description: "Calls before due date, on due date, and hourly after due date",
          config: SchedulePresets.COMPREHENSIVE
        }
      }
    });
  } catch (error) {
    console.error("❌ Error getting patterns:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to get patterns",
      error: error.message
    });
  }
};

/**
 * POST /api/reminder/invoice-created
 * Webhook endpoint to be called when invoice is created
 * Auto-generates schedules based on invoice due date
 */
export const handleInvoiceCreated = async (req, res) => {
  try {
    const { invoiceId, companyId, reminderConfig } = req.body;

    if (!invoiceId || !companyId) {
      return res.status(400).json({
        success: false,
        message: "invoiceId and companyId are required"
      });
    }

    // Auto-generate schedules
    const result = await autoScheduleInvoiceReminders(
      invoiceId,
      companyId,
      reminderConfig || {}
    );

    return res.status(201).json({
      success: result.success,
      message: result.message,
      count: result.count,
      schedules: result.schedules || []
    });
  } catch (error) {
    console.error("❌ Error handling invoice created:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to schedule reminders",
      error: error.message
    });
  }
};

export default {
  autoScheduleInvoice,
  createSchedulePattern,
  getAvailablePatterns,
  handleInvoiceCreated
};

