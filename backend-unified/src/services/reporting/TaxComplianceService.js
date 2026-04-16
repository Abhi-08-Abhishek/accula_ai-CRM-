import { createLogger } from '../../common/middleware/logger.js';
import prisma from '../../utils/prisma.js';
import { getTaxLabel, formatCurrency } from '../../utils/formatCurrency.js';

const logger = createLogger('tax-compliance-service');

/**
 * SaaS Multi-tenant Tax Compliance Assistant (Global Ready)
 * Calculates Tax Liability (GST/VAT/Sales Tax) from Database data.
 */
export class TaxComplianceService {
    /**
     * Get a real-time tax summary for a company and period
     */
    async getTaxSummary(companyId, startDate, endDate = new Date()) {
        try {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { currency: true, country: true, gstin: true }
            });

            const currency = company?.currency || 'INR';
            const taxLabel = getTaxLabel(currency);

            // 1. Output Tax (GST on Sales/Invoices)
            const salesStats = await prisma.invoice.aggregate({
                where: {
                    companyId,
                    issueDate: { gte: startDate, lte: endDate },
                    status: { not: 'Draft' }
                },
                _sum: { totalTaxAmount: true, totalAmount: true }
            });

            // 2. Input Tax Credit (Purchases/Bills)
            const purchaseStats = await prisma.vendorTransaction.aggregate({
                where: {
                    companyId,
                    date: { gte: startDate, lte: endDate },
                    status: 'Approved'
                },
                _sum: { totalAmount: true }
            });

            const outputTax = salesStats._sum.totalTaxAmount || 0;
            const estimatedITC = (purchaseStats._sum.totalAmount || 0) * 0.15; // Estimating 15% average

            const netLiability = outputTax - estimatedITC;

            return {
                companyId,
                period: { start: startDate, end: endDate },
                taxLabel,
                currency,
                outputTax,
                itcAvailable: estimatedITC,
                netLiability: Math.max(0, netLiability),
                complianceStatus: netLiability > 100000 ? 'ATTENTION_REQUIRED' : 'GOOD',
                recommendation: netLiability > 0
                    ? `You have a ${taxLabel} liability of ${formatCurrency(netLiability, currency)}. Ensure you have recorded all purchase bills to maximize your tax credits.`
                    : `Your tax credits cover your ${taxLabel} for this period. No immediate liability detected.`
            };
        } catch (error) {
            logger.error(`❌ Tax Calculation Fail: ${error.message}`);
            throw error;
        }
    }

    /**
     * Check for missing compliance data
     */
    async checkComplianceHealth(companyId) {
        try {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                include: { customers: { take: 10 }, vendors: { take: 10 } }
            });

            const taxIdField = company.country === 'India' ? 'GSTIN' : 'Tax ID';
            const missingIDs = company.customers.filter(c => !c.gstin).length + company.vendors.filter(v => !v.gstin).length;

            return {
                taxIdLabel: taxIdField,
                missingStakeholderIDs: missingIDs,
                healthScore: missingIDs > 5 ? 'WEAK' : 'STRONG',
                actionItems: missingIDs > 0 ? [`Collect ${taxIdField}s for ${missingIDs} stakeholders to ensure accurate reporting.`] : []
            };
        } catch (error) {
            logger.error(`❌ Compliance Health Check Fail: ${error.message}`);
            return { healthScore: 'UNKNOWN', actionItems: [] };
        }
    }
}

export const taxComplianceService = new TaxComplianceService();
export default taxComplianceService;
