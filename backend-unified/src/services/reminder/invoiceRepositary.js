// src/repositories/invoiceRepository.js
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('invoiceRepository');

export const invoiceRepository = {
  async getInvoicesForReminder() {
    try {
      const now = new Date();
      const invs = await prisma.invoice.findMany({
        where: {
          status: { in: ['Unpaid', 'PartiallyPaid'] },
          dueDate: { lte: now },
        },
        include: {
          customer: { select: { name: true, phone: true, email: true } },
          reminderPlan: { include: { rules: true } }
        },
        orderBy: { dueDate: 'asc' }
      });

      return invs.map(inv => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customer?.name ?? inv.customerName,
        customerPhone: inv.customer?.phone ?? inv.customerPhone,
        customerEmail: inv.customer?.email ?? inv.customerEmail,
        dueDate: inv.dueDate,
        amount: inv.totalAmount ?? inv.amount,
        status: inv.status,
        companyId: inv.companyId,
        reminderRules: null,
        remindersSent: inv.remindersCount ?? 0,
        totalLimit: inv.reminderPlan?.maxReminders ?? null
      }));
    } catch (err) {
      logger.error('getInvoicesForReminder error:', err);
      throw err;
    }
  },

  async getInvoiceById(invoiceId, companyId = null) {
    try {
      const where = { id: invoiceId };
      if (companyId) where.companyId = companyId;
      const inv = await prisma.invoice.findFirst({
        where,
        include: {
          customer: { select: { name: true, phone: true, email: true } },
          reminderPlan: { include: { rules: true } }
        }
      });
      if (!inv) return null;
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customer?.name ?? inv.customerName,
        customerPhone: inv.customer?.phone ?? inv.customerPhone,
        customerEmail: inv.customer?.email ?? inv.customerEmail,
        dueDate: inv.dueDate,
        amount: inv.totalAmount ?? inv.amount,
        status: inv.status,
        reminderRules: null,
        remindersSent: inv.remindersCount ?? 0,
        totalLimit: inv.reminderPlan?.maxReminders ?? null,
        companyId: inv.companyId,
        reminderCalled: inv.reminderCalled ?? false,
        reminderCalledAt: inv.reminderCalledAt ?? null
      };
    } catch (err) {
      logger.error('getInvoiceById error:', err);
      throw err;
    }
  },

  async logReminder(invoiceId, ruleId, channel, status, meta = {}, scheduleId = null) {
    try {
      await prisma.reminderLog.create({
        data: {
          invoiceId,
          ruleId: ruleId || null,
          scheduleId: scheduleId || null,
          channel,
          status,
          response: meta,
          attemptedAt: new Date()
        }
      });
    } catch (err) {
      logger.error('logReminder error:', err);
    }
  },

  async markReminderSent(invoiceId) {
    try {
      await prisma.invoice.update({ where: { id: invoiceId }, data: { remindersCount: { increment: 1 }, reminderCalled: true, reminderCalledAt: new Date() } });
    } catch (err) {
      logger.error('markReminderSent error:', err);
      throw err;
    }
  },

  async resetReminderStatus(invoiceId) {
    try {
      await prisma.invoice.update({ where: { id: invoiceId }, data: { reminderCalled: false, reminderCalledAt: null, remindersCount: 0 } });
    } catch (err) {
      logger.error('resetReminderStatus error:', err);
      throw err;
    }
  },

  async countRemindersToday(invoiceId) {
    try {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const cnt = await prisma.reminderLog.count({ where: { invoiceId, attemptedAt: { gte: start, lte: end }, status: 'success' } });
      return cnt;
    } catch (err) {
      logger.error('countRemindersToday error:', err);
      return 0;
    }
  }
};
