// src/repositories/scheduleRepository.js
import prisma from "../../../utils/prisma.js";

export const scheduleRepository = {
  async getDueSchedules() {
    const now = new Date();
    return prisma.invoiceReminderSchedule.findMany({
      where: {
        status: "Pending",
        scheduledAt: { lte: now },
        invoice: {
          status: { in: ["Unpaid", "PartiallyPaid"] },
        },
      },
      include: { invoice: { include: { customer: true } } },
      orderBy: { scheduledAt: "asc" },
    });
  },
};
