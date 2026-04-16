// controllers/tax/tdsController.js
import prisma from "../../utils/prisma.js";
import tdsService from "../../services/tax/tdsService.js";
import generateForm26Q from "../../services/tax/form26QGenerator.js";
import generateForm26QExcel from "../../services/tax/form26QExcelGenerator.js";

/**
 * GET /tds/sections — Return all TDS section types for dropdowns
 */
export const getTDSSections = async (req, res) => {
    try {
        const sections = tdsService.getSections();
        res.json({ success: true, sections });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Internal helper to fetch and aggregate TDS data
 */
const fetchTDSReportDataInternal = async (companyId, query) => {
    const { startDate, endDate, vendorId, section } = query;

    // Build query filters
    const where = {
        companyId,
        transactionType: "Purchase",
        tdsAmount: { gt: 0 },
    };

    if (startDate || endDate) {
        where.date = {};
        if (startDate) where.date.gte = new Date(startDate);
        if (endDate) where.date.lte = new Date(endDate);
    }
    if (vendorId) where.vendorId = vendorId;
    if (section) where.tdsSection = section;

    const bills = await prisma.vendorTransaction.findMany({
        where,
        orderBy: { date: "desc" },
        include: {
            vendor: {
                select: { id: true, name: true, pan: true, vendorCode: true }
            },
            tdsChallan: true
        }
    });

    // Aggregate by section
    const bySectionMap = {};
    let totalTds = 0;
    let totalBase = 0;

    for (const bill of bills) {
        const sec = bill.tdsSection || 'Unknown';
        if (!bySectionMap[sec]) {
            bySectionMap[sec] = { section: sec, totalTds: 0, totalBase: 0, count: 0 };
        }
        bySectionMap[sec].totalTds += bill.tdsAmount;
        bySectionMap[sec].totalBase += bill.amount;
        bySectionMap[sec].count += 1;
        totalTds += bill.tdsAmount;
        totalBase += bill.amount;
    }

    const bySection = Object.values(bySectionMap);

    // Aggregate by vendor
    const byVendorMap = {};
    for (const bill of bills) {
        const vid = bill.vendorId;
        if (!byVendorMap[vid]) {
            byVendorMap[vid] = {
                vendorId: vid,
                vendorName: bill.vendor?.name || 'Unknown',
                pan: bill.vendor?.pan || 'N/A',
                totalTds: 0,
                totalBase: 0,
                count: 0
            };
        }
        byVendorMap[vid].totalTds += bill.tdsAmount;
        byVendorMap[vid].totalBase += bill.amount;
        byVendorMap[vid].count += 1;
    }

    const byVendor = Object.values(byVendorMap);

    // Quarterly breakdown
    const byQuarterMap = {};
    for (const bill of bills) {
        const d = new Date(bill.date);
        const month = d.getMonth();
        let quarter, fy;
        if (month >= 3) {
            quarter = month < 6 ? 'Q1' : month < 9 ? 'Q2' : 'Q3';
            fy = `${d.getFullYear()}-${d.getFullYear() + 1}`;
        } else {
            quarter = 'Q4';
            fy = `${d.getFullYear() - 1}-${d.getFullYear()}`;
        }
        const key = `${fy}-${quarter}`;
        if (!byQuarterMap[key]) {
            byQuarterMap[key] = { quarter, financialYear: fy, totalTds: 0, totalBase: 0, count: 0 };
        }
        byQuarterMap[key].totalTds += bill.tdsAmount;
        byQuarterMap[key].totalBase += bill.amount;
        byQuarterMap[key].count += 1;
    }

    const byQuarter = Object.values(byQuarterMap).sort((a, b) =>
        `${a.financialYear}-${a.quarter}`.localeCompare(`${b.financialYear}-${b.quarter}`)
    );

    return {
        totalTds: Math.round(totalTds * 100) / 100,
        totalBase: Math.round(totalBase * 100) / 100,
        billCount: bills.length,
        bySection,
        byVendor,
        byQuarter,
        bills: bills.map(b => {
            const sectionData = tdsService.getSection(b.tdsSection) || {};
            return {
                id: b.id,
                referenceNumber: b.referenceNumber,
                date: b.date,
                vendorName: b.vendor?.name,
                pan: b.vendor?.pan,
                amount: b.amount,
                tdsSection: b.tdsSection,
                natureOfPayment: b.natureOfPayment || sectionData.natureOfPayment || 'N/A',
                tdsRate: b.tdsRate,
                tdsAmount: b.tdsAmount,
                totalAmount: b.totalAmount,
                tdsChallanId: b.tdsChallanId,
                tdsChallan: b.tdsChallan ? {
                    bsrCode: b.tdsChallan.bsrCode,
                    challanNumber: b.tdsChallan.challanNumber,
                    challanDate: b.tdsChallan.challanDate,
                    bankName: b.tdsChallan.bankName
                } : null
            };
        })
    };
};

/**
 * GET /tds/report — TDS summary report
 */
export const getTDSReport = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        const report = await fetchTDSReportDataInternal(companyId, req.query);
        res.json({ success: true, report });
    } catch (err) {
        console.error("❌ getTDSReport error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * GET /tds/export-report-excel — Export the full TDS report to Excel
 */
export const exportTDSReportExcel = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        const company = await prisma.company.findUnique({ where: { id: companyId } });
        const report = await fetchTDSReportDataInternal(companyId, req.query);

        const { default: generateTDSReportExcel } = await import("../../services/tax/tdsReportExcelGenerator.js");
        const excelBuffer = await generateTDSReportExcel({
            company,
            report,
            filters: req.query
        });

        const filename = `TDS_Report_${company.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(excelBuffer);
    } catch (err) {
        console.error("❌ exportTDSReportExcel error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * GET /tds/export-26q — Download Form 26Q text file
 * Query params: quarter (Q1-Q4), financialYear (e.g. 2025-2026)
 */
export const export26Q = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { quarter, financialYear } = req.query;

        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });
        if (!quarter || !financialYear)
            return res.status(400).json({ success: false, message: "Quarter and financial year are required" });

        // Fetch company details
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: {
                name: true, legalName: true, tan: true, pan: true,
                gstin: true, addressLine1: true, addressLine2: true,
                city: true, state: true, zipcode: true, phone: true, email: true
            }
        });
        if (!company)
            return res.status(404).json({ success: false, message: "Company not found" });

        // Determine date range for the quarter
        const fyStart = parseInt(financialYear.split('-')[0]);
        let startDate, endDate;
        switch (quarter) {
            case 'Q1': startDate = new Date(fyStart, 3, 1); endDate = new Date(fyStart, 5, 30); break;
            case 'Q2': startDate = new Date(fyStart, 6, 1); endDate = new Date(fyStart, 8, 30); break;
            case 'Q3': startDate = new Date(fyStart, 9, 1); endDate = new Date(fyStart, 11, 31); break;
            case 'Q4': startDate = new Date(fyStart + 1, 0, 1); endDate = new Date(fyStart + 1, 2, 31); break;
            default: return res.status(400).json({ success: false, message: "Invalid quarter" });
        }

        const bills = await prisma.vendorTransaction.findMany({
            where: {
                companyId,
                transactionType: "Purchase",
                tdsAmount: { gt: 0 },
                date: { gte: startDate, lte: endDate }
            },
            orderBy: { date: "asc" },
            include: {
                vendor: { select: { id: true, name: true, pan: true } }
            }
        });

        const textContent = generateForm26Q({
            company,
            quarter,
            financialYear,
            bills
        });

        const filename = `26Q_${company.tan || 'TAN'}_${quarter}_${financialYear}.txt`;
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(textContent);
    } catch (err) {
        console.error("❌ export26Q error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * GET /tds/export-excel — Download Form 26Q Audit Excel
 */
export const export26QExcel = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { quarter, financialYear } = req.query;

        if (!companyId || !quarter || !financialYear)
            return res.status(400).json({ success: false, message: "Missing required parameters" });

        const company = await prisma.company.findUnique({
            where: { id: companyId }
        });

        // Date range logic (reused from text export)
        const fyStart = parseInt(financialYear.split('-')[0]);
        let startDate, endDate;
        switch (quarter) {
            case 'Q1': startDate = new Date(fyStart, 3, 1); endDate = new Date(fyStart, 5, 30); break;
            case 'Q2': startDate = new Date(fyStart, 6, 1); endDate = new Date(fyStart, 8, 30); break;
            case 'Q3': startDate = new Date(fyStart, 9, 1); endDate = new Date(fyStart, 11, 31); break;
            case 'Q4': startDate = new Date(fyStart + 1, 0, 1); endDate = new Date(fyStart + 1, 2, 31); break;
            default: return res.status(400).json({ success: false, message: "Invalid quarter" });
        }

        const bills = await prisma.vendorTransaction.findMany({
            where: {
                companyId,
                transactionType: "Purchase",
                tdsAmount: { gt: 0 },
                date: { gte: startDate, lte: endDate }
            },
            include: { vendor: true },
            orderBy: { date: "asc" }
        });

        const excelBuffer = await generateForm26QExcel({
            company,
            quarter,
            financialYear,
            bills
        });

        const filename = `TDS_Audit_${company.tan || 'TAN'}_${quarter}_${financialYear}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(excelBuffer);
    } catch (err) {
        console.error("❌ export26QExcel error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};
