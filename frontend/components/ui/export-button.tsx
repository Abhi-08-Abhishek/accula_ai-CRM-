'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { exportToPDF, exportToCSV, ExportColumn } from '@/lib/export-utils';

interface ExportButtonProps {
    title: string;
    filename: string;
    columns: ExportColumn[];
    data: any[];
    subtitle?: string;
    companyName?: string;
    dateRange?: string;
    isDark?: boolean;
    size?: 'sm' | 'default' | 'lg';
    variant?: 'default' | 'outline' | 'ghost';
    disabled?: boolean;
    onExport?: (format: 'pdf' | 'excel') => Promise<void>;
}

export default function ExportButton({
    title,
    filename,
    columns,
    data,
    subtitle,
    companyName,
    dateRange,
    isDark,
    size = 'sm',
    variant = 'outline',
    disabled = false,
    onExport,
}: ExportButtonProps) {
    const { toast } = useToast();
    const [exporting, setExporting] = useState<'pdf' | 'excel' | 'csv' | null>(null);

    const handleExport = async (format: 'pdf' | 'excel' | 'csv') => {
        if (!data || data.length === 0) {
            toast({ title: 'No data', description: 'Nothing to export', variant: 'destructive' });
            return;
        }

        setExporting(format);
        try {
            // Priority 1: Backend Export (SaaS Production Ready)
            if (onExport && (format === 'pdf' || format === 'excel')) {
                await onExport(format);
                return;
            }

            // Priority 2: Client-side Fallback
            const options = {
                title,
                subtitle,
                filename: `${filename}_${new Date().toISOString().split('T')[0]}`,
                columns,
                data,
                companyName,
                dateRange,
            };

            if (format === 'pdf') {
                await exportToPDF(options);
                toast({ title: 'Downloaded', description: 'PDF report saved' });
            } else {
                exportToCSV(options);
                toast({ title: 'Downloaded', description: 'CSV file saved' });
            }
        } catch (err) {
            console.error('Export error:', err);
            toast({ title: 'Export failed', description: 'Could not generate file', variant: 'destructive' });
        } finally {
            setExporting(null);
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant={variant}
                    size={size}
                    disabled={disabled || exporting !== null}
                    className={cn(isDark ? 'border-[#3d4148]' : '')}
                >
                    {exporting ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                        <Download className="w-4 h-4 mr-1.5" />
                    )}
                    Export
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn(isDark ? 'bg-[#232629] border-[#2d3136]' : '')}>
                <DropdownMenuItem
                    onClick={() => handleExport('pdf')}
                    className={cn('cursor-pointer', isDark ? 'focus:bg-[#2d3136]' : '')}
                >
                    <FileText className="w-4 h-4 mr-2 text-red-500" />
                    Export as PDF
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => handleExport(onExport ? 'excel' : 'csv')}
                    className={cn('cursor-pointer', isDark ? 'focus:bg-[#2d3136]' : '')}
                >
                    <FileSpreadsheet className="w-4 h-4 mr-2 text-emerald-500" />
                    {onExport ? "Export as Excel (.xlsx)" : "Export as CSV"}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
