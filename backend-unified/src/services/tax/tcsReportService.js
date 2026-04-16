import prisma from "../../utils/prisma.js";
import tcsService, { TCS_SECTIONS, QUARTER_DUE_DATES } from "./tcsService.js";

/**
 * TCS Report Service — Market-Standard (Zoho Books / Busy level)
 * 
 * Multi-tenant aware. All queries scoped by companyId.
 * Features:
 *  - FY-based filtering (Indian April-March financial year)
 *  - Customer aggregate tracking with ₹50L threshold progress
 *  - Compliance alerts (missing PAN, approaching threshold, uncollected TCS)
 *  - Section-wise, customer-wise, and quarterly breakdowns
 *  - Form 27EQ quarterly data with due dates
 *  - Compliance scoring
 */
class TCSReportService {

    /**
     * Get comprehensive TCS report data for a company
     * @param {string} companyId  — Tenant scoping
     * @param {object} query      — { financialYear, quarter, customerId, section }
     */
    async getReportData(companyId, query = {}) {
        const { financialYear, quarter, customerId, section, startDate, endDate } = query;

        // ── Determine date range (FY-based or custom) ──
        const fy = financialYear || tcsService.getCurrentFY();
        let dateStart, dateEnd;

        if (startDate && endDate) {
            dateStart = new Date(startDate);
            dateEnd = new Date(endDate);
        } else {
            dateStart = tcsService.getFYStart(fy);
            dateEnd = tcsService.getFYEnd(fy);
        }

        // ── Build Prisma where clause (tenant-scoped) ──
        const where = {
            companyId,
            tcsAmount: { gt: 0 },
            status: { notIn: ['draft'] },
            issueDate: { gte: dateStart, lte: dateEnd }
        };
        if (customerId) where.customerId = customerId;
        if (section) where.tcsSection = section;

        // ── Fetch TCS invoices ──
        const invoices = await prisma.invoice.findMany({
            where,
            orderBy: { issueDate: "desc" },
            include: {
                customer: {
                    select: { id: true, name: true, pan: true, gstin: true, tcsApplicable: true, tcsSection: true, tcsRate: true }
                }
            }
        });

        // ── Fetch ALL customers with TCS enabled for compliance tracking ──
        const tcsCustomers = await prisma.customer.findMany({
            where: { companyId, tcsApplicable: true },
            select: { id: true, name: true, pan: true, gstin: true, tcsSection: true, tcsRate: true }
        });

        // ── 1. Aggregate by Section ──
        const bySectionMap = {};
        let totalTcs = 0, totalBase = 0;

        for (const inv of invoices) {
            const sec = inv.tcsSection || 'Unknown';
            if (!bySectionMap[sec]) {
                const sectionData = tcsService.getSection(sec) || {};
                bySectionMap[sec] = {
                    section: sec,
                    description: sectionData.description || 'Unknown Section',
                    natureOfCollection: sectionData.natureOfCollection || 'N/A',
                    rate: sectionData.rate || 0,
                    totalTcs: 0,
                    totalBase: 0,
                    count: 0
                };
            }
            const baseAmount = inv.totalAmount - inv.tcsAmount;
            bySectionMap[sec].totalTcs += inv.tcsAmount;
            bySectionMap[sec].totalBase += baseAmount;
            bySectionMap[sec].count += 1;
            totalTcs += inv.tcsAmount;
            totalBase += baseAmount;
        }

        // ── 2. Aggregate by Customer with FY totals ──
        const byCustomerMap = {};
        for (const inv of invoices) {
            const cid = inv.customerId;
            if (!byCustomerMap[cid]) {
                byCustomerMap[cid] = {
                    customerId: cid,
                    customerName: inv.customer?.name || 'Unknown',
                    pan: inv.customer?.pan || null,
                    gstin: inv.customer?.gstin || null,
                    tcsSection: inv.customer?.tcsSection || null,
                    totalTcs: 0,
                    totalBase: 0,
                    count: 0
                };
            }
            const baseAmount = inv.totalAmount - inv.tcsAmount;
            byCustomerMap[cid].totalTcs += inv.tcsAmount;
            byCustomerMap[cid].totalBase += baseAmount;
            byCustomerMap[cid].count += 1;
        }

        // ── 3. Quarterly breakdown with Form 27EQ metadata ──
        const byQuarterMap = {};
        for (const inv of invoices) {
            const d = new Date(inv.issueDate);
            const q = tcsService.getQuarter(d);
            const invFY = tcsService.getCurrentFY(d);
            const key = `${invFY}-${q}`;

            if (!byQuarterMap[key]) {
                const qMeta = QUARTER_DUE_DATES[q] || {};
                byQuarterMap[key] = {
                    quarter: q,
                    financialYear: invFY,
                    period: qMeta.period || '',
                    depositDueDate: qMeta.dueDate || '',
                    statementDueDate: qMeta.statementDue || '',
                    totalTcs: 0,
                    totalBase: 0,
                    count: 0
                };
            }
            const baseAmount = inv.totalAmount - inv.tcsAmount;
            byQuarterMap[key].totalTcs += inv.tcsAmount;
            byQuarterMap[key].totalBase += baseAmount;
            byQuarterMap[key].count += 1;
        }

        const byQuarter = Object.values(byQuarterMap).sort((a, b) =>
            `${a.financialYear}-${a.quarter}`.localeCompare(`${b.financialYear}-${b.quarter}`)
        );

        // ── 4. Customer Aggregate Tracker (₹50L threshold) ──
        const customerAggregates = await this._getCustomerAggregates(companyId, tcsCustomers, dateStart, dateEnd);

        // ── 5. Compliance Alerts ──
        const complianceAlerts = this._generateComplianceAlerts(customerAggregates, tcsCustomers, invoices);

        // ── 6. Compliance Summary ──
        const complianceSummary = this._calculateComplianceScore(customerAggregates, complianceAlerts, tcsCustomers);

        // ── 7. Format invoice list ──
        const formattedInvoices = invoices.map(inv => {
            const sectionData = tcsService.getSection(inv.tcsSection) || {};
            return {
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
                date: inv.issueDate,
                customerName: inv.customer?.name,
                customerId: inv.customerId,
                pan: inv.customer?.pan || null,
                gstin: inv.customer?.gstin || null,
                amount: inv.totalAmount - inv.tcsAmount,
                tcsSection: inv.tcsSection,
                natureOfCollection: sectionData.natureOfCollection || 'N/A',
                tcsRate: inv.tcsRate,
                tcsAmount: inv.tcsAmount,
                totalAmount: inv.totalAmount,
                status: inv.status
            };
        });

        return {
            // Summary metrics
            totalTcs: Math.round(totalTcs * 100) / 100,
            totalBase: Math.round(totalBase * 100) / 100,
            invoiceCount: invoices.length,
            financialYear: fy,

            // Breakdowns
            bySection: Object.values(bySectionMap),
            byCustomer: Object.values(byCustomerMap),
            byQuarter,
            invoices: formattedInvoices,

            // Market-standard features
            customerAggregates,
            complianceAlerts,
            complianceSummary
        };
    }

    /**
     * Calculate FY aggregate sales per customer with threshold tracking
     * @private
     */
    async _getCustomerAggregates(companyId, tcsCustomers, dateStart, dateEnd) {
        const aggregates = [];

        for (const customer of tcsCustomers) {
            // Sum ALL invoices (not just TCS) to track aggregate toward threshold
            const result = await prisma.invoice.aggregate({
                where: {
                    companyId,
                    customerId: customer.id,
                    status: { notIn: ['draft'] },
                    issueDate: { gte: dateStart, lte: dateEnd }
                },
                _sum: { totalAmount: true, tcsAmount: true },
                _count: true
            });

            const fyAggregate = result._sum.totalAmount || 0;
            const tcsCollected = result._sum.tcsAmount || 0;
            const invoiceCount = result._count || 0;

            // Determine threshold based on customer's section
            const section = tcsService.getSection(customer.tcsSection);
            const threshold = section?.annualThreshold || 5000000; // Default ₹50L
            const progress = Math.min((fyAggregate / threshold) * 100, 100);

            let status = 'safe';
            if (progress >= 100) status = 'exceeded';
            else if (progress >= 80) status = 'approaching';
            else if (progress >= 60) status = 'monitor';

            aggregates.push({
                customerId: customer.id,
                customerName: customer.name,
                pan: customer.pan || null,
                gstin: customer.gstin || null,
                tcsSection: customer.tcsSection,
                fyAggregate: Math.round(fyAggregate * 100) / 100,
                tcsCollected: Math.round(tcsCollected * 100) / 100,
                threshold,
                progress: Math.round(progress * 10) / 10,
                invoiceCount,
                status,
                hasPan: !!customer.pan
            });
        }

        // Sort by progress descending (most at-risk first)
        aggregates.sort((a, b) => b.progress - a.progress);
        return aggregates;
    }

    /**
     * Generate compliance alerts based on data
     * @private
     */
    _generateComplianceAlerts(customerAggregates, tcsCustomers, invoices) {
        const alerts = [];

        // Alert 1: Customers approaching ₹50L threshold
        for (const agg of customerAggregates) {
            if (agg.status === 'approaching') {
                const remaining = agg.threshold - agg.fyAggregate;
                alerts.push({
                    type: 'THRESHOLD_APPROACHING',
                    severity: 'HIGH',
                    message: `${agg.customerName} has ₹${(agg.fyAggregate / 100000).toFixed(1)}L in FY sales. Only ₹${(remaining / 100000).toFixed(1)}L away from ₹50L TCS threshold.`,
                    customerId: agg.customerId,
                    action: 'Review upcoming invoices and ensure TCS is collected once threshold is breached.'
                });
            }
            if (agg.status === 'exceeded' && agg.tcsCollected === 0) {
                alerts.push({
                    type: 'THRESHOLD_EXCEEDED_NO_TCS',
                    severity: 'CRITICAL',
                    message: `${agg.customerName} has exceeded ₹50L threshold but NO TCS collected! This is a compliance violation.`,
                    customerId: agg.customerId,
                    action: 'Immediately apply TCS on all future invoices. Consider revising past invoices.'
                });
            }
        }

        // Alert 2: Missing PAN (higher rate applies)
        for (const customer of tcsCustomers) {
            if (!customer.pan) {
                const agg = customerAggregates.find(a => a.customerId === customer.id);
                if (agg && agg.tcsCollected > 0) {
                    alerts.push({
                        type: 'MISSING_PAN',
                        severity: 'MEDIUM',
                        message: `${customer.name} has no PAN on file. TCS collected at higher rate (Section 206CC penalty applies).`,
                        customerId: customer.id,
                        action: 'Request PAN from customer to apply standard TCS rate.'
                    });
                }
            }
        }

        // Alert 3: TCS rate mismatch detection
        const rateMap = {};
        for (const inv of invoices) {
            const section = tcsService.getSection(inv.tcsSection);
            if (section && inv.tcsRate !== section.rate && inv.tcsRate !== section.noPanRate) {
                const key = `${inv.customerId}-rate`;
                if (!rateMap[key]) {
                    rateMap[key] = true;
                    alerts.push({
                        type: 'RATE_MISMATCH',
                        severity: 'LOW',
                        message: `${inv.customer?.name || 'Customer'}: TCS rate ${inv.tcsRate}% differs from section standard ${section.rate}%. Custom rate applied.`,
                        customerId: inv.customerId,
                        action: 'Verify the custom TCS rate is intentional.'
                    });
                }
            }
        }

        // Sort by severity
        const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
        alerts.sort((a, b) => (severityOrder[a.severity] || 99) - (severityOrder[b.severity] || 99));

        return alerts;
    }

    /**
     * Calculate compliance score
     * @private
     */
    _calculateComplianceScore(customerAggregates, alerts, tcsCustomers) {
        const totalCustomers = tcsCustomers.length;
        if (totalCustomers === 0) {
            return { score: 100, totalCustomers: 0, compliant: 0, atRisk: 0, nonCompliant: 0, missingPan: 0, totalAlerts: 0 };
        }

        const missingPan = tcsCustomers.filter(c => !c.pan).length;
        const criticalAlerts = alerts.filter(a => a.severity === 'CRITICAL').length;
        const highAlerts = alerts.filter(a => a.severity === 'HIGH').length;
        const atRisk = customerAggregates.filter(a => a.status === 'approaching' || a.status === 'monitor').length;
        const exceeded = customerAggregates.filter(a => a.status === 'exceeded').length;

        // Score: start at 100, deduct for issues
        let score = 100;
        score -= criticalAlerts * 20;
        score -= highAlerts * 10;
        score -= missingPan * 5;
        score -= atRisk * 2;
        score = Math.max(0, Math.min(100, score));

        return {
            score: Math.round(score),
            totalCustomers,
            compliant: totalCustomers - atRisk - exceeded,
            atRisk,
            nonCompliant: exceeded,
            missingPan,
            totalAlerts: alerts.length
        };
    }
}

export default new TCSReportService();
