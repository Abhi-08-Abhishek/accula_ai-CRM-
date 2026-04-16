'use client';

import { useState, useEffect } from 'react';
import {
    Clock, CheckCircle2, XCircle, AlertCircle,
    ChevronRight, Loader2, ArrowRight, MessageSquare
} from 'lucide-react';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

interface Bill {
    id: string;
    referenceNumber: string;
    date: string;
    totalAmount: number;
    status: string;
    description?: string;
}

export function VendorAwaitingBillsWidget({ isDark }: { isDark: boolean }) {
    const [bills, setBills] = useState<Bill[]>([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState<string | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [batchProcessing, setBatchProcessing] = useState(false);
    const { toast } = useToast();

    // Dispute Modal State
    const [disputeModalOpen, setDisputeModalOpen] = useState(false);
    const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
    const [disputeReason, setDisputeReason] = useState('');

    useEffect(() => {
        fetchAwaitingBills();
    }, []);

    const fetchAwaitingBills = async () => {
        try {
            const response = await vendorPortalDataApi.getAwaitingBills();
            setBills(response.data.bills || []);
        } catch (err) {
            console.error('Failed to fetch awaiting bills', err);
        } finally {
            setLoading(false);
        }
    };

    const handleAcknowledge = async (id: string) => {
        setProcessing(id);
        try {
            await vendorPortalDataApi.acknowledgeBill(id);
            toast({
                title: 'Success',
                description: 'Bill acknowledged and approved for payment.',
            });
            setBills(prev => prev.filter(b => b.id !== id));
            setSelectedIds(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to acknowledge bill',
                variant: 'destructive',
            });
        } finally {
            setProcessing(null);
        }
    };

    const handleBatchAcknowledge = async () => {
        if (selectedIds.size === 0) return;

        setBatchProcessing(true);
        try {
            const ids = Array.from(selectedIds);
            await vendorPortalDataApi.batchAcknowledgeBills(ids);
            toast({
                title: 'Batch Success',
                description: `${ids.length} bills acknowledged and approved.`,
            });
            setBills(prev => prev.filter(b => !selectedIds.has(b.id)));
            setSelectedIds(new Set());
        } catch (err: any) {
            toast({
                title: 'Batch Error',
                description: err.response?.data?.message || 'Failed to acknowledge bills',
                variant: 'destructive',
            });
        } finally {
            setBatchProcessing(false);
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleSelectAll = () => {
        if (selectedIds.size === bills.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(bills.map(b => b.id)));
        }
    };

    const handleDisputeSubmit = async () => {
        if (!selectedBill || !disputeReason) return;

        setProcessing(selectedBill.id);
        try {
            await vendorPortalDataApi.disputeBill(selectedBill.id, disputeReason);
            toast({
                title: 'Dispute Raised',
                description: 'The bill has been marked as disputed. Admin will be notified.',
            });
            setBills(prev => prev.filter(b => b.id !== selectedBill.id));
            setDisputeModalOpen(false);
            setDisputeReason('');
            setSelectedBill(null);
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to raise dispute',
                variant: 'destructive',
            });
        } finally {
            setProcessing(null);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount);
    };

    if (loading) return (
        <div className={cn(
            "p-6 rounded-xl border flex items-center justify-center min-h-[200px]",
            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
        )}>
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
    );

    if (bills.length === 0) return null;

    return (
        <div className={cn(
            "p-5 rounded-xl border overflow-hidden",
            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
        )}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className={cn(
                        "p-2 rounded-lg",
                        isDark ? 'bg-amber-500/20' : 'bg-amber-100'
                    )}>
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                    </div>
                    <div>
                        <h3 className={cn("font-semibold leading-none", isDark ? 'text-white' : 'text-gray-900')}>
                            Actions Required
                        </h3>
                        <p className={cn("text-xs mt-1", isDark ? 'text-gray-500' : 'text-gray-400')}>
                            {bills.length} bills awaiting your acknowledgement
                        </p>
                    </div>
                </div>
                {selectedIds.size > 0 ? (
                    <div className="flex items-center gap-2">
                        <span className={cn("text-xs font-medium mr-2", isDark ? 'text-gray-400' : 'text-gray-500')}>
                            {selectedIds.size} selected
                        </span>
                        <Button
                            size="sm"
                            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                            onClick={handleBatchAcknowledge}
                            disabled={batchProcessing}
                        >
                            {batchProcessing ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                            Approve Selected
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs px-2"
                            onClick={() => setSelectedIds(new Set())}
                        >
                            <XCircle className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                ) : (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs gap-1 text-emerald-600"
                        onClick={toggleSelectAll}
                    >
                        Select All <ChevronRight className="w-3 h-3" />
                    </Button>
                )}
            </div>

            <div className="space-y-3">
                {bills.map((bill) => (
                    <div
                        key={bill.id}
                        className={cn(
                            "group p-4 rounded-xl border transition-all flex items-start gap-4",
                            isDark
                                ? 'bg-[#1a1d21] border-[#2d3136] hover:border-amber-500/30'
                                : 'bg-gray-50 border-gray-100 hover:border-amber-500/30',
                            selectedIds.has(bill.id) ? (isDark ? 'border-amber-500/50 bg-[#1a1d21]' : 'border-amber-500/50 bg-amber-50') : ''
                        )}
                    >
                        <div className="pt-1">
                            <input
                                type="checkbox"
                                checked={selectedIds.has(bill.id)}
                                onChange={() => toggleSelect(bill.id)}
                                className={cn(
                                    "w-4 h-4 rounded border cursor-pointer",
                                    isDark ? 'border-[#3d4148] bg-[#232629]' : 'border-gray-300'
                                )}
                            />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-start justify-between">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className={cn("text-sm font-bold tracking-tight", isDark ? 'text-white' : 'text-gray-900')}>
                                            {bill.referenceNumber}
                                        </span>
                                        <span className={cn(
                                            "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border",
                                            isDark ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' : 'bg-amber-50 text-amber-600 border-amber-100'
                                        )}>
                                            Action Required
                                        </span>
                                    </div>
                                    <p className={cn("text-[11px] font-medium leading-none mt-1", isDark ? 'text-gray-500' : 'text-gray-400')}>
                                        {new Date(bill.date).toLocaleDateString('en-IN', {
                                            day: 'numeric', month: 'short', year: 'numeric'
                                        })}
                                        {bill.description && ` • ${bill.description}`}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className={cn("text-xl font-extrabold tracking-tighter", isDark ? 'text-white' : 'text-gray-900')}>
                                        {formatCurrency(bill.totalAmount)}
                                    </p>
                                </div>
                            </div>

                            <div className="mt-4 flex items-center gap-2">
                                <Button
                                    size="sm"
                                    className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-2 flex-1"
                                    onClick={() => handleAcknowledge(bill.id)}
                                    disabled={processing === bill.id}
                                >
                                    {processing === bill.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                                    Approve Bill
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className={cn(
                                        "h-8 text-xs gap-2 flex-1",
                                        isDark ? 'border-[#2d3136] text-gray-400 hover:text-red-400' : 'border-gray-200 text-gray-500 hover:text-red-600'
                                    )}
                                    onClick={() => {
                                        setSelectedBill(bill);
                                        setDisputeModalOpen(true);
                                    }}
                                    disabled={processing === bill.id}
                                >
                                    <XCircle className="w-3 h-3" />
                                    Dispute
                                </Button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Dispute Dialog */}
            <Dialog open={disputeModalOpen} onOpenChange={setDisputeModalOpen}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}>
                    <DialogHeader>
                        <DialogTitle>Dispute Bill {selectedBill?.referenceNumber}</DialogTitle>
                        <DialogDescription className={isDark ? 'text-gray-400' : ''}>
                            Please provide a reason why you are disputing this bill. The company admin will review your request.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <Textarea
                            placeholder="Reason for dispute (e.g., incorrect tax, wrong quantity, pricing mismatch)..."
                            value={disputeReason}
                            onChange={(e) => setDisputeReason(e.target.value)}
                            className={cn(
                                "min-h-[100px]",
                                isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : ''
                            )}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setDisputeModalOpen(false)}>Cancel</Button>
                        <Button
                            variant="destructive"
                            onClick={handleDisputeSubmit}
                            disabled={!disputeReason || processing === selectedBill?.id}
                        >
                            {processing === selectedBill?.id && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Raise Dispute
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
