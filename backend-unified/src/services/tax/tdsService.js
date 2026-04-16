/**
 * TDS (Tax Deducted at Source) Service
 * 
 * Provides TDS section lookup, rate calculation, and reporting.
 * Based on Indian Income Tax Act sections commonly used in business.
 */

// Standard TDS Sections with rates and thresholds
export const TDS_SECTIONS = {
    '194C': {
        section: '194C',
        description: 'Payment to Contractors',
        rateIndividual: 1,
        rateOthers: 2,
        threshold: 30000,       // Single transaction
        annualThreshold: 100000, // Aggregate per FY
        natureOfPayment: 'Contractor Payment',
    },
    '194J': {
        section: '194J',
        description: 'Professional / Technical Fees',
        rateIndividual: 10,
        rateOthers: 10,
        threshold: 30000,
        annualThreshold: 30000,
        natureOfPayment: 'Professional Fees',
    },
    '194H': {
        section: '194H',
        description: 'Commission or Brokerage',
        rateIndividual: 5,
        rateOthers: 5,
        threshold: 15000,
        annualThreshold: 15000,
        natureOfPayment: 'Commission/Brokerage',
    },
    '194I_RENT_LAND': {
        section: '194I',
        description: 'Rent – Land, Building & Furniture',
        rateIndividual: 10,
        rateOthers: 10,
        threshold: 240000,
        annualThreshold: 240000,
        natureOfPayment: 'Rent (Land/Building)',
    },
    '194I_RENT_PLANT': {
        section: '194I',
        description: 'Rent – Plant, Machinery & Equipment',
        rateIndividual: 2,
        rateOthers: 2,
        threshold: 240000,
        annualThreshold: 240000,
        natureOfPayment: 'Rent (Plant/Machinery)',
    },
    '194A': {
        section: '194A',
        description: 'Interest other than on Securities',
        rateIndividual: 10,
        rateOthers: 10,
        threshold: 40000,
        annualThreshold: 40000,
        natureOfPayment: 'Interest Payment',
    },
    '194Q': {
        section: '194Q',
        description: 'Purchase of Goods',
        rateIndividual: 0.1,
        rateOthers: 0.1,
        threshold: 5000000,
        annualThreshold: 5000000,
        natureOfPayment: 'Purchase of Goods',
    },
    '194D': {
        section: '194D',
        description: 'Insurance Commission',
        rateIndividual: 5,
        rateOthers: 10,
        threshold: 15000,
        annualThreshold: 15000,
        natureOfPayment: 'Insurance Commission',
    },
};

class TDSService {
    /**
     * Get all available TDS sections for dropdown
     */
    getSections() {
        return Object.entries(TDS_SECTIONS).map(([key, s]) => ({
            key,
            section: s.section,
            description: s.description,
            rateIndividual: s.rateIndividual,
            rateOthers: s.rateOthers,
            threshold: s.threshold,
            natureOfPayment: s.natureOfPayment,
        }));
    }

    /**
     * Get details for a specific TDS section
     */
    getSection(sectionKey) {
        return TDS_SECTIONS[sectionKey] || null;
    }

    /**
     * Calculate TDS amount for a bill
     * 
     * @param {Object} params
     * @param {number} params.amount - Base amount (before GST)
     * @param {string} params.tdsSection - TDS section key from TDS_SECTIONS
     * @param {number} params.tdsRate - Override rate (if vendor has custom rate)
     * @param {boolean} params.hasPan - Whether vendor has PAN
     * @param {number} params.annualAggregate - Current total spend with vendor in this FY (optional)
     * @returns {{ tdsAmount: number, tdsRate: number, tdsSection: string, natureOfPayment: string }}
     */
    calculateTDS({ amount, tdsSection, tdsRate, hasPan = true, annualAggregate = 0 }) {
        if (!tdsSection || amount <= 0) {
            return { tdsAmount: 0, tdsRate: 0, tdsSection: null, natureOfPayment: null };
        }

        const section = TDS_SECTIONS[tdsSection];
        if (!section) {
            return { tdsAmount: 0, tdsRate: 0, tdsSection: null, natureOfPayment: null };
        }

        // If no PAN, higher rate of 20% applies (Section 206AA)
        let rate = tdsRate || section.rateOthers;
        if (!hasPan) {
            rate = Math.max(rate, 20); // Section 206AA penalty
        }

        // Check threshold
        // 194C has special rule: Single > 30k OR Annual > 1L
        let isThresholdExceeded = amount >= section.threshold;

        if (section.section === '194C' && section.annualThreshold) {
            if ((annualAggregate + amount) >= section.annualThreshold) {
                isThresholdExceeded = true;
            }
        } else if (section.annualThreshold && (annualAggregate + amount) >= section.annualThreshold) {
            isThresholdExceeded = true;
        }

        if (!isThresholdExceeded) {
            return {
                tdsAmount: 0,
                tdsRate: rate,
                tdsSection: section.section,
                natureOfPayment: section.natureOfPayment
            };
        }

        const tdsAmount = Math.round((amount * rate / 100) * 100) / 100;

        return {
            tdsAmount,
            tdsRate: rate,
            tdsSection: section.section,
            natureOfPayment: section.natureOfPayment
        };
    }

    /**
     * Calculate net payable after TDS
     */
    calculateNetPayable({ totalAmount, tdsAmount }) {
        return Math.round((totalAmount - tdsAmount) * 100) / 100;
    }
}

export const tdsService = new TDSService();
export default tdsService;
