/**
 * TCS (Tax Collected at Source) Service — Market-Standard Implementation
 * 
 * Provides TCS section lookup, rate calculation, compliance checks,
 * and multi-tenant aggregate tracking.
 * Based on Indian Income Tax Act sections (e.g., 206C).
 * 
 * References: Zoho Books TCS, Busy Accounting TCS modules
 */

// ── Standard TCS Sections with rates, thresholds and compliance metadata ──
export const TCS_SECTIONS = {
    '206C_1_LIQUOR': {
        section: '206C(1)',
        description: 'Alcoholic Liquor for human consumption',
        rate: 1,
        noPanRate: 5,
        threshold: 0,
        natureOfCollection: 'Liquor Sale',
        formType: '27EQ',
        category: 'goods',
    },
    '206C_1_TIMBER': {
        section: '206C(1)',
        description: 'Timber obtained under a forest lease',
        rate: 2.5,
        noPanRate: 5,
        threshold: 0,
        natureOfCollection: 'Timber Sale',
        formType: '27EQ',
        category: 'goods',
    },
    '206C_1_SCRAP': {
        section: '206C(1)',
        description: 'Scrap',
        rate: 1,
        noPanRate: 5,
        threshold: 0,
        natureOfCollection: 'Scrap Sale',
        formType: '27EQ',
        category: 'goods',
    },
    '206C_1F_MOTOR': {
        section: '206C(1F)',
        description: 'Sale of Motor Vehicle (value > ₹10L)',
        rate: 1,
        noPanRate: 5,
        threshold: 1000000, // ₹10 Lakh per vehicle
        natureOfCollection: 'Motor Vehicle Sale',
        formType: '27EQ',
        category: 'goods',
    },
    '206C_1G_LRS': {
        section: '206C(1G)',
        description: 'Remittance under LRS',
        rate: 5,
        noPanRate: 10,
        threshold: 700000, // ₹7 Lakh per FY
        natureOfCollection: 'LRS Remittance',
        formType: '27EQ',
        category: 'remittance',
    },
    '206C_1G_TOUR': {
        section: '206C(1G)',
        description: 'Overseas Tour Package',
        rate: 5,
        noPanRate: 10,
        threshold: 700000,
        natureOfCollection: 'Tour Package',
        formType: '27EQ',
        category: 'remittance',
    },
    '206C_1H_GOODS': {
        section: '206C(1H)',
        description: 'Sale of any goods (Aggregate > ₹50L per FY)',
        rate: 0.1,
        noPanRate: 1,
        threshold: 0,
        annualThreshold: 5000000, // ₹50 Lakh aggregate per FY per buyer
        natureOfCollection: 'Sale of Goods',
        formType: '27EQ',
        category: 'goods',
    },
};

// ── Quarterly due dates for Form 27EQ filing ──
export const QUARTER_DUE_DATES = {
    Q1: { period: 'Apr - Jun', dueDate: 'July 15', statementDue: 'July 31' },
    Q2: { period: 'Jul - Sep', dueDate: 'October 7', statementDue: 'October 31' },
    Q3: { period: 'Oct - Dec', dueDate: 'January 7', statementDue: 'January 31' },
    Q4: { period: 'Jan - Mar', dueDate: 'April 30', statementDue: 'May 31' },
};

class TCSService {

    // ═══════════════════════════════════════════
    // SECTION LOOKUP (supports both keys and display values)
    // ═══════════════════════════════════════════

    /** Get all available TCS sections for dropdown/config */
    getSections() {
        return Object.entries(TCS_SECTIONS).map(([key, s]) => ({
            key,
            section: s.section,
            description: s.description,
            rate: s.rate,
            noPanRate: s.noPanRate,
            threshold: s.threshold,
            annualThreshold: s.annualThreshold || 0,
            natureOfCollection: s.natureOfCollection,
            category: s.category,
        }));
    }

    /**
     * Get details for a specific TCS section.
     * Supports both internal keys ('206C_1H_GOODS') and display values ('206C(1H)')
     */
    getSection(sectionKey) {
        return TCS_SECTIONS[sectionKey] || this._findSectionByValue(sectionKey);
    }

    /** Reverse lookup: find section by display value e.g. '206C(1H)' */
    _findSectionByValue(displayValue) {
        if (!displayValue) return null;
        for (const [key, entry] of Object.entries(TCS_SECTIONS)) {
            if (entry.section === displayValue) {
                return { ...entry, _key: key };
            }
        }
        return null;
    }

    /** Resolve any section identifier to the internal key */
    _resolveKey(sectionKeyOrValue) {
        if (TCS_SECTIONS[sectionKeyOrValue]) return sectionKeyOrValue;
        const found = this._findSectionByValue(sectionKeyOrValue);
        return found?._key || null;
    }

    // ═══════════════════════════════════════════
    // TCS CALCULATION — Multi-tenant aware
    // ═══════════════════════════════════════════

    /**
     * Calculate TCS amount for an invoice.
     * 
     * @param {Object} params
     * @param {number} params.amount        - Base invoice amount (incl. GST for 206C(1H))
     * @param {string} params.tcsSection    - Section key or display value
     * @param {number} params.tcsRate       - Optional override rate
     * @param {boolean} params.hasPan       - Whether customer has PAN
     * @param {number} params.annualAggregate - FY aggregate sales to this customer
     * @returns {{ tcsAmount, tcsRate, tcsSection, natureOfCollection, thresholdBreached }}
     */
    calculateTCS({ amount, tcsSection, tcsRate, hasPan = true, annualAggregate = 0 }) {
        if (!tcsSection || amount <= 0) {
            return { tcsAmount: 0, tcsRate: 0, tcsSection: null, natureOfCollection: null, thresholdBreached: false };
        }

        // Support both internal keys and display values
        const section = TCS_SECTIONS[tcsSection] || this._findSectionByValue(tcsSection);
        if (!section) {
            console.warn(`⚠️ TCS Section not found: '${tcsSection}'. Available: ${Object.keys(TCS_SECTIONS).join(', ')}`);
            return { tcsAmount: 0, tcsRate: 0, tcsSection: null, natureOfCollection: null, thresholdBreached: false };
        }

        // Determine applicable rate — PAN vs No-PAN (Section 206CC penalty)
        let rate = tcsRate || section.rate;
        if (!hasPan) {
            rate = section.noPanRate || Math.max(rate * 2, 5);
        }

        // Check threshold
        let isThresholdExceeded = amount >= (section.threshold || 0);

        // 206C(1H): Annual aggregate threshold check
        // Skip if customer has a manually overridden rate
        const hasCustomRate = tcsRate && tcsRate !== section.rate;
        if (section.annualThreshold && !hasCustomRate) {
            if (annualAggregate >= section.annualThreshold) {
                isThresholdExceeded = true;
            } else if ((annualAggregate + amount) > section.annualThreshold) {
                // Only the portion exceeding threshold is taxable
                const taxableAmount = (annualAggregate + amount) - section.annualThreshold;
                const tcsAmount = Math.round((taxableAmount * rate / 100) * 100) / 100;
                return {
                    tcsAmount,
                    tcsRate: rate,
                    tcsSection: section.section,
                    natureOfCollection: section.natureOfCollection,
                    thresholdBreached: true
                };
            } else {
                isThresholdExceeded = false;
            }
        }

        if (!isThresholdExceeded) {
            return {
                tcsAmount: 0,
                tcsRate: rate,
                tcsSection: section.section,
                natureOfCollection: section.natureOfCollection,
                thresholdBreached: false
            };
        }

        const tcsAmount = Math.round((amount * rate / 100) * 100) / 100;

        return {
            tcsAmount,
            tcsRate: rate,
            tcsSection: section.section,
            natureOfCollection: section.natureOfCollection,
            thresholdBreached: true
        };
    }

    /** Calculate total including TCS */
    calculateTotalWithTCS({ totalAmount, tcsAmount }) {
        return Math.round((totalAmount + tcsAmount) * 100) / 100;
    }

    // ═══════════════════════════════════════════
    // COMPLIANCE UTILITIES
    // ═══════════════════════════════════════════

    /**
     * Get applicable rate for a customer based on PAN status and section.
     * Used by invoice forms to show the expected rate.
     */
    getApplicableRate(sectionKey, hasPan = true) {
        const section = this.getSection(sectionKey);
        if (!section) return 0;
        return hasPan ? section.rate : (section.noPanRate || Math.max(section.rate * 2, 5));
    }

    /** Get current financial year string e.g. '2025-2026' */
    getCurrentFY(date = new Date()) {
        const d = date instanceof Date ? date : new Date(date);
        const year = d.getFullYear();
        const month = d.getMonth();
        if (month >= 3) return `${year}-${year + 1}`;
        return `${year - 1}-${year}`;
    }

    /** Get FY start date */
    getFYStart(fyString) {
        if (fyString) {
            const startYear = parseInt(fyString.split('-')[0]);
            return new Date(startYear, 3, 1); // April 1
        }
        const now = new Date();
        return now.getMonth() >= 3
            ? new Date(now.getFullYear(), 3, 1)
            : new Date(now.getFullYear() - 1, 3, 1);
    }

    /** Get FY end date */
    getFYEnd(fyString) {
        if (fyString) {
            const endYear = parseInt(fyString.split('-')[1]);
            return new Date(endYear, 2, 31, 23, 59, 59); // March 31
        }
        const now = new Date();
        return now.getMonth() >= 3
            ? new Date(now.getFullYear() + 1, 2, 31, 23, 59, 59)
            : new Date(now.getFullYear(), 2, 31, 23, 59, 59);
    }

    /** Determine which quarter a date falls in (Indian FY) */
    getQuarter(date) {
        const d = date instanceof Date ? date : new Date(date);
        const month = d.getMonth();
        if (month >= 3 && month <= 5) return 'Q1';
        if (month >= 6 && month <= 8) return 'Q2';
        if (month >= 9 && month <= 11) return 'Q3';
        return 'Q4';
    }

    /** Get Form 27EQ quarterly metadata */
    getQuarterMetadata() {
        return QUARTER_DUE_DATES;
    }
}

export const tcsService = new TCSService();
export default tcsService;
