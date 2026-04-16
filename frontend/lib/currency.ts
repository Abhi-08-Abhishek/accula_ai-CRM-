// Currency utility for multi-currency support

// Supported currencies with symbols and formatting
export const CURRENCIES = {
    INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', decimals: 2 },
    USD: { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2 },
    EUR: { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE', decimals: 2 },
    GBP: { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', decimals: 2 },
    AED: { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', locale: 'ar-AE', decimals: 2 },
    SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', decimals: 2 },
    AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', decimals: 2 },
    CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA', decimals: 2 },
    JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 0 },
    CNY: { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', locale: 'zh-CN', decimals: 2 },
};

export type CurrencyCode = keyof typeof CURRENCIES;

// Format amount with currency
export const formatCurrency = (amount: number, currencyCode: CurrencyCode = 'INR'): string => {
    const currency = CURRENCIES[currencyCode] || CURRENCIES.INR;
    return new Intl.NumberFormat(currency.locale, {
        style: 'currency',
        currency: currency.code,
        minimumFractionDigits: currency.decimals,
        maximumFractionDigits: currency.decimals,
    }).format(amount || 0);
};

// Format amount with just symbol (shorter)
export const formatWithSymbol = (amount: number, currencyCode: CurrencyCode = 'INR'): string => {
    const currency = CURRENCIES[currencyCode] || CURRENCIES.INR;
    const formatted = (amount || 0).toLocaleString(currency.locale, {
        minimumFractionDigits: currency.decimals,
        maximumFractionDigits: currency.decimals,
    });
    return `${currency.symbol}${formatted}`;
};

// Get currency list for dropdowns
export const getCurrencyList = () => {
    return Object.values(CURRENCIES).map(c => ({
        code: c.code,
        name: c.name,
        symbol: c.symbol,
        label: `${c.code} - ${c.name}`,
    }));
};

// Calculate base amount from foreign currency
export const toBaseCurrency = (amount: number, exchangeRate: number): number => {
    return amount * exchangeRate;
};

// Calculate foreign amount from base currency
export const fromBaseCurrency = (baseAmount: number, exchangeRate: number): number => {
    if (exchangeRate === 0) return 0;
    return baseAmount / exchangeRate;
};

// Format amount in compact notation (Indian: L for Lakhs, Cr for Crores)
export const formatCompact = (value: number, currencyCode: CurrencyCode = 'INR'): string => {
    const absValue = Math.abs(value || 0);
    const currency = CURRENCIES[currencyCode] || CURRENCIES.INR;

    if (currencyCode === 'INR') {
        if (absValue >= 10000000) return `${currency.symbol}${(value / 10000000).toFixed(2)} Cr`;
        if (absValue >= 100000) return `${currency.symbol}${(value / 100000).toFixed(2)} L`;
        if (absValue >= 1000) return `${currency.symbol}${(value / 1000).toFixed(1)}K`;
        return formatWithSymbol(value, currencyCode);
    }

    // For other currencies, use standard compact notation
    if (absValue >= 1000000000) return `${currency.symbol}${(value / 1000000000).toFixed(2)}B`;
    if (absValue >= 1000000) return `${currency.symbol}${(value / 1000000).toFixed(2)}M`;
    if (absValue >= 1000) return `${currency.symbol}${(value / 1000).toFixed(1)}K`;
    return formatWithSymbol(value, currencyCode);
};

// Simple INR format (for quick use without Intl)
export const formatINR = (amount: number): string => {
    return `₹${(amount || 0).toLocaleString('en-IN')}`;
};
