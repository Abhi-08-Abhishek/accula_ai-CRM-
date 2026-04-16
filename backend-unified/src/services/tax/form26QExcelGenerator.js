import ExcelJS from 'exceljs';

/**
 * Generate Form 26Q Audit Excel
 * 
 * @param {Object} params
 * @param {Object} params.company - Company details
 * @param {string} params.quarter - Q1/Q2/Q3/Q4
 * @param {string} params.financialYear - FY
 * @param {Array} params.bills - TDS Bill details
 * @returns {Promise<Buffer>} - Excel file buffer
 */
export async function generateForm26QExcel({ company, quarter, financialYear, bills }) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Accula ERP';
    workbook.lastModifiedBy = 'Accula ERP';
    workbook.created = new Date();

    // ═══════════════════════════════════════════
    // SHEET 1: SUMMARY
    // ═══════════════════════════════════════════
    const summarySheet = workbook.addWorksheet('TDS Summary');

    summarySheet.columns = [
        { header: 'Metric', key: 'metric', width: 30 },
        { header: 'Value', key: 'value', width: 40 }
    ];

    summarySheet.addRows([
        { metric: 'Company Name', value: company.legalName || company.name },
        { metric: 'TAN', value: company.tan },
        { metric: 'PAN', value: company.pan },
        { metric: 'Financial Year', value: financialYear },
        { metric: 'Quarter', value: quarter },
        {},
        { metric: 'Total Records', value: bills.length },
        { metric: 'Total Base Amount', value: bills.reduce((s, b) => s + (b.amount || 0), 0) },
        { metric: 'Total TDS Deducted', value: bills.reduce((s, b) => s + (b.tdsAmount || 0), 0) }
    ]);

    // Apply styles to header
    summarySheet.getRow(1).font = { bold: true };

    // ═══════════════════════════════════════════
    // SHEET 2: DEDUCTEE DETAILS (Audit Trail)
    // ═══════════════════════════════════════════
    const detailSheet = workbook.addWorksheet('Deductee Details');

    detailSheet.columns = [
        { header: 'Date', key: 'date', width: 15 },
        { header: 'Reference', key: 'ref', width: 20 },
        { header: 'Vendor Name', key: 'vendor', width: 35 },
        { header: 'PAN', key: 'pan', width: 15 },
        { header: 'Nature of Payment', key: 'natureOfPayment', width: 25 },
        { header: 'Section', key: 'section', width: 12 },
        { header: 'Rate (%)', key: 'rate', width: 10 },
        { header: 'Base Amount', key: 'base', width: 15 },
        { header: 'TDS Amount', key: 'tds', width: 15 },
        { header: 'Total Bill', key: 'total', width: 15 }
    ];

    bills.forEach(bill => {
        detailSheet.addRow({
            date: new Date(bill.date).toLocaleDateString('en-IN'),
            ref: bill.referenceNumber,
            vendor: bill.vendor?.name || 'Unknown',
            pan: bill.vendor?.pan || 'MISSING',
            natureOfPayment: bill.natureOfPayment || 'N/A',
            section: bill.tdsSection || 'N/A',
            rate: (bill.tdsRate || 0) + '%',
            base: bill.amount,
            tds: bill.tdsAmount,
            total: bill.totalAmount
        });
    });

    detailSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    detailSheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF4F46E5' } // Indigo-600
    };

    // ═══════════════════════════════════════════
    // SHEET 3: VALIDATION LOG
    // ═══════════════════════════════════════════
    const validationSheet = workbook.addWorksheet('Validation Log');
    validationSheet.columns = [
        { header: 'Severity', key: 'severity', width: 12 },
        { header: 'Record Ref', key: 'ref', width: 20 },
        { header: 'Vendor', key: 'vendor', width: 30 },
        { header: 'Issue Description', key: 'issue', width: 60 }
    ];

    bills.forEach(bill => {
        if (!bill.vendor?.pan || bill.vendor.pan === 'PANNOTAVBL') {
            validationSheet.addRow({
                severity: 'CRITICAL',
                ref: bill.referenceNumber,
                vendor: bill.vendor?.name,
                issue: 'Missing PAN. NSDL will reject or require 20% higher deduction.'
            });
        }
        if (bill.tdsRate === 0 && bill.tdsAmount > 0) {
            validationSheet.addRow({
                severity: 'WARNING',
                ref: bill.referenceNumber,
                vendor: bill.vendor?.name,
                issue: 'TDS amount exists but rate is recorded as 0%.'
            });
        }
    });

    validationSheet.getRow(1).font = { bold: true };

    const buffer = await workbook.xlsx.writeBuffer();
    return buffer;
}

export default generateForm26QExcel;
