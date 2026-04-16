// src/repositories/scheduleRepository.js
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('scheduleRepository');

export const scheduleRepository = {
  async createSchedule(invoiceId, companyId, scheduledAt, ruleId = null) {
    try {
      const scheduledDate = new Date(scheduledAt);
      if (scheduledDate <= new Date()) throw new Error('Scheduled time must be in the future');

      const invoice = await prisma.invoice.findFirst({ where: { id: invoiceId, companyId, status: { in: ['Unpaid', 'PartiallyPaid'] } }, include: { customer: true } });
      if (!invoice) throw new Error('Invoice not found or not eligible');
      if (!invoice.customer?.phone && !invoice.customerPhone) throw new Error('Customer has no phone');

      const schedule = await prisma.invoiceReminderSchedule.create({ data: { invoiceId, companyId, scheduledAt: scheduledDate, ruleId, status: 'Pending' }, include: { invoice: { select: { invoiceNumber: true, customer: { select: { name: true } } } } } });
      return schedule;
    } catch (err) {
      logger.error('createSchedule error:', err);
      throw err;
    }
  },

  async createMultipleSchedules(invoiceId, companyId, scheduledTimes = [], ruleId = null) {
    try {
      const now = new Date();
      for (const t of scheduledTimes) {
        const sd = new Date(t);
        if (isNaN(sd.getTime())) throw new Error(`Invalid date: ${t}`);
        if (sd <= now) throw new Error(`Scheduled time must be in the future: ${t}`);
      }

      const invoice = await prisma.invoice.findFirst({ where: { id: invoiceId, companyId, status: { in: ['Unpaid', 'PartiallyPaid'] } }, include: { customer: true } });
      if (!invoice) throw new Error('Invoice not found or not eligible');
      if (!invoice.customer?.phone && !invoice.customerPhone) throw new Error('Customer has no phone');

      const created = await prisma.$transaction(scheduledTimes.map(t => prisma.invoiceReminderSchedule.create({ data: { invoiceId, companyId, scheduledAt: new Date(t), ruleId, status: 'Pending' } })));
      return created;
    } catch (err) {
      logger.error('createMultipleSchedules error:', err);
      throw err;
    }
  },

  async getSchedulesByInvoice(invoiceId, companyId) {
    try {
      const schedules = await prisma.invoiceReminderSchedule.findMany({ where: { invoiceId, companyId }, include: { invoice: { select: { invoiceNumber: true, customer: { select: { name: true } } } } }, orderBy: { scheduledAt: 'asc' } });
      return schedules;
    } catch (err) {
      logger.error('getSchedulesByInvoice error:', err);
      throw err;
    }
  },

  async getScheduleById(scheduleId, companyId) {
    try {
      const schedule = await prisma.invoiceReminderSchedule.findFirst({ where: { id: scheduleId, companyId }, include: { invoice: { select: { id: true, invoiceNumber: true, customer: { select: { name: true, phone: true } } } } } });
      return schedule;
    } catch (err) {
      logger.error('getScheduleById error:', err);
      throw err;
    }
  },

  async getDueSchedules() {
    try {
      const now = new Date();
      const schedules = await prisma.invoiceReminderSchedule.findMany({
        where: {
          status: 'Pending',
          OR: [{ scheduledAt: { lte: now } }, { isRecurring: true, nextScheduledAt: { lte: now } }],
          invoice: { status: { in: ['Unpaid', 'PartiallyPaid'] }, customer: { phone: { not: null } } }
        },
        include: { invoice: { include: { customer: true } } },
        orderBy: { scheduledAt: 'asc' }
      });
      return schedules;
    } catch (err) {
      logger.error('getDueSchedules error:', err);
      throw err;
    }
  },

  async updateScheduleStatus(scheduleId, status, errorMessage = null, nextScheduledAt = null) {
    try {
      const data = { status, updatedAt: new Date() };
      if (status === 'Completed') data.executedAt = new Date();
      if (errorMessage) data.errorMessage = errorMessage;
      if (nextScheduledAt) {
        data.nextScheduledAt = nextScheduledAt;
        data.recurrenceCount = { increment: 1 };
        if (status === 'Completed') {
          data.status = 'Pending';
          data.scheduledAt = nextScheduledAt;
        }
      }
      const schedule = await prisma.invoiceReminderSchedule.update({ where: { id: scheduleId }, data });
      return schedule;
    } catch (err) {
      logger.error('updateScheduleStatus error:', err);
      throw err;
    }
  },

  async cancelSchedule(scheduleId, companyId) {
    try {
      const schedule = await prisma.invoiceReminderSchedule.findFirst({ where: { id: scheduleId, companyId, status: 'Pending' } });
      if (!schedule) throw new Error('Schedule not found or cannot be cancelled');
      const cancelled = await prisma.invoiceReminderSchedule.update({ where: { id: scheduleId }, data: { status: 'Cancelled', updatedAt: new Date() } });
      return cancelled;
    } catch (err) {
      logger.error('cancelSchedule error:', err);
      throw err;
    }
  },

  async deleteAllSchedulesForInvoice(invoiceId, companyId) {
    try {
      const result = await prisma.invoiceReminderSchedule.deleteMany({ where: { invoiceId, companyId } });
      return result.count;
    } catch (err) {
      logger.error('deleteAllSchedulesForInvoice error:', err);
      throw err;
    }
  }
};
