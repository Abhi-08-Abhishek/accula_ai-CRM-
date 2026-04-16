import prisma from "../../utils/prisma.js";





/**
 * Resolve an existing account by name and companyId, or create it if it doesn't exist.
 * Ensures multi-tenant support (company-specific accounts).
 *
 * @param {string} name - Account name
 * @param {string} category - Account category (Asset, Liability, Income, Expense, Receivable, Payable)
 * @param {string} userId - User performing the action
 * @param {string} companyId - Company to which the account belongs
 * @returns {Promise<Object>} - The account record
 */
export const resolveOrCreateAccount = async (name, category, userId, companyId) => {
  if (!companyId) throw new Error("CompanyId is required for account creation");

  // Use transaction to prevent race conditions
  return await prisma.$transaction(async (tx) => {
    // Try to find existing account
    let account = await tx.account.findFirst({
      where: { name, companyId },
    });

    // If not found, create it
    if (!account) {
      account = await tx.account.create({
        data: {
          name,
          category,
          balance: 0,
          createdById: userId,
          companyId,
        },
      });
    }

    return account;
  });
};
