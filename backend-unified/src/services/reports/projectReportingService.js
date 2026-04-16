
import prisma from "../../utils/prisma.js";

class ProjectReportingService {
    /**
     * Get profitability report for a specific project
     */
    async getProjectProfitability(companyId, projectId) {
        // 1. Get Project Details
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: { customer: { select: { name: true } } }
        });

        if (!project || project.companyId !== companyId) {
            throw new Error("Project not found");
        }

        // 2. Aggregate Income from Journal Entries
        // Assuming income accounts are tagged with projectId
        const incomeLogs = await prisma.journalEntry.findMany({
            where: {
                companyId,
                projectId,
                creditAccount: { type: 'Income' }
            },
            include: { creditAccount: true }
        });

        const totalIncome = incomeLogs.reduce((sum, entry) => sum + entry.amount, 0);

        // 3. Aggregate Expenses from Journal Entries
        const expenseLogs = await prisma.journalEntry.findMany({
            where: {
                companyId,
                projectId,
                debitAccount: { type: 'Expense' }
            },
            include: { debitAccount: true }
        });

        const totalExpense = expenseLogs.reduce((sum, entry) => sum + entry.amount, 0);

        // 4. Calculate Net Margin
        const margin = totalIncome - totalExpense;
        const marginPercentage = totalIncome > 0 ? (margin / totalIncome) * 100 : 0;

        return {
            projectId: project.id,
            projectName: project.name,
            customer: project.customer?.name,
            totalIncome,
            totalExpense,
            margin,
            marginPercentage: marginPercentage.toFixed(2),
            budget: project.totalBudget,
            status: project.status,
            breakdown: {
                income: incomeLogs.map(l => ({ date: l.date, amount: l.amount, description: l.description, account: l.creditAccount?.name })),
                expenses: expenseLogs.map(l => ({ date: l.date, amount: l.amount, description: l.description, account: l.debitAccount?.name }))
            }
        };
    }

    /**
     * Get summary of all projects for dashboard
     */
    async getAllProjectsSummary(companyId) {
        const projects = await prisma.project.findMany({
            where: { companyId },
            include: { customer: { select: { name: true } } }
        });

        const summary = [];

        for (const p of projects) {
            // Quick aggregation for summary
            const income = await prisma.journalEntry.aggregate({
                where: { companyId, projectId: p.id, creditAccount: { type: 'Income' } },
                _sum: { amount: true }
            });

            const expense = await prisma.journalEntry.aggregate({
                where: { companyId, projectId: p.id, debitAccount: { type: 'Expense' } },
                _sum: { amount: true }
            });

            const incomeAmount = income._sum.amount || 0;
            const expenseAmount = expense._sum.amount || 0;

            summary.push({
                id: p.id,
                name: p.name,
                customer: p.customer?.name,
                income: incomeAmount,
                expense: expenseAmount,
                profit: incomeAmount - expenseAmount,
                budget: p.totalBudget
            });
        }

        return summary;
    }
}

export const projectReportingService = new ProjectReportingService();
export default projectReportingService;
