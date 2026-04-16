/**
 * Currency Utilities for Invoice Generation
 * Converts numbers to words (Indian Rupees format)
 */

/**
 * Convert a number to words in Indian numbering system
 * @param {number} amount - The amount to convert
 * @returns {string} - Amount in words
 */
export const numberToWords = (amount) => {
    if (!amount || isNaN(amount)) return 'Zero Rupees Only';

    let num = Math.floor(Number(amount));
    const paise = Math.round((Number(amount) - num) * 100);

    if (num === 0 && paise === 0) return 'Zero Rupees Only';

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];

    const convertLessThanThousand = (n) => {
        if (n === 0) return '';

        let result = '';

        // Hundreds place
        if (n >= 100) {
            result += ones[Math.floor(n / 100)] + ' Hundred ';
            n %= 100;
        }

        // Tens and ones place
        if (n >= 20) {
            result += tens[Math.floor(n / 10)] + ' ';
            n %= 10;
        } else if (n >= 10) {
            result += teens[n - 10] + ' ';
            return result.trim();
        }

        if (n > 0) {
            result += ones[n] + ' ';
        }

        return result.trim();
    };

    let words = '';

    // Crores (10,000,000)
    if (num >= 10000000) {
        const crores = Math.floor(num / 10000000);
        words += convertLessThanThousand(crores) + ' Crore ';
        num %= 10000000;
    }

    // Lakhs (100,000)
    if (num >= 100000) {
        const lakhs = Math.floor(num / 100000);
        words += convertLessThanThousand(lakhs) + ' Lakh ';
        num %= 100000;
    }

    // Thousands (1,000)
    if (num >= 1000) {
        const thousands = Math.floor(num / 1000);
        words += convertLessThanThousand(thousands) + ' Thousand ';
        num %= 1000;
    }

    // Remaining hundreds, tens, and ones
    if (num > 0) {
        words += convertLessThanThousand(num) + ' ';
    }

    words = words.trim();

    // Add "Rupees"
    let result = words ? words + ' Rupees' : '';

    // Add paise if present
    if (paise > 0) {
        const paiseWords = convertLessThanThousand(paise);
        result += (result ? ' and ' : '') + paiseWords + ' Paise';
    }

    return result + ' Only';
};

/**
 * Format currency for display (Indian format with ₹ symbol)
 * @param {number} amount - Amount to format
 * @returns {string} - Formatted currency string
 */
export const formatIndianCurrency = (amount) => {
    if (!amount || isNaN(amount)) return '₹0.00';

    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
};

/**
 * Generate UPI payment string
 * @param {Object} params - UPI parameters
 * @param {string} params.upiId - UPI ID of the merchant
 * @param {string} params.name - Merchant name
 * @param {number} params.amount - Transaction amount
 * @param {string} params.transactionNote - Transaction note/reference
 * @returns {string} - UPI payment URL
 */
export const generateUPIString = ({ upiId, name, amount, transactionNote }) => {
    if (!upiId) return null;

    const params = new URLSearchParams({
        pa: upiId, // Payee address (UPI ID)
        pn: name || 'Merchant', // Payee name
        am: amount.toFixed(2), // Amount
        cu: 'INR', // Currency
        tn: transactionNote || 'Invoice Payment' // Transaction note
    });

    return `upi://pay?${params.toString()}`;
};

export default {
    numberToWords,
    formatIndianCurrency,
    generateUPIString
};
