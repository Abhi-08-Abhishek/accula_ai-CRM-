
import prisma from "../../utils/prisma.js";
import { resolveOrCreateAccount } from "./autoAccountResolver.js";
import { ACCOUNT_MAPPINGS } from "../../config/invoice/accountMapping.js";

/**
 * Automatically create journal entries for a transaction
 * @param {Object} params
 * @param {"invoice"|"payment"|"expense"} params.type
 * @param {Number} params.amount
 * @param {String} params.description
 * @param {String} params.userId
 * @param {String} params.companyId
 * @param {Number} [params.taxAmount]
 */
export const createJournalEntryAuto = async ({
  type,
  amount,
  description,
  userId,
  companyId,
  taxAmount = 0,
}) => {
  if (!companyId) throw new Error("CompanyId is required");

  const mapping = ACCOUNT_MAPPINGS[type];
  if (!mapping) throw new Error(`Unknown transaction type: ${type}`);

  // --- Resolve or create main accounts ---
  const debitAccount = await resolveOrCreateAccount(
    mapping.debit,
    type === "payment" ? "Asset" : "Receivable",
    userId,
    companyId
  );

  const creditAccount = await resolveOrCreateAccount(
    mapping.credit,
    type === "expense" ? "Liability" : "Income",
    userId,
    companyId
  );

  // --- Prepare journal entries ---
  const entries = [
    {
      debitAccountId: debitAccount.id,
      creditAccountId: creditAccount.id,
      amount,
      description,
      date: new Date(),
      createdById: userId,
      companyId,
      entryType: type === "invoice" ? "invoice" : type === "payment" ? "payment" : "general",
    },
  ];

  // --- Handle GST / tax component ---
  if (taxAmount > 0 && mapping.taxCredit) {
    const taxAccount = await resolveOrCreateAccount(
      mapping.taxCredit,
      "Liability",
      userId,
      companyId
    );

    entries.push({
      debitAccountId: debitAccount.id,
      creditAccountId: taxAccount.id,
      amount: taxAmount,
      description: "GST Component",
      date: new Date(),
      createdById: userId,
      companyId,
      entryType: "general",
    });
  }

  // --- Execute all entries in a transaction ---
  await prisma.$transaction(async (tx) => {
    for (const entry of entries) {
      // Create journal entry
      await tx.journalEntry.create({ data: entry });

      // Fetch account details for balance update
      const debit = await tx.account.findUnique({ where: { id: entry.debitAccountId } });
      const credit = await tx.account.findUnique({ where: { id: entry.creditAccountId } });

      if (!debit || !credit) throw new Error("Account not found for journal entry");

      // --- Calculate balance changes ---
      let debitChange = debit.category === "Asset" || debit.category === "Expense" ? entry.amount : -entry.amount;
      let creditChange = credit.category === "Liability" || credit.category === "Income" ? entry.amount : -entry.amount;

      // Update account balances
      await tx.account.update({
        where: { id: entry.debitAccountId },
        data: { balance: { increment: debitChange } },
      });

      await tx.account.update({
        where: { id: entry.creditAccountId },
        data: { balance: { increment: creditChange } },
      });
    }
  });

  return entries.length;
};
