'use client';

import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import {
    ArrowUpRight, ArrowDownRight, Check, X, Link2, FileText,
    Tag, Edit2, Save
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

interface Transaction {
    id: string;
    date: string | null;
    description: string;
    amount: number;
    type: 'credit' | 'debit';
    category: string | null;
    balance: number | null;
    source: string | null;
    gstApplicable?: boolean;
    gstAmount?: number;
    matchedInvoiceId?: string | null;
}

interface TransactionDrawerProps {
    transaction: Transaction | null;
    open: boolean;
    onClose: () => void;
    onUpdate?: (id: string, data: { category?: string }) => Promise<void>;
    categories?: string[];
    isDark?: boolean;
}

const CATEGORY_OPTIONS = [
    'Sales', 'Purchases', 'Salary', 'Utilities', 'Rent', 'Marketing',
    'Office Supplies', 'Travel', 'Insurance', 'Professional Fees',
    'Bank Charges', 'Interest', 'Tax Payment', 'Refund', 'Other'
];

export default function TransactionDrawer({
    transaction,
    open,
    onClose,
    onUpdate,
    categories = CATEGORY_OPTIONS,
    isDark
}: TransactionDrawerProps) {
    const { toast } = useToast();
    const [isEditing, setIsEditing] = useState(false);
    const [editedCategory, setEditedCategory] = useState(transaction?.category || '');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (transaction) {
            setEditedCategory(transaction.category || '');
            setIsEditing(false);
        }
    }, [transaction]);

    if (!transaction) return null;

    const isCredit = transaction.type === 'credit';
    const formattedDate = transaction.date
        ? format(new Date(transaction.date), 'EEEE, MMMM d, yyyy')
        : 'Date not available';

    const handleSave = async () => {
        if (!onUpdate) return;
        setSaving(true);
        try {
            await onUpdate(transaction.id, { category: editedCategory });
            toast({ title: 'Updated', description: 'Transaction category updated successfully' });
            setIsEditing(false);
        } catch (error: any) {
            toast({ title: 'Error', description: error?.message || 'Failed to update', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent
                className={cn(
                    "max-w-[500px] max-h-[90vh] overflow-y-auto",
                    isDark ? "bg-[#232629] border-[#2d3136]" : ""
                )}
            >
                <DialogHeader className="pb-4">
                    <div className="flex items-center gap-3">
                        <div className={cn(
                            "p-2.5 rounded-xl",
                            isCredit ? "bg-emerald-500/20" : "bg-red-500/20"
                        )}>
                            {isCredit
                                ? <ArrowUpRight className="w-5 h-5 text-emerald-500" />
                                : <ArrowDownRight className="w-5 h-5 text-red-500" />
                            }
                        </div>
                        <div className="flex-1">
                            <DialogTitle className={cn("text-lg", isDark ? "text-white" : "")}>
                                {isCredit ? 'Credit' : 'Debit'} Transaction
                            </DialogTitle>
                            <DialogDescription className={isDark ? "text-gray-400" : ""}>
                                {formattedDate}
                            </DialogDescription>
                        </div>
                        <Badge
                            variant="outline"
                            className={cn(
                                "text-lg font-semibold px-3 py-1",
                                isCredit
                                    ? "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                                    : "text-red-500 border-red-500/30 bg-red-500/10"
                            )}
                        >
                            {isCredit ? '+' : '-'}₹{Math.abs(transaction.amount).toLocaleString('en-IN')}
                        </Badge>
                    </div>
                </DialogHeader>

                <Separator className={isDark ? "bg-[#2d3136]" : ""} />

                <div className="py-4 space-y-5">
                    {/* Description */}
                    <div>
                        <Label className={cn("text-xs uppercase tracking-wide mb-2 block", isDark ? "text-gray-500" : "text-gray-400")}>
                            Description
                        </Label>
                        <p className={cn("text-sm", isDark ? "text-gray-300" : "text-gray-700")}>
                            {transaction.description || 'No description'}
                        </p>
                    </div>

                    {/* Category */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <Label className={cn("text-xs uppercase tracking-wide", isDark ? "text-gray-500" : "text-gray-400")}>
                                Category
                            </Label>
                            {!isEditing ? (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 text-xs"
                                    onClick={() => setIsEditing(true)}
                                >
                                    <Edit2 className="w-3 h-3 mr-1" /> Edit
                                </Button>
                            ) : (
                                <div className="flex gap-1">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 text-xs text-emerald-500"
                                        onClick={handleSave}
                                        disabled={saving}
                                    >
                                        <Save className="w-3 h-3 mr-1" /> {saving ? 'Saving...' : 'Save'}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 text-xs"
                                        onClick={() => { setIsEditing(false); setEditedCategory(transaction.category || ''); }}
                                    >
                                        <X className="w-3 h-3" />
                                    </Button>
                                </div>
                            )}
                        </div>
                        {isEditing ? (
                            <Select value={editedCategory} onValueChange={setEditedCategory}>
                                <SelectTrigger className={cn(isDark ? "bg-[#2d3136] border-[#3d4148]" : "")}>
                                    <SelectValue placeholder="Select category" />
                                </SelectTrigger>
                                <SelectContent className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                                    {categories.map((cat) => (
                                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        ) : (
                            <Badge variant="outline" className={cn("text-sm", isDark ? "border-[#3d4148]" : "")}>
                                <Tag className="w-3 h-3 mr-1.5" />
                                {transaction.category || 'Uncategorized'}
                            </Badge>
                        )}
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className={cn("p-3 rounded-lg", isDark ? "bg-[#2d3136]" : "bg-gray-50")}>
                            <Label className={cn("text-xs mb-1 block", isDark ? "text-gray-500" : "text-gray-400")}>
                                Balance After
                            </Label>
                            <p className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                {transaction.balance !== null ? `₹${transaction.balance.toLocaleString('en-IN')}` : 'N/A'}
                            </p>
                        </div>
                        <div className={cn("p-3 rounded-lg", isDark ? "bg-[#2d3136]" : "bg-gray-50")}>
                            <Label className={cn("text-xs mb-1 block", isDark ? "text-gray-500" : "text-gray-400")}>
                                Source
                            </Label>
                            <p className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                {transaction.source || 'Manual'}
                            </p>
                        </div>
                    </div>

                    {/* GST Info */}
                    {transaction.gstApplicable && (
                        <div className={cn("p-4 rounded-lg border", isDark ? "bg-[#2d3136] border-[#3d4148]" : "bg-blue-50 border-blue-200")}>
                            <div className="flex items-center gap-2 mb-2">
                                <FileText className={cn("w-4 h-4", isDark ? "text-blue-400" : "text-blue-600")} />
                                <span className={cn("text-sm font-medium", isDark ? "text-blue-400" : "text-blue-700")}>
                                    GST Applicable
                                </span>
                            </div>
                            <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>
                                GST Amount: ₹{(transaction.gstAmount || 0).toLocaleString('en-IN')}
                            </p>
                        </div>
                    )}

                    {/* Matched Invoice */}
                    {transaction.matchedInvoiceId && (
                        <div className={cn("p-4 rounded-lg border", isDark ? "bg-emerald-500/10 border-emerald-500/30" : "bg-emerald-50 border-emerald-200")}>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Link2 className="w-4 h-4 text-emerald-500" />
                                    <span className={cn("text-sm font-medium", isDark ? "text-emerald-400" : "text-emerald-700")}>
                                        Linked to Invoice
                                    </span>
                                </div>
                                <Button variant="ghost" size="sm" className="text-emerald-500">
                                    View Invoice
                                </Button>
                            </div>
                        </div>
                    )}
                </div>

                <Separator className={isDark ? "bg-[#2d3136]" : ""} />

                {/* Actions */}
                <div className="pt-3 flex gap-2">
                    <Button variant="outline" className={cn("flex-1", isDark ? "border-[#3d4148] hover:bg-[#2d3136]" : "")}>
                        <Link2 className="w-4 h-4 mr-2" /> Match Invoice
                    </Button>
                    <Button variant="outline" className={cn("flex-1", isDark ? "border-[#3d4148] hover:bg-[#2d3136]" : "")}>
                        <Check className="w-4 h-4 mr-2" /> Reconcile
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
