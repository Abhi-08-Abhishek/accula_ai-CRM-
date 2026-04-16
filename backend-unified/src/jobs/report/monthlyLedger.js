


// src/jobs/monthlyLedger.js
import cron from "node-cron";
import prisma from "../../utils/prisma.js";
import { generateLedgerPDF } from "../../utils/report/ledgerPdf.js";
import { sendEmailWithAttachment } from "../../utils/report/sendEmail.js";
import { uploadPDFToS3 } from "../../utils/report/uploadToS3.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("monthly-ledger-job");

export const startMonthlyLedgerJob = () => {
    // 09:00 server time, on 1st of each month
    cron.schedule("0 9 1 * *", async () => {
        logger.info("Running monthly ledger report job...");

        try {
            const companies = await prisma.company.findMany();

            const now = new Date();
            const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

            for (const company of companies) {
                if (!company.email) {
                    console.warn(`Skipping company ${company.id} - no email configured.`);
                    continue;
                }

                const accounts = await prisma.account.findMany({ where: { companyId: company.id } });

                for (const account of accounts) {
                    // fetch entries for previous month
                    const entries = await prisma.journalEntry.findMany({
                        where: {
                            companyId: company.id,
                            date: { gte: prevMonthStart, lte: prevMonthEnd },
                            OR: [{ debitAccountId: account.id }, { creditAccountId: account.id }]
                        },
                        orderBy: { date: "asc" }
                    });

                    let balance = 0;
                    const ledgerData = entries.map((entry) => {
                        const isDebit = entry.debitAccountId === account.id;
                        const debit = isDebit ? entry.amount : 0;
                        const credit = !isDebit ? entry.amount : 0;
                        balance += account.category === "Asset" || account.category === "Expense" ? debit - credit : credit - debit;
                        return { date: entry.date, description: entry.description, debit, credit, balance };
                    });

                    const pdfBuffer = await generateLedgerPDF(account, ledgerData, balance, {
                        companyName: company.name,
                        periodLabel: `${prevMonthStart.toLocaleString('default', { month: 'long', year: 'numeric' })}`
                    });

                    // Upload to S3 for permanent storage
                    let fileUrl = null;
                    try {
                        const safeCompany = (company.name || 'company').replace(/[^\w\-_.]+/g, '');
                        const safeAccount = (account.name || 'account').replace(/[^\w\-_.]+/g, '');
                        fileUrl = await uploadPDFToS3(pdfBuffer, `${safeCompany}-${safeAccount}-monthly-${Date.now()}.pdf`, 'reports/monthly');
                        logger.info(`Monthly ledger uploaded to S3: ${fileUrl}`);
                    } catch (s3Err) {
                        console.warn('⚠️ S3 upload failed, continuing with email:', s3Err.message);
                    }

                    await sendEmailWithAttachment(
                        company.email,
                        `Monthly Ledger Report (${prevMonthStart.toLocaleString('default', { month: 'long', year: 'numeric' })}) - ${account.name}`,
                        pdfBuffer,
                        `${account.name}-ledger-monthly.pdf`
                    );

                    // Save history with S3 URL
                    try {
                        if (prisma.reportHistory) {
                            await prisma.reportHistory.create({
                                data: {
                                    companyId: company.id,
                                    reportType: "monthly-ledger",
                                    sentTo: company.email,
                                    fileUrl: fileUrl,
                                    metadata: { accountId: account.id, accountName: account.name }
                                }
                            });
                        }
                    } catch (err) {
                        console.warn("reportHistory insert failed", err.message);
                    }

                    logger.info(`Monthly ledger emailed for ${company.name} / ${account.name}`);
                }
            }
            logger.info("Monthly ledger job completed");
        } catch (err) {
            logger.error(`Monthly Ledger Job Error: ${err.message}`);
        }
    });
};

export const startWeeklyLedgerJob = () => {
    // Every Monday at 09:00
    cron.schedule("0 9 * * MON", async () => {
        logger.info("Running weekly ledger report job...");

        try {
            const companies = await prisma.company.findMany();

            for (const company of companies) {
                if (!company.email) {
                    console.warn(`Skipping company ${company.id} - no email configured.`);
                    continue;
                }

                const accounts = await prisma.account.findMany({ where: { companyId: company.id } });

                for (const account of accounts) {
                    const entries = await prisma.journalEntry.findMany({
                        where: {
                            companyId: company.id,
                            OR: [{ debitAccountId: account.id }, { creditAccountId: account.id }],
                        },
                        orderBy: { date: "asc" }
                    });

                    let balance = 0;
                    const ledgerData = entries.map((entry) => {
                        const isDebit = entry.debitAccountId === account.id;
                        const debit = isDebit ? entry.amount : 0;
                        const credit = !isDebit ? entry.amount : 0;
                        balance += account.category === "Asset" || account.category === "Expense" ? debit - credit : credit - debit;
                        return { date: entry.date, description: entry.description, debit, credit, balance };
                    });

                    const pdfBuffer = await generateLedgerPDF(account, ledgerData, balance, {
                        companyName: company.name,
                        periodLabel: "Weekly Ledger"
                    });

                    // Upload to S3 for permanent storage
                    let fileUrl = null;
                    try {
                        const safeCompany = (company.name || 'company').replace(/[^\w\-_.]+/g, '');
                        const safeAccount = (account.name || 'account').replace(/[^\w\-_.]+/g, '');
                        fileUrl = await uploadPDFToS3(pdfBuffer, `${safeCompany}-${safeAccount}-weekly-${Date.now()}.pdf`, 'reports/weekly');
                        logger.info(`Weekly ledger uploaded to S3: ${fileUrl}`);
                    } catch (s3Err) {
                        console.warn('⚠️ S3 upload failed, continuing with email:', s3Err.message);
                    }

                    await sendEmailWithAttachment(
                        company.email,
                        `Weekly Ledger Report - ${account.name}`,
                        pdfBuffer,
                        `${account.name}-ledger-weekly.pdf`
                    );

                    try {
                        if (prisma.reportHistory) {
                            await prisma.reportHistory.create({
                                data: {
                                    companyId: company.id,
                                    reportType: "weekly-ledger",
                                    sentTo: company.email,
                                    fileUrl: fileUrl,
                                    metadata: { accountId: account.id, accountName: account.name }
                                }
                            });
                        }
                    } catch (err) {
                        console.warn("reportHistory insert failed", err.message);
                    }

                    logger.info(`Weekly ledger emailed for ${company.name} / ${account.name}`);
                }
            }

            logger.info("Weekly ledger job completed");
        } catch (err) {
            logger.error(`Weekly Ledger Job Error: ${err.message}`);
        }
    });
};

