'use client';

import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select";
import { FileText, Building2, Send, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { useAppDispatch } from '@/store/hooks';
import { sendInvoice } from '@/store/slices/invoiceSlice';

interface ShareInvoiceModalProps {
    invoice: any;
    open: boolean;
    onOpenChange?: (open: boolean) => void;
    onClose: () => void;
    isDark: boolean;
}

export function ShareInvoiceModal({ invoice, open, onOpenChange, onClose, isDark }: ShareInvoiceModalProps) {
    const { toast } = useToast();
    const dispatch = useAppDispatch();

    const [sendingEmail, setSendingEmail] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState<'modern' | 'classic'>('modern');
    const [selectedChannel, setSelectedChannel] = useState<'email' | 'whatsapp' | 'both'>('both');

    if (!invoice) return null;

    const handleSend = async () => {
        setSendingEmail(true);
        try {
            await dispatch(sendInvoice({
                id: invoice.id,
                channels: selectedChannel,
                template: selectedTemplate
            })).unwrap();

            const channelLabel = selectedChannel === 'both' ? 'Email and WhatsApp' : selectedChannel.charAt(0).toUpperCase() + selectedChannel.slice(1);
            toast({ title: 'Success', description: `Invoice sent via ${channelLabel} successfully` });
            onClose();
        } catch (err: any) {
            toast({ title: 'Error', description: err || 'Failed to send invoice', variant: 'destructive' });
        } finally {
            setSendingEmail(false);
        }
    };

    const customer = invoice.customer || {};

    return (
        <Dialog open={open} onOpenChange={onOpenChange || onClose}>
            <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}>
                <DialogHeader>
                    <DialogTitle>Share Invoice</DialogTitle>
                    <DialogDescription>Choose how you want to send this invoice to the customer.</DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 py-4">
                    <div className="space-y-3">
                        <Label className="text-sm font-semibold">Select Template Style</Label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => setSelectedTemplate('modern')}
                                className={cn(
                                    "flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all",
                                    selectedTemplate === 'modern'
                                        ? "border-blue-500 bg-blue-500/10"
                                        : "border-transparent bg-gray-100 dark:bg-[#2d3136] opacity-60 hover:opacity-100"
                                )}
                            >
                                <FileText className={cn("w-8 h-8", selectedTemplate === 'modern' ? "text-blue-500" : "text-gray-400")} />
                                <span className="text-xs font-medium">Modern Style</span>
                            </button>
                            <button
                                onClick={() => setSelectedTemplate('classic')}
                                className={cn(
                                    "flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all",
                                    selectedTemplate === 'classic'
                                        ? "border-blue-500 bg-blue-500/10"
                                        : "border-transparent bg-gray-100 dark:bg-[#2d3136] opacity-60 hover:opacity-100"
                                )}
                            >
                                <Building2 className={cn("w-8 h-8", selectedTemplate === 'classic' ? "text-blue-500" : "text-gray-400")} />
                                <span className="text-xs font-medium">Classic Style</span>
                            </button>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <Label className="text-sm font-semibold">Share Via</Label>
                        <Select value={selectedChannel} onValueChange={(v: any) => setSelectedChannel(v)}>
                            <SelectTrigger className={cn(isDark ? 'bg-[#2d3136] border-[#3d4148]' : '')}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="both">Email & WhatsApp (Recommended)</SelectItem>
                                <SelectItem value="email">Email Only</SelectItem>
                                <SelectItem value="whatsapp">WhatsApp Only</SelectItem>
                            </SelectContent>
                        </Select>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 italic">
                            Invoice will be sent to {customer?.email || 'customer@email.com'} {customer?.phone ? `and ${customer.phone}` : ''}
                        </p>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSend} disabled={sendingEmail} className="bg-blue-600 hover:bg-blue-700 min-w-[120px]">
                        {sendingEmail ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                        {sendingEmail ? 'Sending...' : 'Send Now'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
