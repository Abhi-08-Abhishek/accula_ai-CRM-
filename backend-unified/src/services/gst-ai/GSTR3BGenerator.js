import prisma from "../../utils/prisma.js";

/**
 * GSTR-3B Report Generator
 * 
 * Aggregates data for a given month/quarter to populate GSTR-3B tables:
 * - Table 3.1: Outward supplies and inward supplies liable to reverse charge
 * - Table 4: Eligible ITC
 */
export class GSTR3BGenerator {
    constructor(companyId, period) {
        this.companyId = companyId;
        this.period = period; // expected "MM-YYYY"
        this.fyYear = period ? this.calculateFY(period) : null;
    }

    async generate() {
        if (!this.companyId || !this.period) {
            throw new Error("companyId and period (MM-YYYY) are required");
        }

        const company = await this.getCompany();
        if (!company) throw new Error("Company not found");

        const [month, year] = this.period.split("-").map(n => parseInt(n));
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0, 23, 59, 59);

        // 1. Fetch Data
        const invoices = await this.getInvoices(startDate, endDate);
        const recurringInvoices = await this.getRecurringInvoices(startDate, endDate);
        const bills = await this.getBills(startDate, endDate);
        const expenses = await this.getExpenses(startDate, endDate);

        // 2. Aggregate Table 3.1 (Outward Supplies)
        const table3_1 = this.calculateTable3_1(invoices, recurringInvoices, company);

        // 3. Aggregate Table 3.2 (Inter-state supplies)
        const table3_2 = this.calculateTable3_2(invoices, company);

        // 4. Aggregate Table 4 (Eligible ITC)
        const table4 = this.calculateTable4(bills, expenses, company);

        // 5. Aggregate Table 5 (Exempt/Nil inward supplies)
        const table5 = this.calculateTable5(bills, expenses, company);

        // 5. Persistence
        const report = await prisma.gSTReport.create({
            data: {
                company: { connect: { id: this.companyId } },
                reportType: "GSTR3B",
                period: this.period,
                fyYear: this.fyYear,
                gstin: company.gstin || "",
                totalSales: table3_1.taxableValue,
                totalPurchase: table4.totalTaxableValue,
                totalGST: table3_1.totalGst,
                cgst: table3_1.cgst,
                sgst: table3_1.sgst,
                igst: table3_1.igst,
                outwardSupply: table3_1,
                itcClaimed: table4,
                inwardSupply: table3_2,
                taxPayable: table5, // Store Table 5 in taxPayable for now, or consider schema update
                status: "Generated",
                generatedBy: "system",
            }
        });

        return {
            report,
            summary: {
                outward: table3_1,
                interState: table3_2,
                inward: table4,
                exempt: table5
            }
        };
    }

    async getCompany() {
        return prisma.company.findUnique({
            where: { id: this.companyId },
            select: { id: true, gstin: true, state: true, legalName: true }
        });
    }

    async getInvoices(start, end) {
        return prisma.invoice.findMany({
            where: {
                companyId: this.companyId,
                issueDate: { gte: start, lte: end },
                status: { not: "draft" }
            },
            include: { customer: true }
        });
    }

    async getRecurringInvoices(start, end) {
        // Recurring invoices are usually converted to standard invoices, 
        // but if there are any that aren't yet we might need them OR just rely on standard invoices.
        // Assuming standard invoices capture all real transactions.
        return [];
    }

    async getBills(start, end) {
        return prisma.vendorTransaction.findMany({
            where: {
                companyId: this.companyId,
                transactionType: "Purchase",
                date: { gte: start, lte: end },
                status: { not: "Cancelled" }
            },
            include: { vendor: true }
        });
    }

    async getExpenses(start, end) {
        return prisma.expense.findMany({
            where: {
                companyId: this.companyId,
                date: { gte: start, lte: end },
                status: "Approved"
            }
        });
    }

    calculateTable3_1(invoices, recurring, company) {
        let taxableValue = 0;
        let igst = 0;
        let cgst = 0;
        let sgst = 0;
        let cess = 0;

        for (const inv of invoices) {
            taxableValue += inv.subTotal || 0;
            igst += inv.igst || 0;
            cgst += inv.cgst || 0;
            sgst += inv.sgst || 0;
            // cess handled if present in metadata or field
        }

        return {
            taxableValue: Math.round(taxableValue * 100) / 100,
            igst: Math.round(igst * 100) / 100,
            cgst: Math.round(cgst * 100) / 100,
            sgst: Math.round(sgst * 100) / 100,
            cess: Math.round(cess * 100) / 100,
            totalGst: Math.round((igst + cgst + sgst + cess) * 100) / 100
        };
    }

    calculateTable3_2(invoices, company) {
        const companyState = company.state?.toLowerCase();
        // Categorize using registration type and POS
        const groups = {
            unregistered: { taxableValue: 0, igst: 0, details: [] }, // details for JSON export mapping
            composition: { taxableValue: 0, igst: 0, details: [] },
            uinHolders: { taxableValue: 0, igst: 0, details: [] }
        };

        for (const inv of invoices) {
            const pos = (inv.placeOfSupply || inv.customer?.state || "").toLowerCase();
            const isInterState = pos && companyState && pos !== companyState;

            if (!isInterState) continue;

            const regType = inv.customer?.gstRegistrationType;
            let targetGroup = null;

            if (regType === "Unregistered" || regType === "Consumer" || !inv.customer?.gstin) {
                targetGroup = groups.unregistered;
            } else if (regType === "Composition") {
                targetGroup = groups.composition;
            } else if (regType === "UIN") {
                targetGroup = groups.uinHolders;
            }

            if (targetGroup) {
                targetGroup.taxableValue += inv.subTotal || 0;
                targetGroup.igst += inv.igst || 0;

                // Track per state for JSON export
                let stateDetail = targetGroup.details.find(d => d.pos === pos);
                if (!stateDetail) {
                    stateDetail = { pos, txval: 0, iamt: 0 };
                    targetGroup.details.push(stateDetail);
                }
                stateDetail.txval += inv.subTotal || 0;
                stateDetail.iamt += inv.igst || 0;
            }
        }

        return {
            unregistered: {
                taxableValue: Math.round(groups.unregistered.taxableValue * 100) / 100,
                igst: Math.round(groups.unregistered.igst * 100) / 100,
                details: groups.unregistered.details
            },
            composition: {
                taxableValue: Math.round(groups.composition.taxableValue * 100) / 100,
                igst: Math.round(groups.composition.igst * 100) / 100,
                details: groups.composition.details
            },
            uinHolders: {
                taxableValue: Math.round(groups.uinHolders.taxableValue * 100) / 100,
                igst: Math.round(groups.uinHolders.igst * 100) / 100,
                details: groups.uinHolders.details
            }
        };
    }

    calculateTable4(bills, expenses, company) {
        let totalTaxableValue = 0;
        let igst = 0;
        let cgst = 0;
        let sgst = 0;
        let cess = 0;
        let importServices = { igst: 0, cess: 0 };

        const companyState = company.state?.toLowerCase();

        // Process Bills
        for (const bill of bills) {
            const vendorState = bill.vendor?.state?.toLowerCase();
            const vendorCountry = (bill.vendor?.country || 'India').toLowerCase();
            const gstAmt = bill.gstAmount || 0;
            totalTaxableValue += bill.amount || 0;

            if (vendorCountry !== 'india') {
                // Import of Services
                importServices.igst += gstAmt;
                igst += gstAmt;
            } else if (vendorState && companyState && vendorState !== companyState) {
                igst += gstAmt;
            } else {
                cgst += gstAmt / 2;
                sgst += gstAmt / 2;
            }
        }

        // Process Expenses
        for (const exp of expenses) {
            const gstAmt = exp.gstAmount || 0;
            totalTaxableValue += exp.amount || 0;

            // Simplified: Expenses usually local
            cgst += gstAmt / 2;
            sgst += gstAmt / 2;
        }

        return {
            totalTaxableValue: Math.round(totalTaxableValue * 100) / 100,
            importServices: {
                igst: Math.round(importServices.igst * 100) / 100,
                cess: Math.round(importServices.cess * 100) / 100
            },
            availableITC: {
                igst: Math.round(igst * 100) / 100,
                cgst: Math.round(cgst * 100) / 100,
                sgst: Math.round(sgst * 100) / 100,
                cess: Math.round(cess * 100) / 100
            }
        };
    }

    calculateTable5(bills, expenses, company) {
        const companyState = company.state?.toLowerCase();
        let interstate = 0;
        let intrastate = 0;

        // Process Bills
        for (const bill of bills) {
            const gstAmt = bill.gstAmount || 0;
            const regType = bill.vendor?.gstRegistrationType;
            const isExempt = gstAmt === 0 || regType === "Composition" || regType === "Unregistered";

            if (isExempt) {
                const vendorState = bill.vendor?.state?.toLowerCase();
                if (vendorState && companyState && vendorState !== companyState) {
                    interstate += bill.amount || 0;
                } else {
                    intrastate += bill.amount || 0;
                }
            }
        }

        // Process Expenses (Usually local and exempt if no GST)
        for (const exp of expenses) {
            const gstAmt = exp.gstAmount || 0;
            if (gstAmt === 0) {
                intrastate += exp.amount || 0;
            }
        }

        return {
            interstate: Math.round(interstate * 100) / 100,
            intrastate: Math.round(intrastate * 100) / 100
        };
    }

    async generateJSON(reportId) {
        const report = await prisma.gSTReport.findUnique({
            where: { id: reportId }
        });

        if (!report) throw new Error("Report not found");

        const outward = report.outwardSupply || {};
        const itc = report.itcClaimed || {};
        const interState = report.inwardSupply || {};
        const exempt = report.taxPayable || {};

        // Helper to map state names to codes (Simplified map)
        const stateCodes = {
            "maharashtra": "27", "delhi": "07", "karnataka": "29", "tamil nadu": "33",
            "gujarat": "24", "telangana": "36", "haryana": "06", "west bengal": "19"
            // Full map omitted for brevity4, implement in a utility
        };

        const mapPosDetails = (details) => {
            return (details || []).map(d => ({
                pos: stateCodes[d.pos] || "27", // Default to MH if not found
                txval: Math.round(d.txval * 100) / 100,
                iamt: Math.round(d.iamt * 100) / 100
            }));
        };

        return {
            gstin: report.gstin,
            fp: report.period.replace("-", ""),
            sup_details: {
                osup_det: {
                    txval: Math.round((outward.taxableValue || 0) * 100) / 100,
                    iamt: Math.round((outward.igst || 0) * 100) / 100,
                    camt: Math.round((outward.cgst || 0) * 100) / 100,
                    samt: Math.round((outward.sgst || 0) * 100) / 100,
                    csamt: Math.round((outward.cess || 0) * 100) / 100
                }
            },
            inter_sup: {
                unreg_details: mapPosDetails(interState.unregistered?.details),
                comp_details: mapPosDetails(interState.composition?.details),
                uin_details: mapPosDetails(interState.uinHolders?.details)
            },
            itc_elg: {
                itc_avl: [
                    {
                        ty: "IMPS",
                        iamt: Math.round((itc.importServices?.igst || 0) * 100) / 100,
                        csamt: Math.round((itc.importServices?.cess || 0) * 100) / 100
                    },
                    {
                        ty: "ALL_OTHER",
                        iamt: Math.round((itc.availableITC?.igst || 0) * 100) / 100,
                        camt: Math.round((itc.availableITC?.cgst || 0) * 100) / 100,
                        samt: Math.round((itc.availableITC?.sgst || 0) * 100) / 100,
                        csamt: Math.round((itc.availableITC?.cess || 0) * 100) / 100
                    }
                ]
            },
            inward_sup: {
                isup_details: [
                    {
                        ty: "EXEMPT",
                        inter: Math.round((exempt.interstate || 0) * 100) / 100,
                        intra: Math.round((exempt.intrastate || 0) * 100) / 100
                    }
                ]
            }
        };
    }

    calculateFY(period) {
        const [month, year] = period.split("-").map(n => parseInt(n));
        if (month >= 4) {
            return `FY ${year}-${(year + 1).toString().slice(-2)}`;
        } else {
            return `FY ${year - 1}-${year.toString().slice(-2)}`;
        }
    }
}

export default GSTR3BGenerator;
