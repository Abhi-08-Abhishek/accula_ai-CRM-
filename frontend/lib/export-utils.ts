import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Export Utilities
 * Helper functions for downloading files and handling exports
 */

export interface ExportColumn {
    header: string;
    key: string;
}

interface ExportOptions {
    title: string;
    filename: string;
    columns: ExportColumn[];
    data: any[];
    subtitle?: string;
    companyName?: string;
    dateRange?: string;
}

/**
 * Download a blob as a file
 */
export const downloadBlob = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
};

/**
 * Export data to CSV
 */
export const exportToCSV = ({ filename, columns, data }: ExportOptions) => {
    // Create CSV header
    const headers = columns.map(col => `"${col.header}"`).join(',');

    // Create CSV rows
    const rows = data.map(row =>
        columns.map(col => {
            const value = row[col.key];
            // Handle values that might contain commas or quotes
            const stringValue = value === null || value === undefined ? '' : String(value);
            return `"${stringValue.replace(/"/g, '""')}"`;
        }).join(',')
    );

    const csvContent = [headers, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `${filename}.csv`);
};

/**
 * Export data to PDF
 */
export const exportToPDF = async ({
    title,
    filename,
    columns,
    data,
    subtitle,
    companyName,
    dateRange
}: ExportOptions) => {
    const doc = new jsPDF();

    // Header Section
    let yPos = 20;

    // Company Name (Top Left)
    if (companyName) {
        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(companyName, 14, yPos);
        yPos += 10;
    }

    // Title
    doc.setFontSize(18);
    doc.setTextColor(0);
    doc.text(title, 14, yPos);
    yPos += 8;

    // Subtitle
    if (subtitle) {
        doc.setFontSize(12);
        doc.setTextColor(80);
        doc.text(subtitle, 14, yPos);
        yPos += 6;
    }

    // Date Range
    if (dateRange) {
        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(`Period: ${dateRange}`, 14, yPos);
        yPos += 10;
    } else {
        yPos += 5;
    }

    // Table
    autoTable(doc, {
        startY: yPos,
        head: [columns.map(c => c.header)],
        body: data.map(row => columns.map(c => row[c.key])),
        theme: 'grid',
        headStyles: { fillColor: [66, 66, 66] },
        styles: { fontSize: 9 },
    });

    // Save
    doc.save(`${filename}.pdf`);
};

/**
 * Export invoices to Excel
 */
export const exportInvoicesToExcel = async (
    exportFn: (params?: any) => Promise<any>,
    params?: { status?: string; startDate?: string; endDate?: string; ids?: string }
) => {
    try {
        const response = await exportFn(params);
        const blob = new Blob([response.data], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        downloadBlob(blob, `invoices_${Date.now()}.xlsx`);
        return { success: true };
    } catch (error: any) {
        console.error('Export failed:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Export customers to Excel
 */
export const exportCustomersToExcel = async (exportFn: () => Promise<any>) => {
    try {
        const response = await exportFn();
        const blob = new Blob([response.data], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        downloadBlob(blob, `customers_${Date.now()}.xlsx`);
        return { success: true };
    } catch (error: any) {
        console.error('Export failed:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Export transactions to Excel
 */
export const exportTransactionsToExcel = async (
    exportFn: (params?: any) => Promise<any>,
    params?: { type?: string; startDate?: string; endDate?: string }
) => {
    try {
        const response = await exportFn(params);
        const blob = new Blob([response.data], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        downloadBlob(blob, `transactions_${Date.now()}.xlsx`);
        return { success: true };
    } catch (error: any) {
        console.error('Export failed:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Format file size for display
 */
export const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

/**
 * Report column definitions for Excel export
 */
export const reportColumns = {
    salesByCustomer: [
        { key: 'customerName', header: 'Customer Name' },
        { key: 'invoiceCount', header: 'Invoices' },
        { key: 'totalRevenue', header: 'Total Revenue' },
        { key: 'avgInvoiceValue', header: 'Avg Invoice Value' },
    ],
    salesByItem: [
        { key: 'itemName', header: 'Item Name' },
        { key: 'quantitySold', header: 'Qty Sold' },
        { key: 'totalRevenue', header: 'Total Revenue' },
        { key: 'avgPrice', header: 'Avg Price' },
    ],
    arAging: [
        { key: 'customerName', header: 'Customer' },
        { key: 'invoiceNumber', header: 'Invoice #' },
        { key: 'invoiceDate', header: 'Date' },
        { key: 'dueDate', header: 'Due Date' },
        { key: 'amount', header: 'Amount' },
        { key: 'balance', header: 'Balance' },
        { key: 'aging', header: 'Aging (Days)' },
    ],
    apAging: [
        { key: 'vendorName', header: 'Vendor' },
        { key: 'billNumber', header: 'Bill #' },
        { key: 'billDate', header: 'Date' },
        { key: 'dueDate', header: 'Due Date' },
        { key: 'amount', header: 'Amount' },
        { key: 'balance', header: 'Balance' },
        { key: 'aging', header: 'Aging (Days)' },
    ],
    customerBalance: [
        { key: 'customerName', header: 'Customer' },
        { key: 'invoiceTotal', header: 'Invoiced' },
        { key: 'paidAmount', header: 'Paid' },
        { key: 'balance', header: 'Balance' },
    ],
};
