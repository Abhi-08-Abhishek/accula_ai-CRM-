'use client';

import React, { useState } from 'react';
import { useTheme } from '@/contexts/theme-context';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, Send, Eye, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { downloadInvoice, sendInvoice } from '@/store/slices/invoiceSlice';
import { useAppDispatch } from '@/store/hooks';

interface InvoicePreviewModalProps {
    invoice: {
        id: string;
        invoiceNumber: string;
        pdfUrl?: string;
    } | null;
    open: boolean;
    onClose: () => void;
}

export function InvoicePreviewModal({ invoice, open, onClose }: InvoicePreviewModalProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();
    const dispatch = useAppDispatch();

    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [pdfLoaded, setPdfLoaded] = useState(false);

    if (!invoice) return null;

    const handleDownload = async () => {
        try {
            setLoading(true);
            await dispatch(downloadInvoice(invoice.id)).unwrap();
            toast({ title: 'Success', description: 'Invoice downloaded successfully' });
        } catch (error: any) {
            toast({ title: 'Error', description: error || 'Failed to download', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleSend = async () => {
        try {
            setSending(true);
            await dispatch(sendInvoice({ id: invoice.id })).unwrap();
            toast({ title: 'Success', description: 'Invoice sent successfully' });
        } catch (error: any) {
            toast({ title: 'Error', description: error || 'Failed to send', variant: 'destructive' });
        } finally {
            setSending(false);
        }
    };

    const pdfViewerUrl = invoice.pdfUrl
        ? invoice.pdfUrl
        : `/api/invoices/${invoice.id}/pdf`;

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className={cn(
                "max-w-4xl h-[90vh] p-0 gap-0",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                {/* Header */}
                <DialogHeader className={cn(
                    "px-6 py-4 border-b flex flex-row items-center justify-between space-y-0",
                    isDark ? 'border-[#2d3136]' : 'border-gray-200'
                )}>
                    <DialogTitle className={cn(
                        "text-lg font-semibold",
                        isDark ? 'text-white' : 'text-gray-900'
                    )}>
                        Invoice Preview - {invoice.invoiceNumber}
                    </DialogTitle>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleDownload}
                            disabled={loading}
                            className={isDark ? 'border-[#3d4148]' : ''}
                        >
                            {loading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <Download className="h-4 w-4" />
                            )}
                            <span className="ml-2">Download</span>
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSend}
                            disabled={sending}
                            className={isDark ? 'border-[#3d4148]' : ''}
                        >
                            {sending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <Send className="h-4 w-4" />
                            )}
                            <span className="ml-2">Send</span>
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onClose}
                            className={isDark ? 'hover:bg-[#2d3136]' : ''}
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </DialogHeader>

                {/* PDF Viewer */}
                <div className="flex-1 relative overflow-hidden">
                    {!pdfLoaded && (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div className="text-center">
                                <Loader2 className={cn(
                                    "h-8 w-8 animate-spin mx-auto mb-2",
                                    isDark ? 'text-gray-400' : 'text-gray-600'
                                )} />
                                <p className={cn("text-sm", isDark ? 'text-gray-400' : 'text-gray-600')}>
                                    Loading invoice...
                                </p>
                            </div>
                        </div>
                    )}
                    <iframe
                        src={pdfViewerUrl}
                        className="w-full h-full border-0"
                        title={`Invoice ${invoice.invoiceNumber}`}
                        onLoad={() => setPdfLoaded(true)}
                    />
                </div>

                {/* Footer */}
                <div className={cn(
                    "px-6 py-3 border-t flex items-center justify-between",
                    isDark ? 'border-[#2d3136] bg-[#1a1d21]' : 'border-gray-200 bg-gray-50'
                )}>
                    <div className="flex items-center gap-2">
                        <Eye className={cn("h-4 w-4", isDark ? 'text-gray-500' : 'text-gray-400')} />
                        <p className={cn("text-xs", isDark ? 'text-gray-500' : 'text-gray-600')}>
                            Preview mode - Download to save locally
                        </p>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onClose}
                        className={isDark ? 'border-[#3d4148]' : ''}
                    >
                        Close
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
