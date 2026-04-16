/**
 * Currency Selector Component
 * Dropdown for selecting currency in invoices, estimates, and other financial forms
 */

import React from 'react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export interface Currency {
    code: string;
    symbol: string;
    name: string;
    locale: string;
}

export const SUPPORTED_CURRENCIES: Currency[] = [
    { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
    { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
    { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE' },
    { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
    { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', locale: 'ar-AE' },
    { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG' },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU' },
    { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA' },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP' },
    { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', locale: 'zh-CN' },
];

interface CurrencySelectorProps {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    className?: string;
}

export function CurrencySelector({
    value,
    onChange,
    disabled = false,
    className = '',
}: CurrencySelectorProps) {
    const selectedCurrency = SUPPORTED_CURRENCIES.find((c) => c.code === value);

    return (
        <Select value={value} onValueChange={onChange} disabled={disabled}>
            <SelectTrigger className={`w-[180px] ${className}`}>
                <SelectValue>
                    {selectedCurrency ? (
                        <span className="flex items-center gap-2">
                            <span className="font-semibold">{selectedCurrency.symbol}</span>
                            <span>{selectedCurrency.code}</span>
                        </span>
                    ) : (
                        'Select currency'
                    )}
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                {SUPPORTED_CURRENCIES.map((currency) => (
                    <SelectItem key={currency.code} value={currency.code}>
                        <div className="flex items-center justify-between w-full gap-3">
                            <span className="font-semibold text-lg">{currency.symbol}</span>
                            <span className="font-medium">{currency.code}</span>
                            <span className="text-sm text-muted-foreground">
                                {currency.name}
                            </span>
                        </div>
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/**
 * Get currency symbol by code
 */
export function getCurrencySymbol(code: string): string {
    const currency = SUPPORTED_CURRENCIES.find((c) => c.code === code);
    return currency?.symbol || code;
}

/**
 * Format amount with currency
 */
export function formatCurrency(amount: number, currencyCode: string): string {
    const currency = SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode);

    if (!currency) {
        return `${currencyCode} ${amount.toLocaleString()}`;
    }

    try {
        return new Intl.NumberFormat(currency.locale, {
            style: 'currency',
            currency: currency.code,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(amount);
    } catch (error) {
        return `${currency.symbol}${amount.toLocaleString()}`;
    }
}
