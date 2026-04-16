

import prisma from "../../utils/prisma.js";
import { createLogger } from '../../common/middleware/logger.js';

import PDFParser from "pdf2json";

const logger = createLogger('pdf-transaction');
import sharp from "sharp";
import Tesseract from "tesseract.js";
import fs from "fs";
import path from "path";
import os from "os";

/* -------------------------
 * Extract Text from PDF Buffer (Digital)
 * Uses parseBuffer() for memory storage
 * -------------------------- */
const extractTextFromPdf = (buffer) => {
  return new Promise((resolve, reject) => {
    const pdfParser = new PDFParser();
    pdfParser.on("pdfParser_dataError", (errData) => reject(errData.parserError));
    pdfParser.on("pdfParser_dataReady", (pdfData) => {
      const text = pdfData.Pages.map((page) =>
        page.Texts.map((t) => decodeURIComponent(t.R[0].T)).join(" ")
      ).join("\n");
      resolve(text);
    });
    // Use parseBuffer for memory-based PDFs
    pdfParser.parseBuffer(buffer);
  });
};

/* -------------------------
 * Extract Text using OCR (Scanned PDFs)
 * Uses Sharp to convert PDF buffer to image, then Tesseract
 * -------------------------- */
const extractTextUsingOCR = async (buffer) => {
  try {
    // Sharp can process buffer directly. Density 300 is standard for OCR clarity.
    // Ensure 'sharp' is installed and supports PDF (via libvips)
    const imageBuffer = await sharp(buffer, { density: 300 })
      .toFormat("png")
      .toBuffer();

    const result = await Tesseract.recognize(imageBuffer, "eng");
    return result.data.text;
  } catch (error) {
    logger.error("OCR Conversion Error:", error);
    // Return empty string to allow fallback handling or error propagation
    return "";
  }
};


/* -------------------------
 * Parse Transactions    updated one
 * -------------------------- */
const parseTransactions = (text) => {
  const transactions = [];

  // Try to find a year in the text (e.g., "2024"), default to current year if not found
  const yearMatch = text.match(/\b20\d{2}\b/);
  const year = yearMatch ? yearMatch[0] : new Date().getFullYear();

  // Updated regex to support dates without year (e.g., "01-Oct") and different dash types (en-dashes etc)
  const regex =
    /(\d{1,2}[-–][A-Za-z]{3}(?:[-–]\d{4})?)\s+(.+?)\s+([0-9,]+\.\d{2})\s+(-?[0-9,]+\.\d{2})/g;

  let match;
  while ((match = regex.exec(text)) !== null) {
    let dateStr = match[1];

    // Normalize dashes (en-dash, em-dash) to standard hyphen
    dateStr = dateStr.replace(/[–—]/g, "-");

    // If date is missing year (e.g., "01-Oct"), append the found year
    if (!dateStr.match(/\d{4}/)) {
      dateStr = `${dateStr}-${year}`;
    }

    const date = dateStr;
    const description = match[2].trim();
    const debitAmount = parseFloat(match[3].replace(/,/g, ""));
    const balance = parseFloat(match[4].replace(/,/g, ""));
    let amount = debitAmount;
    let type = "debit";

    if (/credit|refund|bonus|interest/i.test(description)) {
      type = "credit";
    } else if (/withdraw|atm|emi|payment|upi|bill/i.test(description)) {
      type = "debit";
    }

    transactions.push({ date, description, amount, type, balance });
  }

  return transactions;
};


// const parseTransactions = (text) => {
//   const transactions = [];

//   // Try to find a year in the text (e.g., "2024"), default to current year if not found
//   const yearMatch = text.match(/\b20\d{2}\b/);
//   const year = yearMatch ? yearMatch[0] : new Date().getFullYear();

//   // Updated regex to support dates without year (e.g., "01-Oct")
//   // Matches: Date (DD-Mon-YYYY or DD-Mon) | Description | Amount | Balance
//   const regex =
//     /(\d{1,2}-[A-Za-z]{3}(?:-\d{4})?)\s+(.+?)\s+([0-9,]+\.\d{2})\s+(-?[0-9,]+\.\d{2})/g;

//   let match;
//   while ((match = regex.exec(text)) !== null) {
//     let dateStr = match[1];

//     // If date is missing year (e.g., "01-Oct"), append the found year
//     if (!dateStr.match(/\d{4}/)) {
//       dateStr = `${dateStr}-${year}`;
//     }

//     const date = dateStr;
//     const description = match[2].trim();
//     const debitAmount = parseFloat(match[3].replace(/,/g, ""));
//     const balance = parseFloat(match[4].replace(/,/g, ""));
//     let amount = debitAmount;
//     let type = "debit";

//     if (/credit|refund|bonus|interest/i.test(description)) {
//       type = "credit";
//     } else if (/withdraw|atm|emi|payment|upi|bill/i.test(description)) {
//       type = "debit";
//     }

//     transactions.push({ date, description, amount, type, balance });
//   }

//   return transactions;
// };

/* -------------------------
 * Categorize Transaction
 * -------------------------- */
const categorizeTransaction = (transaction) => {
  const desc = transaction.description?.toLowerCase() || "";

  if (transaction.type === "credit") {
    if (desc.includes("salary") || desc.includes("income")) return "Income";
    if (desc.includes("refund")) return "Refund";
    if (desc.includes("interest")) return "Bank Interest";
    return "Other Income";
  }

  if (transaction.type === "debit") {
    if (desc.includes("swiggy") || desc.includes("zomato")) return "Food & Dining";
    if (desc.includes("atm") || desc.includes("withdraw")) return "Cash Withdrawal";
    if (desc.includes("amazon") || desc.includes("flipkart")) return "Shopping";
    if (desc.includes("rent") || desc.includes("maintenance")) return "Housing";
    if (desc.includes("upi") || desc.includes("payment")) return "Transfer / Payment";
    return "Other Expense";
  }

  return "Uncategorized";
};

/* -------------------------
 * Controller: Extract + Categorize + Save + Totals
 * -------------------------- */
export const extractBankStatement = async (req, res) => {
  try {
    const { userId, companyId } = req.context;
    logger.info(`Processing PDF for companyId: ${companyId}, userId: ${userId}`);
    if (!companyId) {
      return res.status(401).json({ success: false, message: "Unauthorized or no active company" });
    }

    // Use buffer from memory storage (no disk writes)
    const pdfBuffer = req.file.buffer;
    logger.info(`Processing PDF: ${req.file.originalname}, Size: ${(pdfBuffer.length / 1024).toFixed(2)} KB`);

    let text = "";

    // Step 1: Extract text (try normal first, then OCR fallback)
    try {
      text = await extractTextFromPdf(pdfBuffer);
      if (!text || text.trim().length < 30) throw new Error("Empty text");
    } catch (err) {
      logger.warn("Falling back to OCR (scanned PDF)...");
      text = await extractTextUsingOCR(pdfBuffer);
    }

    // Step 2: Parse
    const parsed = parseTransactions(text);

    // Step 3: Categorize
    const categorized = parsed.map((t) => ({
      ...t,
      category: categorizeTransaction(t),
    }));

    // Step 4: Compute totals
    const totalCredit = categorized.filter((t) => t.type === "credit").reduce((sum, t) => sum + t.amount, 0);
    const totalDebit = categorized.filter((t) => t.type === "debit").reduce((sum, t) => sum + t.amount, 0);
    const closingBalance = categorized.length > 0 ? categorized[categorized.length - 1].balance : 0;

    // Step 5: Save to DB (Smart Selection: BankAccount or Generic Transaction)
    const { bankAccountId } = req.body;
    let savedCount = 0;
    let duplicateCount = 0;

    if (categorized.length > 0) {
      if (bankAccountId) {
        // --- SAVE TO BANK TRANSACTIONS (Unified Flow) ---
        const account = await prisma.bankAccount.findFirst({
          where: { id: bankAccountId, companyId }
        });

        if (!account) {
          return res.status(404).json({ success: false, message: "Bank account not found or unauthorized" });
        }

        for (const t of categorized) {
          // Validate required fields - skip if missing critical data
          if (!t.date || !t.amount) {
            logger.warn(`Skipping transaction with missing date or amount: ${JSON.stringify(t)}`);
            continue;
          }

          const txnDate = new Date(t.date);
          if (isNaN(txnDate.getTime())) {
            logger.warn(`Skipping transaction with invalid date: ${t.date}`);
            continue;
          }

          // Smart Duplicate Detection - using exact amount and date match
          // Plus description similarity (first 50 chars for better accuracy)
          const existing = await prisma.bankTransaction.findFirst({
            where: {
              bankAccountId,
              companyId,
              date: txnDate,
              amount: Number(t.amount),
              description: t.description ? { contains: t.description.substring(0, 50), mode: 'insensitive' } : undefined
            }
          });

          if (existing) {
            duplicateCount++;
            continue;
          }

          await prisma.bankTransaction.create({
            data: {
              bankAccountId,
              companyId,
              date: txnDate,
              description: t.description || `Transaction on ${txnDate.toISOString().split('T')[0]}`,
              amount: Number(t.amount),
              type: t.type === 'credit' ? 'Deposit' : 'Withdrawal',
              importedFrom: 'pdf_upload',
              isReconciled: false
            }
          });
          savedCount++;
        }

        // Update Account Balance
        const netChange = totalCredit - totalDebit;
        await prisma.bankAccount.update({
          where: { id: bankAccountId },
          data: { currentBalance: { increment: netChange } }
        });

      } else {
        // --- SAVE TO GENERIC TRANSACTIONS (Legacy Flow) ---
        const result = await prisma.transaction.createMany({
          data: categorized.map((t) => ({
            companyId,
            userId,
            date: t.date ? new Date(t.date) : null,
            description: t.description,
            amount: Number(t.amount),
            type: t.type,
            category: t.category,
            balance: t.balance || null,
            gstApplicable: false,
            gstAmount: 0,
            tdsAmount: 0,
            source: "PDF Upload",
            raw: JSON.parse(JSON.stringify(t)),
          })),
          skipDuplicates: true
        });
        savedCount = result.count;
      }
    }

    // Step 6: Respond
    res.status(200).json({
      success: true,
      message: `${savedCount} transactions extracted & saved successfully ${duplicateCount > 0 ? `(${duplicateCount} duplicates skipped)` : ''}`,
      total: categorized.length,
      saved: savedCount,
      duplicates: duplicateCount,
      totalCredit,
      totalDebit,
      closingBalance,
      transactions: categorized,
    });
  } catch (error) {
    logger.error("Error processing bank statement:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process bank statement",
      error: error.message,
    });
  }
};

/* -------------------------
 * Controller: Dashboard Stats
 * -------------------------- */
export const getDashboardStats = async (req, res) => {
  try {
    const { userId, companyId } = req.context;
    if (!companyId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized or no active company",
      });
    }

    // 1. Get Totals using Aggregation from both models
    // 0. Identify Primary Bank Account
    // (Used only for individual account selection if needed later, but overview sums everything)
    const primaryAccount = await prisma.bankAccount.findFirst({
      where: { companyId, isPrimary: true, isActive: true }
    });

    const bankWhere = { companyId };
    // COMMENTED OUT: We want a consolidated view of ALL accounts for the company
    // if (primaryAccount) {
    //   bankWhere.bankAccountId = primaryAccount.id;
    // }

    // 1. Get Totals using Aggregation from both models
    const [txnAggregations, bankAggregations] = await Promise.all([
      prisma.transaction.aggregate({
        where: { companyId },
        _sum: { amount: true },
      }),
      prisma.bankTransaction.aggregate({
        where: bankWhere,
        _sum: { amount: true },
      })
    ]);

    const [txnCredit, txnDebit, bankCredit, bankDebit] = await Promise.all([
      prisma.transaction.aggregate({
        where: { companyId, type: "credit" },
        _sum: { amount: true }
      }),
      prisma.transaction.aggregate({
        where: { companyId, type: "debit" },
        _sum: { amount: true }
      }),
      prisma.bankTransaction.aggregate({
        // Combined for ALL company accounts
        where: { companyId, type: "Deposit" },
        _sum: { amount: true }
      }),
      prisma.bankTransaction.aggregate({
        // Combined for ALL company accounts
        where: { companyId, type: "Withdrawal" },
        _sum: { amount: true }
      })
    ]);

    const creditAmount = (txnCredit._sum.amount || 0) + (bankCredit._sum.amount || 0);
    const debitAmount = (txnDebit._sum.amount || 0) + (bankDebit._sum.amount || 0);

    // For closing balance, it's better to fetch actual bank account balances if available
    const bankAccounts = await prisma.bankAccount.findMany({
      where: { companyId, isActive: true },
      select: { currentBalance: true }
    });

    // For closing balance, sum all active bank account balances for a consolidated view
    const closingBalance = bankAccounts.reduce((sum, acc) => sum + (acc.currentBalance || 0), 0) || (creditAmount - debitAmount);

    const [txnCategoryGroups, bankTransactionsForGrouping] = await Promise.all([
      prisma.transaction.groupBy({
        by: ['category'],
        where: { companyId },
        _sum: { amount: true },
      }),
      // BankTransaction doesn't have a 'category' field, so we fetch them and group by matchedType or a default
      prisma.bankTransaction.findMany({
        where: bankWhere,
        select: { amount: true, matchedType: true, type: true }
      })
    ]);

    const categoryMap = {};

    // Process regular transactions
    txnCategoryGroups.forEach(g => {
      const cat = g.category || 'Uncategorized';
      categoryMap[cat] = (categoryMap[cat] || 0) + (g._sum.amount || 0);
    });

    // Process bank transactions with fallback categorization
    bankTransactionsForGrouping.forEach(bt => {
      // Use matchedType as a proxy for category if available, otherwise 'Uncategorized'
      // Or we can just lump all bank transactions into 'Banking' if they aren't matched
      const cat = bt.matchedType ? (bt.matchedType.charAt(0).toUpperCase() + bt.matchedType.slice(1)) : 'Uncategorized';
      categoryMap[cat] = (categoryMap[cat] || 0) + (bt.amount || 0);
    });

    const categorySummary = Object.entries(categoryMap)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    // 3. Last 6 Months Monthly Summary
    // We can't easily do complex date grouping with Prisma + SQLite/Postgres seamlessly in one query without raw SQL or post-processing.
    // However, fetching just the necessary fields for the last 6 months is much lighter than fetching EVERYTHING.
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1); // Start of that month

    const [recentTxns, recentBankTxns] = await Promise.all([
      prisma.transaction.findMany({
        where: { companyId, date: { gte: sixMonthsAgo } },
        select: { date: true, amount: true, type: true },
      }),
      prisma.bankTransaction.findMany({
        where: { ...bankWhere, date: { gte: sixMonthsAgo } },
        select: { date: true, amount: true, type: true },
      })
    ]);

    const combinedRecent = [
      ...recentTxns.map(t => ({ ...t, incomeType: t.type === 'credit' })),
      ...recentBankTxns.map(t => ({ ...t, incomeType: t.type === 'Deposit' }))
    ];

    // Process monthly data in memory (small dataset)
    const months = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('en-US', { month: 'short' });
      months[key] = { income: 0, expense: 0 };
    }

    for (const t of combinedRecent) {
      if (!t.date) continue;
      const date = new Date(t.date);
      const key = date.toLocaleString('en-US', { month: 'short' });
      if (months[key]) {
        const amt = Number(t.amount || 0);
        if (t.incomeType) months[key].income += amt;
        else months[key].expense += amt;
      }
    }

    const monthlySummary = Object.keys(months).map(m => ({
      month: m,
      income: months[m].income,
      expense: months[m].expense
    }));

    // Response - No huge transactions array!
    res.status(200).json({
      success: true,
      totalCredit: creditAmount,
      totalDebit: debitAmount,
      closingBalance,
      categorySummary,
      monthlySummary,
    });

  } catch (error) {
    logger.error("Dashboard Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load dashboard stats",
      error: error.message,
    });
  }
};

/* -------------------------
 * Controller: Get All Transactions
 * -------------------------- */
export const getAllTransactions = async (req, res) => {
  try {
    const { userId, companyId } = req.context;
    if (!companyId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized or no active company",
      });
    }

    const { page = 1, limit = 50, type, category, search, accountId } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    // 1. Identify primary account for default filtering
    const primaryAccount = await prisma.bankAccount.findFirst({
      where: { companyId, isPrimary: true, isActive: true }
    });

    const where = { companyId };

    if (type && type !== 'all') {
      where.type = type;
    }

    if (category && category !== 'all') {
      where.category = category;
    }

    if (search) {
      where.description = { contains: search, mode: 'insensitive' };
    }

    const bankWhere = { companyId };

    // Account prioritization: 
    // If accountId is provided, use it. 
    // If not provided, show consolidated transactions for the entire company
    if (accountId) {
      bankWhere.bankAccountId = accountId;
    }

    if (type && type !== 'all') {
      bankWhere.type = type === 'credit' ? 'Deposit' : 'Withdrawal';
    }
    if (search) {
      bankWhere.description = { contains: search, mode: 'insensitive' };
    }

    const [transactions, bankTransactions, txnTotal, bankTotal] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { date: "desc" },
      }),
      prisma.bankTransaction.findMany({
        where: bankWhere,
        orderBy: { date: "desc" },
      }),
      prisma.transaction.count({ where }),
      prisma.bankTransaction.count({ where: bankWhere }),
    ]);

    const total = txnTotal + bankTotal;
    const combined = [
      ...transactions.map(t => ({ ...t, sourceModel: 'Transaction' })),
      ...bankTransactions.map(t => ({
        ...t,
        type: t.type === 'Deposit' ? 'credit' : 'debit',
        sourceModel: 'BankTransaction'
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    const paginatedTransactions = combined.slice(skip, skip + Number(limit));

    res.status(200).json({
      success: true,
      transactions: paginatedTransactions.map((t) => ({
        id: t.id,
        date: t.date,
        description: t.description,
        amount: Number(t.amount),
        type: t.type,
        category: t.category || (t.matchedType ? (t.matchedType.charAt(0).toUpperCase() + t.matchedType.slice(1)) : 'Uncategorized'),
        balance: t.balance ? Number(t.balance) : null,
        source: t.source || t.importedFrom,
        sourceModel: t.sourceModel,
        createdAt: t.createdAt,
      })),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    logger.error("Get Transactions Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch transactions",
      error: error.message,
    });
  }
};

