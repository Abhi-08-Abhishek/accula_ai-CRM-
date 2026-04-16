


// src/services/GSTR1Generator.js
import prisma from "../../utils/prisma.js";

export class GSTR1Generator {
    constructor(companyId, period) {
        this.companyId = companyId;
        this.period = period; // expected "MM-YYYY"
        this.fyYear = period ? this.calculateFY(period) : null;
    }

    async generate() {
        if (!this.companyId) {
            throw new Error("companyId required for generation");
        }
        if (!this.period) {
            throw new Error("period (MM-YYYY) required for generation");
        }

        const company = await this.getCompany();
        if (!company) throw new Error("Company not found");

        const invoices = await this.getInvoices();

        // Throw error if no invoices found - don't create empty report
        if (invoices.length === 0) {
            throw new Error(`No invoices found for period ${this.period}. Please create invoices before generating GST report.`);
        }

        const b2b = this.categorizeB2B(invoices);
        const b2c = this.categorizeB2C(invoices);
        const hsnSummary = this.calculateHSNSummary(invoices);
        const totals = this.calculateTotals(invoices);

        // persist report - use relation connect syntax
        const report = await prisma.gSTReport.create({
            data: {
                company: { connect: { id: this.companyId } },
                reportType: "GSTR1",
                period: this.period,
                fyYear: this.fyYear,
                gstin: company.gstin || "",  // Required field, use empty string as fallback
                b2bInvoices: b2b,
                b2cInvoices: b2c,
                hsnSummary,
                totalSales: totals.totalSales,
                totalGST: totals.totalGST,
                cgst: totals.cgst,
                sgst: totals.sgst,
                igst: totals.igst,
                status: "Generated",
                generatedBy: "system",
                generatedAt: new Date(),
            },
        });

        return {
            report,
            summary: {
                totalInvoices: invoices.length,
                b2bCount: b2b.length,
                b2cCount: b2c.length,
                ...totals,
            },
        };
    }

    async getCompany() {
        return prisma.company.findUnique({
            where: { id: this.companyId },
            select: { gstin: true, name: true, placeOfSupply: true },
        });
    }

    async getInvoices() {
        if (!this.period) return [];

        const [monthStr, yearStr] = this.period.split("-");
        const month = parseInt(monthStr, 10);
        const year = parseInt(yearStr, 10);

        const startDate = new Date(year, month - 1, 1, 0, 0, 0);
        const endDate = new Date(year, month, 0, 23, 59, 59);

        const invoices = await prisma.invoice.findMany({
            where: {
                companyId: this.companyId,
                issueDate: { gte: startDate, lte: endDate },
                status: { not: "draft" },
            },
            include: {
                customer: true,
                items: true,
            },
            orderBy: { issueDate: "asc" },
        });

        return invoices;
    }

    categorizeB2B(invoices) {
        return invoices
            .filter((inv) => inv.customer?.gstin)
            .map((inv) => {
                // Detect rate from items or fallback
                const rate = inv.items?.length > 0
                    ? (inv.items.reduce((max, item) => (item.gstRate > max ? item.gstRate : max), 0))
                    : 18;

                return {
                    ctin: inv.customer.gstin,
                    invoiceNumber: inv.invoiceNumber,
                    invoiceDate: inv.issueDate.toISOString().split("T")[0],
                    invoiceValue: inv.totalAmount || 0,
                    placeOfSupply: inv.placeOfSupply || inv.customer.state || "27",
                    reverseCharge: "N",
                    invoiceType: "R",
                    ecommerceGstin: "",
                    rate,
                    taxableValue: inv.subTotal ?? 0,
                    cessAmount: inv.cess ?? 0,
                    cgstAmount: inv.cgst ?? 0,
                    sgstAmount: inv.sgst ?? 0,
                    igstAmount: inv.igst ?? 0,
                };
            });
    }

    categorizeB2C(invoices) {
        const b2c = invoices.filter((inv) => !inv.customer?.gstin);
        const grouped = {};

        b2c.forEach((inv) => {
            const place = inv.placeOfSupply || inv.customer?.state || "27";
            const rate = inv.items?.[0]?.gstRate ?? 0;
            const key = `${place}_${rate}`;

            if (!grouped[key]) {
                grouped[key] = {
                    placeOfSupply: place,
                    rate,
                    taxableValue: 0,
                    cgstAmount: 0,
                    sgstAmount: 0,
                    igstAmount: 0,
                    invoiceCount: 0,
                };
            }

            grouped[key].taxableValue += inv.subTotal ?? 0;
            grouped[key].cgstAmount += inv.cgst ?? 0;
            grouped[key].sgstAmount += inv.sgst ?? 0;
            grouped[key].igstAmount += inv.igst ?? 0;
            grouped[key].invoiceCount += 1;
        });

        return Object.values(grouped);
    }

    calculateHSNSummary(invoices) {
        const map = {};

        invoices.forEach((inv) => {
            inv.items?.forEach((item) => {
                const hsn = item.hsnCode || "9997";
                if (!map[hsn]) {
                    map[hsn] = {
                        hsnCode: hsn,
                        description: item.description || "",
                        uqc: "NOS",
                        totalQuantity: 0,
                        totalValue: 0,
                        taxableValue: 0,
                        cgstAmount: 0,
                        sgstAmount: 0,
                        igstAmount: 0,
                        rate: item.gstRate ?? 0,
                    };
                }

                map[hsn].totalQuantity += item.quantity ?? 0;
                map[hsn].totalValue += (item.total ?? 0) + (item.total * (item.gstRate ?? 0) / 100);
                map[hsn].taxableValue += item.total ?? 0;

                const gstRate = item.gstRate ?? 0;
                const gstAmount = (item.total ?? 0) * (gstRate / 100);

                // Determine if interstate based on invoice IGST
                const isInterstate = Number(inv.igst) > 0;

                if (isInterstate) {
                    map[hsn].igstAmount += gstAmount;
                } else {
                    map[hsn].cgstAmount += gstAmount / 2;
                    map[hsn].sgstAmount += gstAmount / 2;
                }
            });
        });

        return Object.values(map);
    }

    calculateTotals(invoices) {
        const totals = invoices.reduce(
            (acc, inv) => {
                acc.totalSales += inv.subTotal ?? 0; // Taxable Value
                acc.totalGST += inv.totalGST ?? 0;
                acc.cgst += inv.cgst ?? 0;
                acc.sgst += inv.sgst ?? 0;
                acc.igst += inv.igst ?? 0;
                return acc;
            },
            { totalSales: 0, totalGST: 0, cgst: 0, sgst: 0, igst: 0 }
        );

        return totals;
    }

    calculateFY(period) {
        try {
            const [monthStr, yearStr] = period.split("-");
            const month = parseInt(monthStr, 10);
            const year = parseInt(yearStr, 10);

            if (isNaN(month) || isNaN(year)) return null;

            if (month >= 4) {
                return `FY ${year}-${(year + 1).toString().slice(-2)}`;
            } else {
                return `FY ${year - 1}-${year.toString().slice(-2)}`;
            }
        } catch (e) {
            return null;
        }
    }

    async generateJSON(reportId) {
        if (!reportId) throw new Error("reportId required");

        const report = await prisma.gSTReport.findUnique({
            where: { id: reportId },
        });

        if (!report) throw new Error("Report not found");

        return {
            gstin: report.gstin,
            fp: report.period.replace("-", ""),
            gt: report.totalGST,
            cur_gt: report.totalGST,
            b2b: report.b2bInvoices || [],
            b2cs: report.b2cInvoices || [],
            hsn: report.hsnSummary || [],
        };
    }
}
