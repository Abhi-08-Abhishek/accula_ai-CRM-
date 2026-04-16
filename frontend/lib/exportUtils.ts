/**
 * Invoice Export Utility
 * Export invoices to Excel (XLSX) and CSV formats
 */

import * as XLSX from 'xlsx';
import { format } from 'date-fns';

interface Invoice {
    id: string;
    invoiceNumber: string;
    customer?: { name: string; email?: string; phone?: string };
    issueDate: string;
    dueDate?: string;
    totalAmount: number;
    paidAmount?: number;
    status: string;
    items?: any[];
}

/**
 * Export invoices to Excel format
 */
export const exportInvoicesToExcel = (invoices: Invoice[], filename: string = 'invoices') => {
    // Prepare data for Excel
    const data = invoices.map((invoice) => ({
        'Invoice Number': invoice.invoiceNumber || '',
        'Customer Name': invoice.customer?.name || '',
        'Customer Email': invoice.customer?.email || '',
        'Customer Phone': invoice.customer?.phone || '',
        'Issue Date': invoice.issueDate ? format(new Date(invoice.issueDate), 'dd/MM/yyyy') : '',
        'Due Date': invoice.dueDate ? format(new Date(invoice.dueDate), 'dd/MM/yyyy') : '',
        'Total Amount': invoice.totalAmount || 0,
        'Paid Amount': invoice.paidAmount || 0,
        'Balance': (invoice.totalAmount || 0) - (invoice.paidAmount || 0),
        'Status': invoice.status || '',
        'Items Count': invoice.items?.length || 0,
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // Set column widths
    const colWidths = [
        { wch: 15 }, // Invoice Number
        { wch: 25 }, // Customer Name
        { wch: 30 }, // Customer Email
        { wch: 15 }, // Customer Phone
        { wch: 12 }, // Issue Date
        { wch: 12 }, // Due Date
        { wch: 15 }, // Total Amount
        { wch: 15 }, // Paid Amount
        { wch: 15 }, // Balance
        { wch: 12 }, // Status
        { wch: 12 }, // Items Count
    ];
    ws['!cols'] = colWidths;

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Invoices');

    // Generate Excel file and trigger download
    XLSX.writeFile(wb, `${filename}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
};

/**
 * Export invoices to CSV format
 */
export const exportInvoicesToCSV = (invoices: Invoice[], filename: string = 'invoices') => {
    // Prepare data for CSV
    const data = invoices.map((invoice) => ({
        'Invoice Number': invoice.invoiceNumber || '',
        'Customer Name': invoice.customer?.name || '',
        'Customer Email': invoice.customer?.email || '',
        'Customer Phone': invoice.customer?.phone || '',
        'Issue Date': invoice.issueDate ? format(new Date(invoice.issueDate), 'dd/MM/yyyy') : '',
        'Due Date': invoice.dueDate ? format(new Date(invoice.dueDate), 'dd/MM/yyyy') : '',
        'Total Amount': invoice.totalAmount || 0,
        'Paid Amount': invoice.paidAmount || 0,
        'Balance': (invoice.totalAmount || 0) - (invoice.paidAmount || 0),
        'Status': invoice.status || '',
        'Items Count': invoice.items?.length || 0,
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'Invoices');

    // Generate CSV file and trigger download
    XLSX.writeFile(wb, `${filename}_${format(new Date(), 'yyyy-MM-dd')}.csv`, { bookType: 'csv' });
};

/**
 * Export detailed invoice report with items
 */
export const exportDetailedInvoiceReport = (invoices: Invoice[], filename: string = 'invoice_report') => {
    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const summaryData = invoices.map((invoice) => ({
        'Invoice Number': invoice.invoiceNumber || '',
        'Customer': invoice.customer?.name || '',
        'Issue Date': invoice.issueDate ? format(new Date(invoice.issueDate), 'dd/MM/yyyy') : '',
        'Due Date': invoice.dueDate ? format(new Date(invoice.dueDate), 'dd/MM/yyyy') : '',
        'Total': invoice.totalAmount || 0,
        'Paid': invoice.paidAmount || 0,
        'Balance': (invoice.totalAmount || 0) - (invoice.paidAmount || 0),
        'Status': invoice.status || '',
    }));
    const summaryWs = XLSX.utils.json_to_sheet(summaryData);
    summaryWs['!cols'] = [
        { wch: 15 }, { wch: 25 }, { wch: 12 }, { wch: 12 },
        { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 12 }
    ];
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary');

    // Items Detail Sheet
    const itemsData: any[] = [];
    invoices.forEach((invoice) => {
        if (invoice.items && invoice.items.length > 0) {
            invoice.items.forEach((item: any) => {
                itemsData.push({
                    'Invoice Number': invoice.invoiceNumber || '',
                    'Customer': invoice.customer?.name || '',
                    'Item Description': item.title || item.description || '',
                    'Quantity': item.quantity || 0,
                    'Rate': item.rate || 0,
                    'Amount': (item.quantity || 0) * (item.rate || 0),
                    'GST %': item.gstRate || 0,
                });
            });
        }
    });

    if (itemsData.length > 0) {
        const itemsWs = XLSX.utils.json_to_sheet(itemsData);
        itemsWs['!cols'] = [
            { wch: 15 }, { wch: 25 }, { wch: 40 }, { wch: 10 },
            { wch: 12 }, { wch: 12 }, { wch: 8 }
        ];
        XLSX.utils.book_append_sheet(wb, itemsWs, 'Items Detail');
    }

    // Generate Excel file
    XLSX.writeFile(wb, `${filename}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
};

/**
 * Export selected invoices with custom fields
 */
export const exportCustomInvoices = (
    invoices: Invoice[],
    fields: string[],
    filename: string = 'custom_export'
) => {
    const data = invoices.map((invoice) => {
        const row: any = {};

        fields.forEach((field) => {
            switch (field) {
                case 'invoiceNumber':
                    row['Invoice Number'] = invoice.invoiceNumber || '';
                    break;
                case 'customerName':
                    row['Customer Name'] = invoice.customer?.name || '';
                    break;
                case 'customerEmail':
                    row['Customer Email'] = invoice.customer?.email || '';
                    break;
                case 'issueDate':
                    row['Issue Date'] = invoice.issueDate ? format(new Date(invoice.issueDate), 'dd/MM/yyyy') : '';
                    break;
                case 'dueDate':
                    row['Due Date'] = invoice.dueDate ? format(new Date(invoice.dueDate), 'dd/MM/yyyy') : '';
                    break;
                case 'totalAmount':
                    row['Total Amount'] = invoice.totalAmount || 0;
                    break;
                case 'paidAmount':
                    row['Paid Amount'] = invoice.paidAmount || 0;
                    break;
                case 'balance':
                    row['Balance'] = (invoice.totalAmount || 0) - (invoice.paidAmount || 0);
                    break;
                case 'status':
                    row['Status'] = invoice.status || '';
                    break;
            }
        });

        return row;
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'Export');

    XLSX.writeFile(wb, `${filename}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
};
