// src/repositories/invoiceRepository.js
import prisma from "../../../utils/prisma.js";

export const invoiceRepository = {
  async getInvoiceById(invoiceId, companyId = null) {
    const where = { id: invoiceId };
    if (companyId) where.companyId = companyId;

    const inv = await prisma.invoice.findFirst({
      where,
      include: {
        customer: { select: { name: true, phone: true, email: true } },
        reminderPlan: { include: { rules: true } },
      },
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
      remindersSent: inv.remindersCount ?? 0,
      companyId: inv.companyId,
      reminderCalled: inv.reminderCalled ?? false,
      reminderCalledAt: inv.reminderCalledAt ?? null,
    };
  },
};
