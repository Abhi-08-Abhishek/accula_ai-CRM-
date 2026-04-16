import ExcelJS from 'exceljs';

/**
 * Generate a comprehensive TDS Summary Export
 * 
 * @param {Object} params
 * @param {Object} params.company - Company details
 * @param {Object} params.report - The result from tdsController.getTDSReport
 * @param {Object} params.filters - The filters applied (startDate, endDate, etc.)
 * @returns {Promise<Buffer>} - Excel file buffer
 */
export async function generateTDSReportExcel({ company, report, filters }) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Accula ERP';
    workbook.lastModifiedBy = 'Accula ERP';
    workbook.created = new Date();

    // ═══════════════════════════════════════════
    // SHEET 1: OVERVIEW
    // ═══════════════════════════════════════════
    const overviewSheet = workbook.addWorksheet('Overview');
    overviewSheet.columns = [
        { header: 'Particulars', key: 'label', width: 30 },
        { header: 'Details', key: 'value', width: 40 }
    ];

    overviewSheet.addRows([
        { label: 'Company Name', value: company.legalName || company.name },
        { label: 'TAN', value: company.tan || 'N/A' },
        { label: 'PAN', value: company.pan || 'N/A' },
        { label: 'Report Period', value: `${filters.startDate || 'Start'} to ${filters.endDate || 'Today'}` },
        {},
        { label: 'Total TDS Amount', value: report.totalTds },
        { label: 'Total Base Value', value: report.totalBase },
        { label: 'Total Transaction Count', value: report.billCount },
    ]);

    overviewSheet.getRow(1).font = { bold: true };
    overviewSheet.getCell('A6').font = { bold: true };
    overviewSheet.getCell('B6').font = { bold: true, color: { argb: 'FF059669' } };

    // ═══════════════════════════════════════════
    // SHEET 2: BY SECTION
    // ═══════════════════════════════════════════
    const sectionSheet = workbook.addWorksheet('By Section');
    sectionSheet.columns = [
        { header: 'TDS Section', key: 'section', width: 25 },
        { header: 'Transactions', key: 'count', width: 15 },
        { header: 'Base Amount', key: 'totalBase', width: 20 },
        { header: 'TDS Amount', key: 'totalTds', width: 20 }
    ];

    report.bySection.forEach(item => {
        sectionSheet.addRow(item);
    });
    sectionSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sectionSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };

    // ═══════════════════════════════════════════
    // SHEET 3: BY VENDOR
    // ═══════════════════════════════════════════
    const vendorSheet = workbook.addWorksheet('By Vendor');
    vendorSheet.columns = [
        { header: 'Vendor Name', key: 'vendorName', width: 35 },
        { header: 'PAN', key: 'pan', width: 20 },
        { header: 'BillsCount', key: 'count', width: 15 },
        { header: 'Total Base Amount', key: 'totalBase', width: 20 },
        { header: 'Total TDS Deducted', key: 'totalTds', width: 20 }
    ];

    report.byVendor.forEach(item => {
        vendorSheet.addRow(item);
    });
    vendorSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    vendorSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };

    // ═══════════════════════════════════════════
    // SHEET 4: BY QUARTER
    // ═══════════════════════════════════════════
    const quarterSheet = workbook.addWorksheet('By Quarter');
    quarterSheet.columns = [
        { header: 'Financial Year', key: 'financialYear', width: 20 },
        { header: 'Quarter', key: 'quarter', width: 15 },
        { header: 'Base Amount', key: 'totalBase', width: 20 },
        { header: 'TDS Amount', key: 'totalTds', width: 20 }
    ];

    report.byQuarter.forEach(item => {
        quarterSheet.addRow(item);
    });
    quarterSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    quarterSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };

    // ═══════════════════════════════════════════
    // SHEET 5: ALL TRANSACTIONS
    // ═══════════════════════════════════════════
    const transSheet = workbook.addWorksheet('TDS Transactions');
    transSheet.columns = [
        { header: 'Date', key: 'date', width: 15 },
        { header: 'Ref #', key: 'referenceNumber', width: 20 },
        { header: 'Vendor', key: 'vendorName', width: 35 },
        { header: 'PAN', key: 'pan', width: 15 },
        { header: 'Nature of Payment', key: 'natureOfPayment', width: 25 },
        { header: 'Section', key: 'tdsSection', width: 12 },
        { header: 'Rate (%)', key: 'tdsRate', width: 10 },
        { header: 'Base Amt', key: 'amount', width: 15 },
        { header: 'TDS Amt', key: 'tdsAmount', width: 15 },
        { header: 'Total Bill', key: 'totalAmount', width: 15 }
    ];

    report.bills.forEach(bill => {
        transSheet.addRow({
            ...bill,
            date: new Date(bill.date).toLocaleDateString('en-IN'),
            tdsRate: (bill.tdsRate || 0) + '%'
        });
    });
    transSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    transSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };

    const buffer = await workbook.xlsx.writeBuffer();
    return buffer;
}

export default generateTDSReportExcel;
