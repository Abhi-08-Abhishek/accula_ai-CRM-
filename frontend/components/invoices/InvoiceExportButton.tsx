'use client';

import React, { useState } from 'react';
import { useTheme } from '@/contexts/theme-context';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { exportInvoicesToExcel, exportInvoicesToCSV, exportDetailedInvoiceReport } from '@/lib/exportUtils';

interface ExportButtonProps {
    invoices: any[];
    selectedInvoices?: Set<string>;
    className?: string;
}

export function InvoiceExportButton({ invoices, selectedInvoices, className }: ExportButtonProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();
    const [exporting, setExporting] = useState(false);

    const invoicesToExport = selectedInvoices && selectedInvoices.size > 0
        ? invoices.filter(inv => selectedInvoices.has(inv.id))
        : invoices;

    const handleExport = async (format: 'excel' | 'csv' | 'detailed') => {
        if (invoicesToExport.length === 0) {
            toast({
                title: 'No invoices to export',
                description: 'Please select at least one invoice',
                variant: 'destructive'
            });
            return;
        }

        try {
            setExporting(true);

            switch (format) {
                case 'excel':
                    exportInvoicesToExcel(invoicesToExport, 'invoices');
                    break;
                case 'csv':
                    exportInvoicesToCSV(invoicesToExport, 'invoices');
                    break;
                case 'detailed':
                    exportDetailedInvoiceReport(invoicesToExport, 'invoice_report');
                    break;
            }

            toast({
                title: 'Export successful',
                description: `Exported ${invoicesToExport.length} invoice(s) to ${format.toUpperCase()}`
            });
        } catch (error: any) {
            toast({
                title: 'Export failed',
                description: error.message || 'Failed to export invoices',
                variant: 'destructive'
            });
        } finally {
            setExporting(false);
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={exporting}
                    className={cn(className, isDark ? 'border-[#3d4148]' : '')}
                >
                    {exporting ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                        <Download className="h-4 w-4 mr-2" />
                    )}
                    Export
                    {selectedInvoices && selectedInvoices.size > 0 && (
                        <span className="ml-1 text-xs">({selectedInvoices.size})</span>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                <DropdownMenuItem
                    onClick={() => handleExport('excel')}
                    className={isDark ? 'hover:bg-[#2d3136]' : ''}
                >
                    <FileSpreadsheet className="h-4 w-4 mr-2 text-green-600" />
                    Export to Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => handleExport('csv')}
                    className={isDark ? 'hover:bg-[#2d3136]' : ''}
                >
                    <FileText className="h-4 w-4 mr-2 text-blue-600" />
                    Export to CSV
                </DropdownMenuItem>
                <DropdownMenuSeparator className={isDark ? 'bg-[#3d4148]' : ''} />
                <DropdownMenuItem
                    onClick={() => handleExport('detailed')}
                    className={isDark ? 'hover:bg-[#2d3136]' : ''}
                >
                    <FileSpreadsheet className="h-4 w-4 mr-2 text-purple-600" />
                    Detailed Report (with items)
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
