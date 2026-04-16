// src/services/reminderJobService.js
import cron from "node-cron";
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import notificationService from "../notification/notificationService.js";
import { aiInsightsService } from "../gst-ai/aiInsightsService.js";

import {
  makeInvoiceReminderCall,
  sendSMSReminder,
  sendWhatsAppReminder,
  sendEmailReminder,
} from "./callService.js";
import { normalizePhone } from "../../utils/reminder/phoneUtils.js";
import { ensureProfessional } from "../../utils/reminder/timeUtils.js";
import {
  PROGRESSION_CHAIN,
  CHANNEL_ETIQUETTE,
  getNextBestChannel,
  getNextAvailableChannel,
  isWithinEtiquette
} from "../../utils/reminder/etiquetteUtils.js";

const logger = createLogger("reminderJobService");
let isJobRunning = false;

async function generateReminderMessageData({ invoice, channel, language, tone: requestedTone, companyId }) {
  const companyName = invoice.company?.name || "our company";
  const amount = invoice.totalAmount || invoice.total || 0;
  const dueDateStr = invoice.dueDate ? new Date(invoice.dueDate).toDateString() : "not specified";

  let tone = requestedTone || 'polite';
  let subject = `Payment Reminder: Invoice ${invoice.invoiceNumber}`;
  let message = '';
  let aiContent = null;
  let aiGenerated = false;

  try {
    // Only fetch smart suggestion if tone is NOT explicitly overridden
    if (!requestedTone) {
      const { getSmartReminderSuggestion } = await import("./ReminderAnalyticsService.js");
      const suggestionResult = await getSmartReminderSuggestion(invoice.id, companyId);
      if (suggestionResult.success && suggestionResult.suggestion) {
        tone = suggestionResult.suggestion.tone;
      }
    }

    // Step 1: Check if GenAI is enabled for this tenant
    const configResult = await prisma.reminderAutomationConfig.findUnique({ where: { companyId } });
    if (configResult?.aiToneEnabled) {
      const { reminderAIService } = await import("./ReminderAIService.js");
      aiContent = await reminderAIService.generateReminderContent({
        invoice,
        customer: invoice.customer,
        company: invoice.company,
        tone,
        channel,
        language,
        history: {
          count: invoice.remindersCount || 0,
          lastSent: invoice.reminderCalledAt
        }
      });
    }
  } catch (err) {
    logger.warn("Could not get AI suggestion/content, falling back to static templates", err);
  }

  if (aiContent && aiContent.success) {
    message = aiContent.body;
    subject = aiContent.subject || subject;
    aiGenerated = true;
    logger.info(`✨ Generative AI content used for invoice ${invoice.id}`);
  } else {
    // Universal AI Narration (Replaces legacy static templates)
    const narration = await aiInsightsService.narrateEvent(
      companyId,
      'INVOICE_REMINDER',
      {
        invoiceNumber: invoice.invoiceNumber,
        amount: `${invoice.currency || 'INR'} ${amount}`,
        dueDate: dueDateStr,
        tone,
        customerName: invoice.customer?.name || "Customer"
      },
      `You are a professional financial assistant. Use a ${tone} tone. CRITICAL: Use 'Rupees' for currency. NEVER use '$'.`
    );

    if (narration) {
      subject = narration.title || subject;
      message = narration.message;
      aiGenerated = true;
    } else {
      // Emergency dynamic fallback if AI is completely down (strictly data-grounded)
      message = `Payment of ${amount} for invoice ${invoice.invoiceNumber} is due on ${dueDateStr}. From: ${companyName}.`;
    }
  }

  return { subject, message, tone, aiGenerated };
}

async function processReminderByChannel(invoice, scheduleOrChannel, overrideLanguage, overrideTone) {
  const schedule =
    typeof scheduleOrChannel === "string"
      ? { channel: scheduleOrChannel }
      : scheduleOrChannel;

  const channel = schedule.channel || "call";

  // Use config from schedule if available (for future scheduled reminders)
  const config = schedule.scheduleConfig || {};
  const effectiveLanguage = overrideLanguage || config.language;
  const effectiveTone = overrideTone || config.tone;

  const language = (effectiveLanguage && effectiveLanguage !== 'auto') ? effectiveLanguage : (invoice.customer?.preferredLanguage || "en-IN");
  const companyId = invoice.companyId;

  logger.info(`Process reminder: channel=${channel}, company=${companyId}, invoice=${invoice.id}`);

  const rawPhone = invoice.customer?.phone || invoice.customerPhone;
  const phone = normalizePhone(rawPhone);
  const email = invoice.customer?.email || invoice.customerEmail;

  if (!phone && !email) {
    throw new Error("No contact information available");
  }

  const { subject, message, tone, aiGenerated } = await generateReminderMessageData({
    invoice,
    channel,
    language,
    tone: effectiveTone,
    companyId
  });

  const amount = invoice.totalAmount || invoice.total || 0;
  const companyName = invoice.company?.name || "our company";

  switch (channel) {
    case "call":
      if (!phone) throw new Error("No phone number for call");
      return await makeInvoiceReminderCall({
        customerName: invoice.customer?.name || invoice.customerName,
        customerPhone: phone,
        invoiceNumber: invoice.invoiceNumber,
        amount: amount,
        dueDate: invoice.dueDate,
        companyName: invoice.company?.name || "our company",
        language: language,
        tone: tone,
        message: message // Pass the AI message
      });

    case "sms":
      if (!phone) throw new Error("No phone number for SMS");
      return await sendSMSReminder({ phone, message });

    case "whatsapp":
      if (!phone) throw new Error("No phone number for WhatsApp");
      const notification = await notificationService.createNotification({
        companyId,
        customerId: invoice.customerId,
        type: "INVOICE_REMINDER",
        title: subject,
        message: message,
        sendWhatsApp: true,
        data: {
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          buttons: [
            { id: `InvoicePay_${invoice.invoiceNumber}`, text: "💳 Pay Now" },
            { id: `InvoiceDispute_${invoice.invoiceNumber}`, text: "🚩 Dispute" }
          ]
        }
      });
      return { success: !!notification, notification };


    case "email":
      if (!email) throw new Error("No email address");
      return await sendEmailReminder({
        email,
        subject,
        html: `<p>${message.replace(/\n/g, '<br>')}</p>`,
      });

    default:
      throw new Error(`Unsupported channel: ${channel}`);
  }
}

export async function executeSchedule({ scheduleId, channel: overrideChannel, language: overrideLanguage, tone: overrideTone }) {
  const schedule = await prisma.invoiceReminderSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      invoice: { include: { customer: true, company: { include: { reminderConfig: true } } } }
    },
  });

  if (!schedule) return { success: false, message: "Schedule not found" };

  const invoice = schedule.invoice;
  const config = invoice.company?.reminderConfig;

  try {
    const result = await processReminderByChannel(invoice, schedule, overrideLanguage, overrideTone);

    await prisma.invoiceReminderSchedule.update({
      where: { id: schedule.id },
      data: {
        status: result.success ? "Completed" : (schedule.retryCount < (schedule.maxRetries || config?.maxRetries || 3) ? "Pending" : "Failed"),
        executedAt: new Date(),
        retryCount: result.success ? schedule.retryCount : { increment: 1 },
        errorMessage: result.success ? null : result.error || result.message,
        // If failed and no more retries, we could potentially auto-schedule a fallback
        // but for now we just mark as failed.
      },
    });

    // Smart Progression: If failed and retries exhausted, jump to next channel
    if (!result.success && schedule.retryCount + 1 >= (schedule.maxRetries || config?.maxRetries || 3)) {
      const nextChannel = getNextAvailableChannel(schedule.channel, invoice);

      if (nextChannel) {
        logger.info(`🔄 Retries exhausted for ${schedule.id}. Escalating to next channel: ${nextChannel}`);
        await prisma.invoiceReminderSchedule.create({
          data: {
            invoiceId: invoice.id,
            companyId: invoice.companyId,
            channel: nextChannel,
            scheduledAt: ensureProfessional(new Date(), {
              professionalStartHour: Math.max(config?.professionalStartHour ?? 9, CHANNEL_ETIQUETTE[nextChannel]?.start ?? 9),
              professionalEndHour: Math.min(config?.professionalEndHour ?? 20, CHANNEL_ETIQUETTE[nextChannel]?.end ?? 20)
            }),
            status: "Pending",
            retryCount: 0,
            maxRetries: config?.maxRetries || 3
          }
        });
      } else {
        // Notify Manager only if the entire chain is exhausted
        if (config?.notifyManagerOnFailure) {
          try {
            const { createNotification } = await import("../notification/notificationService.js");
            await createNotification({
              companyId: invoice.companyId,
              userId: invoice.company?.createdById,
              type: "INVOICE_REMINDER_FAILED",
              title: "Reminder Progression Exhausted",
              message: `Automated reminder for Invoice ${invoice.invoiceNumber} (Customer: ${invoice.customer?.name}) failed on all channels up to ${schedule.channel}.`,
              priority: "HIGH",
              referenceType: "invoice",
              referenceId: invoice.id,
              sendEmail: true
            });
          } catch (notifyErr) {
            logger.error("Failed to send manager notification", notifyErr);
          }
        }
      }
    }

    await prisma.reminderLog.create({
      data: {
        invoiceId: invoice.id,
        scheduleId: schedule.id,
        channel: schedule.channel,
        status: result.success ? "success" : "failed",
        response: result,
        attemptedAt: new Date(),
      },
    });

    if (result.success) {
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          remindersCount: { increment: 1 },
          reminderCalled: true,
          reminderCalledAt: new Date(),
        },
      });
    }

    return { success: result.success };
  } catch (err) {
    logger.error("executeSchedule error:", err);

    await prisma.invoiceReminderSchedule.update({
      where: { id: schedule.id },
      data: {
        status: schedule.retryCount < (schedule.maxRetries || config?.maxRetries || 3) ? "Pending" : "Failed",
        executedAt: new Date(),
        retryCount: { increment: 1 },
        errorMessage: err.message,
      },
    });

    await prisma.reminderLog.create({
      data: {
        invoiceId: invoice.id,
        scheduleId: schedule.id,
        channel: schedule.channel,
        status: "failed",
        response: { error: err.message },
        attemptedAt: new Date(),
      },
    });

    return { success: false, message: err.message };
  }
}

export async function runReminderJob(mode = "automatic", overrides = {}) {
  if (isJobRunning) {
    logger.debug("Job already running - skipping");
    return;
  }

  isJobRunning = true;
  const start = new Date();
  logger.info(`Reminder job started (mode: ${mode})`);

  try {
    const now = new Date();
    const scheduleWhere = { status: "Pending", scheduledAt: { lte: now } };
    if (overrides.companyId) {
      scheduleWhere.companyId = overrides.companyId;
    }

    const dueSchedules = await prisma.invoiceReminderSchedule.findMany({
      where: scheduleWhere,
      include: {
        invoice: {
          include: {
            customer: true,
            company: {
              include: {
                reminderConfig: true,
              },
            },
          },
        },
      },
      orderBy: { scheduledAt: "asc" },
    });

    for (const s of dueSchedules) {
      try {
        if (s.invoice?.status === 'Paid') {
          logger.info(`✅ Invoice ${s.invoice.invoiceNumber} is already paid. Cancelling schedule ${s.id}.`);
          await prisma.invoiceReminderSchedule.update({
            where: { id: s.id },
            data: { status: 'Cancelled', errorMessage: 'Invoice already paid' }
          });
          continue;
        }

        const metadata = s.invoice?.metadata || {};
        if (metadata.dispute && metadata.dispute.status === 'open') {
          logger.info(`🚩 Invoice ${s.invoice.invoiceNumber} is disputed. Skipping schedule ${s.id}.`);
          continue;
        }

        const config = s.invoice?.company?.reminderConfig;
        const nowHour = now.getHours();
        if (!isWithinEtiquette(s.channel, nowHour, config)) {
          const etiquette = CHANNEL_ETIQUETTE[s.channel] || { start: 9, end: 20 };
          logger.info(`🤫 Channel etiquette guard triggered for ${s.id} (${s.channel}, Now: ${nowHour}h). Postponing.`);

          const nextRun = ensureProfessional(new Date(), {
            professionalStartHour: Math.max(config?.professionalStartHour ?? 9, etiquette.start),
            professionalEndHour: Math.min(config?.professionalEndHour ?? 20, etiquette.end)
          });

          await prisma.invoiceReminderSchedule.update({
            where: { id: s.id },
            data: { scheduledAt: nextRun }
          });
          continue;
        }

        await executeSchedule({
          scheduleId: s.id,
          channel: overrides.channel,
          language: overrides.language,
          tone: overrides.tone
        });
        await new Promise((r) => setTimeout(r, 300));
      } catch (e) {
        logger.error("Execute schedule failure", e);
      }
    }

    if (mode === "manual" && overrides.companyId) {
      // Find all overdue invoices for this company that don't have a schedule for today
      // this gives the user a way to "trigger all" invoices they see in their unpaid list
      const overdueInvoices = await prisma.invoice.findMany({
        where: {
          companyId: overrides.companyId,
          status: { in: ["Unpaid", "PartiallyPaid"] },
          dueDate: { lt: now },
        },
        include: { customer: true, company: true },
      });

      for (const inv of overdueInvoices) {
        try {
          // Check if already processed via schedule in this run
          if (dueSchedules.some(s => s.invoiceId === inv.id)) continue;

          await remindInvoice({
            invoiceId: inv.id,
            companyId: inv.companyId,
            channel: overrides.channel,
            language: overrides.language,
            tone: overrides.tone,
          });
        } catch (e) {
          logger.error(`Manual bulk reminder failed for ${inv.invoiceNumber}`, e);
        }
      }
    }

    if (mode === "automatic") {
      const invoices = await prisma.invoice.findMany({
        where: {
          status: { in: ["Unpaid", "PartiallyPaid"] },
          dueDate: { lt: now },
          lastEscalatedAt: null, // Only auto-escalate once
        },
        include: { company: { include: { reminderConfig: true } } },
      });

      const { createEscalationWorkflow } = await import("./EscalationWorkflowService.js");

      for (const inv of invoices) {
        if (inv.company?.reminderConfig?.autoEscalate) {
          logger.info(`Auto-escalating invoice ${inv.invoiceNumber}`);
          await createEscalationWorkflow(inv.id, inv.companyId);
          await prisma.invoice.update({
            where: { id: inv.id },
            data: { lastEscalatedAt: new Date() }
          });
        }
      }
    }

    const end = new Date();
    logger.info(`Reminder job finished (duration: ${(end - start) / 1000}s)`);
  } catch (err) {
    logger.error("runReminderJob fatal", err);
  } finally {
    isJobRunning = false;
  }
}

export async function previewReminderContent({ invoiceId, companyId, channel = "email", tone = "polite", language }) {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: { customer: true, company: true },
    });

    if (!invoice) return { success: false, message: "Invoice not found" };

    const { subject, message, tone: resultedTone, aiGenerated } = await generateReminderMessageData({
      invoice,
      channel,
      language,
      tone,
      companyId
    });

    return {
      success: true,
      subject,
      Subject: subject,
      body: message,
      message: message,
      content: message,
      tone: resultedTone,
      channel,
      aiGenerated
    };
  } catch (err) {
    logger.error("previewReminderContent error:", err);
    return { success: false, message: err.message };
  }
}

export function startReminderJobWithCron(
  cronExpr = "*/5 * * * *",
  timezone = process.env.TZ || "Asia/Kolkata"
) {
  if (!cron.validate(cronExpr)) throw new Error("Invalid cron expression");

  const task = cron.schedule(
    cronExpr,
    async () => {
      await runReminderJob("automatic");
    },
    { scheduled: true, timezone }
  );

  logger.info(`Reminder cron scheduled: ${cronExpr} (${timezone})`);
  return task;
}

export async function remindInvoice({ invoiceId, companyId, channel = "call", language, tone }) {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: { customer: true, company: true },
    });

    if (!invoice) return { success: false, message: "Invoice not found" };
    if (!invoice.customer?.phone && !invoice.customerPhone && !invoice.customer?.email && !invoice.customerEmail)
      return {
        success: false,
        message: "Customer does not have phone or email",
      };
    if (invoice.status === "Paid")
      return { success: false, message: "Invoice is already paid" };

    const result = await processReminderByChannel(invoice, channel, language, tone);

    await prisma.reminderLog.create({
      data: {
        invoiceId: invoice.id,
        channel,
        status: result.success ? "success" : "failed",
        response: result,
        attemptedAt: new Date(),
      },
    });

    if (result.success) {
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          remindersCount: { increment: 1 },
          reminderCalled: true,
          reminderCalledAt: new Date(),
        },
      });

      return {
        success: true,
        message: `Reminder via ${channel} initiated successfully`,
        data: result,
      };
    } else {
      return {
        success: false,
        message: result.error || `Failed to send ${channel} reminder`,
      };
    }
  } catch (err) {
    logger.error("remindInvoice error:", err);
    return { success: false, message: err.message };
  }
}

export async function getPendingReminders({ companyId }) {
  try {
    const now = new Date();
    const invoices = await prisma.invoice.findMany({
      where: {
        companyId,
        status: { in: ["Unpaid", "PartiallyPaid"] },
        dueDate: { lte: now },
      },
      include: { customer: true },
    });

    const mapped = invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerName: inv.customer?.name ?? inv.customerName,
      customerPhone: inv.customer?.phone ?? inv.customerPhone,
      customerEmail: inv.customer?.email ?? inv.customerEmail,
      amount: inv.totalAmount ?? inv.amount,
      dueDate: inv.dueDate,
      status: inv.status,
    }));

    return { success: true, count: mapped.length, invoices: mapped };
  } catch (err) {
    logger.error("getPendingReminders error:", err);
    return { success: false, message: err.message };
  }
}

export async function getReminderStatus({ invoiceId, companyId }) {
  try {
    const inv = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: { customer: true },
    });
    if (!inv) return { success: false, message: "Invoice not found" };

    const called = inv.reminderCalled ?? false;
    const hasPhone = !!(inv.customerPhone || inv.customer?.phone);
    const hasEmail = !!(inv.customerEmail || inv.customer?.email);

    const [scheduleCount, nextSchedule, lastSentLog] = await Promise.all([
      prisma.invoiceReminderSchedule.count({
        where: { invoiceId, status: 'Pending' }
      }),
      prisma.invoiceReminderSchedule.findFirst({
        where: { invoiceId, status: 'Pending', scheduledAt: { gte: new Date() } },
        orderBy: { scheduledAt: 'asc' }
      }),
      prisma.reminderLog.findFirst({
        where: { invoiceId, status: 'success' },
        orderBy: { attemptedAt: 'desc' }
      })
    ]);

    let statusText = 'Not Scheduled';
    if (scheduleCount > 0) {
      statusText = `${scheduleCount} Pending`;
    } else if (called) {
      statusText = 'Sent';
    }

    return {
      success: true,
      invoiceId,
      status: statusText,
      attemptCount: inv.remindersCount || 0,
      lastSent: lastSentLog?.attemptedAt || inv.reminderCalledAt || null,
      nextScheduled: nextSchedule?.scheduledAt || null,
      data: {
        invoice: {
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          dueDate: inv.dueDate,
          status: inv.status,
        },
        reminder: {
          called,
          hasPhone,
          hasEmail,
          canCall: !called && inv.status !== "Paid" && hasPhone,
          pendingSchedules: scheduleCount,
        },
      },
    };
  } catch (err) {
    logger.error("getReminderStatus error:", err);
    return { success: false, message: err.message };
  }
}

export async function resetReminder({ invoiceId, companyId }) {
  try {
    const inv = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
    });
    if (!inv) return { success: false, message: "Invoice not found" };

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        reminderCalled: false,
        reminderCalledAt: null,
        remindersCount: 0,
      },
    });

    return { success: true, message: "Reminder status reset successfully" };
  } catch (err) {
    logger.error("resetReminder error:", err);
    return { success: false, message: err.message };
  }
}

export async function getReminderConfig(companyId) {
  try {
    let config = await prisma.reminderAutomationConfig.findUnique({
      where: { companyId }
    });

    if (!config) {
      // Create default config if not exists
      config = await prisma.reminderAutomationConfig.create({
        data: {
          companyId,
          autoEscalate: true,
          maxRetries: 3,
          retryDelayMinutes: 60,
          fallbackChannel: "sms",
          aiToneEnabled: true,
          aiTimingEnabled: true,
          notifyManagerOnFailure: true,
          proactiveApprovalEnabled: true,
          approvalReminderFrequency: "daily",
          proactiveAnomalyEnabled: true,
          anomalyThreshold: "MEDIUM",
          dailyDigestEnabled: true,
          dailyDigestTime: "09:00"
        }
      });
    }
    return { success: true, data: config };
  } catch (err) {
    logger.error("getReminderConfig error:", err);
    return { success: false, message: err.message };
  }
}

export async function updateReminderConfig(companyId, data) {
  try {
    const config = await prisma.reminderAutomationConfig.upsert({
      where: { companyId },
      update: {
        autoEscalate: data.autoEscalate,
        maxRetries: data.maxRetries,
        retryDelayMinutes: data.retryDelayMinutes,
        fallbackChannel: data.fallbackChannel,
        aiToneEnabled: data.aiToneEnabled,
        aiTimingEnabled: data.aiTimingEnabled,
        notifyManagerOnFailure: data.notifyManagerOnFailure,
        managerEmail: data.managerEmail,
        proactiveApprovalEnabled: data.proactiveApprovalEnabled,
        approvalReminderFrequency: data.approvalReminderFrequency,
        proactiveAnomalyEnabled: data.proactiveAnomalyEnabled,
        anomalyThreshold: data.anomalyThreshold,
        dailyDigestEnabled: data.dailyDigestEnabled,
        dailyDigestTime: data.dailyDigestTime
      },
      create: {
        companyId,
        autoEscalate: data.autoEscalate,
        maxRetries: data.maxRetries,
        retryDelayMinutes: data.retryDelayMinutes,
        fallbackChannel: data.fallbackChannel,
        aiToneEnabled: data.aiToneEnabled,
        aiTimingEnabled: data.aiTimingEnabled,
        notifyManagerOnFailure: data.notifyManagerOnFailure,
        managerEmail: data.managerEmail,
        proactiveApprovalEnabled: data.proactiveApprovalEnabled,
        approvalReminderFrequency: data.approvalReminderFrequency,
        proactiveAnomalyEnabled: data.proactiveAnomalyEnabled,
        anomalyThreshold: data.anomalyThreshold,
        dailyDigestEnabled: data.dailyDigestEnabled,
        dailyDigestTime: data.dailyDigestTime
      }
    });
    return { success: true, data: config };
  } catch (err) {
    logger.error("updateReminderConfig error:", err);
    return { success: false, message: err.message };
  }
}
