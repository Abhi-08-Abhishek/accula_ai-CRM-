import ExcelJS from 'exceljs';

/**
 * Generate a formatted Excel buffer from tabular data
 * @param {Object} options 
 * @param {string} options.title - Report title
 * @param {Array} options.columns - [{header: 'Name', key: 'name', width: 20}, ...]
 * @param {Array} options.data - Array of objects matching columns
 * @param {Object} options.company - Company details
 * @param {string} options.period - Period label
 * @returns {Promise<Buffer>}
 */
export const generateTabularExcel = async ({ title, columns, data, company, period }) => {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Financial System';
    workbook.lastModifiedBy = 'Financial System';
    workbook.created = new Date();
    workbook.modified = new Date();

    const sheet = workbook.addWorksheet(title.substring(0, 31));

    // 1. Add Header Info
    sheet.addRow([company?.name || '']).font = { bold: true, size: 14 };
    sheet.addRow([title]).font = { bold: true, size: 12 };
    if (period) sheet.addRow([`Period: ${period}`]);
    sheet.addRow([]); // Spacer

    // 2. Define Columns
    sheet.columns = columns.map(col => ({
        header: col.header,
        key: col.key,
        width: col.width || 15
    }));

    // Style Header Row
    const headerRow = sheet.getRow(sheet.lastRow.number);
    headerRow.eachCell(cell => {
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF444444' }
        };
        cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // 3. Add Data
    data.forEach(item => {
        const row = sheet.addRow(item);
        // Basic formatting for numbers
        columns.forEach((col, idx) => {
            const cell = row.getCell(idx + 1);
            if (typeof item[col.key] === 'number') {
                cell.numFmt = '#,##0.00';
            }
        });
    });

    // 4. Add Footer with Generation Date
    sheet.addRow([]);
    sheet.addRow([`Generated on: ${new Date().toLocaleString()}`]).font = { italic: true, size: 10 };

    return await workbook.xlsx.writeBuffer();
};
