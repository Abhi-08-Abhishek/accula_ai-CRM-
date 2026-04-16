import ExcelJS from 'exceljs';

export const generateFullReportExcel = async (company, reportData, periodLabel) => {
    const { trialBalance, profitLoss, balanceSheet } = reportData;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Accula AI';
    workbook.created = new Date();

    const formatCurrency = (num) => (num || 0);

    // --- Profit & Loss Sheet ---
    const plSheet = workbook.addWorksheet('Profit & Loss');
    plSheet.columns = [{ header: 'Item', key: 'item', width: 40 }, { header: 'Amount', key: 'amount', width: 20 }];
    plSheet.addRow({ item: 'Total Revenue', amount: formatCurrency(profitLoss.revenue) });
    plSheet.addRow({ item: 'Total Expenses', amount: formatCurrency(profitLoss.expenses) });
    plSheet.addRow({ item: 'Net Profit', amount: formatCurrency(profitLoss.netProfit) });
    plSheet.getRow(1).font = { bold: true };

    // --- Balance Sheet Sheet ---
    const bsSheet = workbook.addWorksheet('Balance Sheet');
    bsSheet.columns = [{ header: 'Category', key: 'category', width: 40 }, { header: 'Amount', key: 'amount', width: 20 }];
    bsSheet.addRow({ category: 'Total Assets', amount: formatCurrency(balanceSheet.assets) });
    bsSheet.addRow({ category: 'Total Liabilities', amount: formatCurrency(balanceSheet.liabilities) });
    bsSheet.addRow({ category: 'Total Equity', amount: formatCurrency(balanceSheet.equity) });
    bsSheet.getRow(1).font = { bold: true };

    // --- Trial Balance Sheet ---
    const tbSheet = workbook.addWorksheet('Trial Balance');
    tbSheet.columns = [
        { header: 'Account', key: 'name', width: 30 },
        { header: 'Category', key: 'category', width: 20 },
        { header: 'Debit', key: 'debit', width: 15 },
        { header: 'Credit', key: 'credit', width: 15 }
    ];
    (trialBalance.trialData || []).forEach(row => {
        tbSheet.addRow({
            name: row.name,
            category: row.category,
            debit: row.side === 'Debit' ? Math.abs(row.balance) : 0,
            credit: row.side === 'Credit' ? Math.abs(row.balance) : 0
        });
    });
    tbSheet.addRow({
        name: 'Total',
        category: '',
        debit: trialBalance.totals?.totalDebit || 0,
        credit: trialBalance.totals?.totalCredit || 0
    });
    tbSheet.getRow(1).font = { bold: true };
    tbSheet.lastRow.font = { bold: true };

    return await workbook.xlsx.writeBuffer();
};
