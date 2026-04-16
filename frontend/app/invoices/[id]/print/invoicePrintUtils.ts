'use client';

/* ═══════════════════════════════════════════════════════════
 *  Invoice Print Utilities — Single source of truth
 *  No duplicates: pagination, formatting, HSN, amount-in-words
 * ═══════════════════════════════════════════════════════════ */

// ── Types ──
export interface PrintItem {
    title?: string;
    description?: string;
    hsnCode?: string;
    hsn?: string;
    quantity?: number;
    unit?: string;
    rate?: number;
    discount?: number;
    gstRate?: number;
    taxRate?: number;
}

export interface HSNRow {
    hsn: string;
    taxRate: number;
    qty: number;
    unit: string;
    taxable: number;
    cgst: number;
    sgst: number;
    igst: number;
    totalTax: number;
}

export interface ItemPage {
    pageNumber: number;
    totalPages: number;
    items: PrintItem[];
    pageSubtotal: number;
    isLastPage: boolean;
    startIndex: number; // global S.No offset
}

// ── Constants ──
export const ITEMS_PER_PAGE = 10;

// ── Pagination ──
export function paginateItems(items: PrintItem[], perPage = ITEMS_PER_PAGE): ItemPage[] {
    if (items.length === 0) {
        return [{
            pageNumber: 1, totalPages: 1, items: [],
            pageSubtotal: 0, isLastPage: true, startIndex: 0,
        }];
    }

    const pages: ItemPage[] = [];
    const totalPages = Math.ceil(items.length / perPage);

    for (let p = 0; p < totalPages; p++) {
        const start = p * perPage;
        const pageItems = items.slice(start, start + perPage);
        const pageSubtotal = pageItems.reduce((sum, it) => {
            const line = (it.rate || 0) * (it.quantity || 0);
            return sum + line - Number(it.discount || 0);
        }, 0);

        pages.push({
            pageNumber: p + 1,
            totalPages,
            items: pageItems,
            pageSubtotal,
            isLastPage: p === totalPages - 1,
            startIndex: start,
        });
    }

    return pages;
}

// ── HSN Aggregation ──
export function aggregateHSN(items: PrintItem[]): HSNRow[] {
    const map = new Map<string, HSNRow>();

    items.forEach((it) => {
        const hsn = it.hsnCode || it.hsn || '-';
        const rate = it.gstRate ?? it.taxRate ?? 0;
        const qty = it.quantity || 0;
        const unit = it.unit || 'Nos';
        const lineTotal = (it.rate || 0) * qty;
        const discount = Number(it.discount || 0);
        const taxable = lineTotal - discount;
        const gstAmt = (taxable * rate) / 100;
        const key = hsn + '_' + rate;

        const existing = map.get(key);
        if (existing) {
            existing.qty += qty;
            existing.taxable += taxable;
            existing.cgst += gstAmt / 2;
            existing.sgst += gstAmt / 2;
            existing.totalTax += gstAmt;
        } else {
            map.set(key, {
                hsn, taxRate: rate, qty, unit, taxable,
                cgst: gstAmt / 2, sgst: gstAmt / 2, igst: 0, totalTax: gstAmt,
            });
        }
    });

    return Array.from(map.values());
}

// ── Number to Words (Indian system) ──
const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

export function numberToWordsIndian(num: number): string {
    if (num === 0) return 'Zero';
    const intPart = Math.floor(Math.abs(num));
    const paise = Math.round((Math.abs(num) - intPart) * 100);

    const convert = (n: number): string => {
        if (n < 20) return ones[n];
        if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
        if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + convert(n % 100) : '');
        if (n < 100000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + convert(n % 1000) : '');
        if (n < 10000000) return convert(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + convert(n % 100000) : '');
        return convert(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + convert(n % 10000000) : '');
    };

    let result = 'Rupees ' + convert(intPart);
    if (paise > 0) result += ' and ' + convert(paise) + ' Paise';
    result += ' Only';
    return result;
}

// ── Formatting helpers ──
export const fmt = (v: number) =>
    new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);

export const fmtDate = (d: string | null | undefined) => {
    if (!d) return '';
    const dt = new Date(d);
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const fmtTime = (d: string | null | undefined) => {
    if (!d) return '';
    const dt = new Date(d);
    return dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

// ── Line calculations ──
export function calcLineAmount(it: PrintItem) {
    const lineTotal = (it.rate || 0) * (it.quantity || 0);
    const disc = Number(it.discount || 0);
    return lineTotal - disc;
}

export function hasAnyDiscount(items: PrintItem[]) {
    return items.some((x) => Number(x.discount || 0) > 0);
}

// ── Auto Terms & Conditions ──
export function getAutoTerms(company: any, invoice: any): string[] {
    const customNotes = invoice.notes ? invoice.notes.trim() : '';
    const companyTerms = company?.termsAndConditions ? company.termsAndConditions.trim() : '';

    if (customNotes) return customNotes.split('\n').filter(Boolean);
    if (companyTerms) return companyTerms.split('\n').filter(Boolean);

    const city = company?.city || '';
    const state = (company?.state || company?.placeOfSupply || '').toLowerCase();

    return [
        '1.Goods once sold will not be taken back or exchanged.',
        '2.Interest 18% p.a. will be charged if payment is not made within the due.',
        `3.All disputes are subject to ${city || state || 'local'} jurisdiction only.`
    ];
}

// ── UPI QR URL builder ──
export function buildUpiQrUrl(company: any, invoice: any): string | null {
    if (!company?.upiId && invoice.totalAmount && Number(invoice.totalAmount) > 0) return null;
    const upiString = `upi://pay?pa=${company.upiId}&pn=${encodeURIComponent(company.name || 'Company')}&am=${invoice.totalAmount}&cu=INR&tn=${encodeURIComponent(`Invoice ${invoice.invoiceNumber || ''}`)}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiString)}`;
}

// if (invoice.company?.upiId && invoice.totalAmount && Number(invoice.totalAmount)