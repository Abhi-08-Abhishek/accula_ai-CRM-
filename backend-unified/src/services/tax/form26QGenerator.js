/**
 * Form 26Q Text File Generator
 * 
 * Generates e-TDS return text file in the NSDL-prescribed
 * caret (^) delimited format for Form 26Q (non-salary TDS).
 * 
 * Structure:
 *   1. File Header Record (FH)
 *   2. Batch Header Record (BH)
 *   3. Challan Detail Records (CD) — one per quarter
 *   4. Deductee Detail Records (DD) — one per deduction
 */

const pad = (val, len) => String(val || '').padEnd(len).substring(0, len);
const fmtDate = (d) => {
    const dt = new Date(d);
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return `${dd}${mm}${yyyy}`;
};
const fmtAmt = (n) => (n || 0).toFixed(2);
const fmtRate = (n) => (n || 0).toFixed(4);

/**
 * Map quarter string (Q1/Q2/Q3/Q4) to Form 26Q filing period
 */
const quarterToFilingPeriod = (quarter) => {
    switch (quarter) {
        case 'Q1': return 'Q1'; // Apr-Jun
        case 'Q2': return 'Q2'; // Jul-Sep
        case 'Q3': return 'Q3'; // Oct-Dec
        case 'Q4': return 'Q4'; // Jan-Mar
        default: return 'Q1';
    }
};

/**
 * Generate Form 26Q text content
 * 
 * @param {Object} params
 * @param {Object} params.company - Company details (name, tan, pan, address, etc.)
 * @param {string} params.quarter - Q1/Q2/Q3/Q4
 * @param {string} params.financialYear - e.g. "2025-2026"
 * @param {Array} params.bills - Array of TDS bills with vendor info
 * @returns {string} - The complete 26Q text file content
 */
export function generateForm26Q({ company, quarter, financialYear, bills }) {
    const lines = [];
    const now = new Date();
    const fyStart = parseInt(financialYear.split('-')[0]);
    const fyEnd = parseInt(financialYear.split('-')[1] || fyStart + 1);
    const fileSequence = 1;

    // ═══════════════════════════════════════════
    // 1. FILE HEADER (FH)
    // ═══════════════════════════════════════════
    const fileHeader = [
        'FH',                                           // Record Type
        '1',                                            // Upload Type (1=Regular)
        fileSequence,                                   // File Sequence Number
        '',                                             // TAN of Deductor (version < 4.0)
        '1',                                            // Number of Batches
        '',                                             // Return Preparation Utility
        `ACCULA`,                                        // Utility Name
        '',                                             // Utility Version
        '',                                             // NSDL File Hash (computed by FVU)
        '',                                             // File creation date (populated by FVU)
    ].join('^');
    lines.push(fileHeader);

    // ═══════════════════════════════════════════
    // 2. BATCH HEADER (BH)
    // ═══════════════════════════════════════════
    const deductorCategory = 'K';  // K = Company (A=Govt, K=Company, etc.)
    const totalTds = bills.reduce((s, b) => s + (b.tdsAmount || 0), 0);
    const totalTaxDeposited = totalTds; // Assuming all deposited (simplified)

    const batchHeader = [
        'BH',                                           // Record Type  
        bills.length,                                   // Number of deductee records
        '0',                                            // Number of nil challans  
        '1',                                            // Number of challans
        '26Q',                                          // Form Number
        '',                                             // Previous RRN (for correction)
        '',                                             // RRN
        '',                                             // Previous RRN date
        (company.tan || '').toUpperCase(),               // TAN of Deductor
        (company.pan || '').toUpperCase(),               // PAN of Deductor
        fyStart,                                        // Assessment Year Start
        '',                                             // Previous Assessment Year
        quarterToFilingPeriod(quarter),                  // Filing Period (Q1-Q4)
        (company.legalName || company.name || '').toUpperCase(), // Name of Deductor
        '',                                             // Branch/Division
        (company.addressLine1 || '').substring(0, 25),  // Flat/Door No
        '',                                             // Name of premises
        '',                                             // Road/Street
        '',                                             // Area/Locality
        (company.city || '').substring(0, 25),          // Town/City
        (company.state || '').substring(0, 25),         // State
        (company.zipcode || '').substring(0, 6),        // Pin Code
        (company.phone || '').substring(0, 13),         // Phone Number STD
        '',                                             // Phone Number
        '',                                             // Change in Address (Y/N)
        deductorCategory,                               // Deductor Category
        '',                                             // State Code
        '',                                             // PAO Code
        '',                                             // DDO Code
        '',                                             // Ministry Name
        (company.email || ''),                          // Email
        '',                                             // STD Code
        (company.phone || ''),                          // Mobile Number
        '',                                             // Person Responsible Name
        '',                                             // Designation
        fmtAmt(totalTds),                               // Total Amount of TDS
        fmtAmt(totalTaxDeposited),                      // Total Tax Deposited
        fmtAmt(0),                                      // Surcharge
        fmtAmt(0),                                      // Education Cess
        fmtAmt(totalTds),                               // Total Tax + Surcharge + Cess
    ].join('^');
    lines.push(batchHeader);

    // ═══════════════════════════════════════════
    // 3. CHALLAN DETAIL (CD) — Single consolidated challan
    // ═══════════════════════════════════════════
    // Simplified: One challan per quarter for all deductions
    const lastBillDate = bills.length > 0
        ? new Date(Math.max(...bills.map(b => new Date(b.date).getTime())))
        : now;

    const challanDetail = [
        'CD',                                           // Record Type
        bills.length,                                   // Number of deductee records in this challan
        '',                                             // Nil challan indicator
        fmtDate(lastBillDate),                          // Date of payment/credit to govt
        '',                                             // BSR Code (7-digit, for bank payment)
        '',                                             // Challan Serial Number
        fmtDate(lastBillDate),                          // Date of Deposit
        fmtAmt(totalTds),                               // Total TDS deposited
        fmtAmt(0),                                      // Surcharge deposited
        fmtAmt(0),                                      // Education Cess
        fmtAmt(0),                                      // Interest
        fmtAmt(0),                                      // Others
        fmtAmt(totalTds),                               // Total deposit amount
        '200',                                          // Section Code (200 = TDS)
        '',                                             // Cheque/DD Number
        '0',                                            // Minor head code
        '',                                             // Book entry flag
        '',                                             // Remarks
    ].join('^');
    lines.push(challanDetail);

    // ═══════════════════════════════════════════
    // 4. DEDUCTEE DETAILS (DD) — One per TDS deduction
    // ═══════════════════════════════════════════
    let serialNo = 1;
    for (const bill of bills) {
        const deducteeDetail = [
            'DD',                                       // Record Type
            serialNo++,                                 // Serial Number
            deductorCategory,                           // Deductor Category
            (bill.vendor?.pan || bill.pan || 'PANNOTAVBL').toUpperCase(), // PAN of Deductee
            (bill.vendor?.name || bill.vendorName || '').toUpperCase().substring(0, 75), // Name
            (bill.tdsSection || '194C').replace('194', ''),  // Section Code (just the letter/number)
            fmtDate(bill.date),                         // Date of Payment
            fmtAmt(bill.amount || 0),                   // Amount Paid/Credited
            fmtAmt(bill.tdsAmount || 0),                // TDS amount
            fmtAmt(0),                                  // Surcharge
            fmtAmt(0),                                  // Education Cess
            fmtAmt(bill.tdsAmount || 0),                // Total TDS deposited
            fmtRate(bill.tdsRate || 0),                 // Rate at which tax deducted
            '',                                         // Reason for non-deduction
            '',                                         // Certificate Number (lower deduction)
            '',                                         // Gross amount of payment
        ].join('^');
        lines.push(deducteeDetail);
    }

    return lines.join('\r\n') + '\r\n';
}

export default generateForm26Q;
