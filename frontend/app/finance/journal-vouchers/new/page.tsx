'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
    Plus, Trash2, Save, X, Calculator,
    ArrowLeft, Search, Calendar, ChevronDown, Check, ShieldAlert
} from 'lucide-react';


import { journalApi, accountApi } from '@/lib/api-client';
import { format } from 'date-fns';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem
} from "@/components/ui/command";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface Account {
    id: string;
    name: string;
    code: string;
    type: string;
}

interface EntryLine {
    id: string;
    accountCode: string;
    accountName: string;
    description: string;
    debit: string;
    credit: string;
}

export default function NewJournalVoucherPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [accounts, setAccounts] = useState<Account[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Form State
    const [voucherType, setVoucherType] = useState('journal');
    const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [reference, setReference] = useState('');
    const [narration, setNarration] = useState('');
    const [lines, setLines] = useState<EntryLine[]>([
        { id: '1', accountCode: '', accountName: '', description: '', debit: '', credit: '' },
        { id: '2', accountCode: '', accountName: '', description: '', debit: '', credit: '' },
    ]);

    useEffect(() => {
        loadAccounts();
    }, []);

    const loadAccounts = async () => {
        try {
            const res = await accountApi.getAll();
            setAccounts(res.data.data || []);
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load accounts',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const addLine = () => {
        setLines([...lines, {
            id: Math.random().toString(36).substr(2, 9),
            accountCode: '',
            accountName: '',
            description: '',
            debit: '',
            credit: ''
        }]);
    };

    const removeLine = (id: string) => {
        if (lines.length <= 2) return;
        setLines(lines.filter(l => l.id !== id));
    };

    const updateLine = (id: string, field: keyof EntryLine, value: string) => {
        setLines(lines.map(l => {
            if (l.id === id) {
                // If updating debit, clear credit and vice versa (Tally style single row entry)
                if (field === 'debit' && value && Number(value) > 0) {
                    return { ...l, [field]: value, credit: '' };
                }
                if (field === 'credit' && value && Number(value) > 0) {
                    return { ...l, [field]: value, debit: '' };
                }
                return { ...l, [field]: value };
            }
            return l;
        }));
    };

    const handleAccountSelect = (lineId: string, account: Account) => {
        setLines(lines.map(l => {
            if (l.id === lineId) {
                return { ...l, accountCode: account.code, accountName: account.name };
            }
            return l;
        }));
    };

    const totalDebit = lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
    const totalCredit = lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);
    const difference = Math.abs(totalDebit - totalCredit);
    const isBalanced = difference < 0.01 && totalDebit > 0;

    const handleSubmit = async () => {
        if (!isBalanced) {
            toast({
                title: 'Validation Error',
                description: 'Voucher must be balanced and have at least one debit/credit',
                variant: 'destructive',
            });
            return;
        }

        if (lines.some(l => !l.accountCode)) {
            toast({
                title: 'Validation Error',
                description: 'All lines must have an account selected',
                variant: 'destructive',
            });
            return;
        }

        setSubmitting(true);
        try {
            await journalApi.createVoucher({
                date: new Date(date),
                reference,
                description: narration,
                voucherType,
                entries: lines.filter(l => (Number(l.debit) || Number(l.credit))).map(l => ({
                    accountCode: l.accountCode,
                    debit: Number(l.debit) || 0,
                    credit: Number(l.credit) || 0,
                    description: l.description || narration
                }))
            });

            toast({
                title: 'Success',
                description: 'Journal Voucher created successfully',
            });
            router.push('/finance/journal-vouchers');
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to create voucher',
                variant: 'destructive',
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f7fa]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-16 px-8 flex items-center justify-between border-b ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'
                    }`}>
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => router.back()}
                            className={isDark ? 'text-gray-400' : 'text-gray-600'}
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                New Journal Voucher
                            </h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant="outline"
                            onClick={() => router.back()}
                            className={isDark ? 'border-[#2d3239] text-gray-400' : ''}
                            disabled={submitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSubmit}
                            disabled={submitting || !isBalanced}
                            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 font-semibold shadow-lg shadow-blue-600/20"
                        >
                            {submitting ? 'Creating...' : <><Save className="w-4 h-4" /> Save Voucher</>}
                        </Button>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-8 space-y-6">
                    {/* Voucher Settings */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Voucher Type</label>
                            <div className="flex bg-[#23262d] p-1 rounded-lg border border-[#2d3239]">
                                {['journal', 'receipt', 'payment', 'contra'].map((t) => (
                                    <button
                                        key={t}
                                        onClick={() => setVoucherType(t)}
                                        className={`flex-1 py-1.5 rounded-md text-[10px] font-bold uppercase transition-all ${voucherType === t
                                            ? 'bg-blue-600 text-white shadow-md'
                                            : 'text-gray-500 hover:text-gray-300'
                                            }`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Date</label>
                            <Input
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                className={isDark ? 'bg-[#23262d] border-[#2d3239] text-white' : ''}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Reference / Voucher No</label>
                            <Input
                                placeholder="Optional ref#"
                                value={reference}
                                onChange={(e) => setReference(e.target.value)}
                                className={isDark ? 'bg-[#23262d] border-[#2d3239] text-white' : ''}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Narration</label>
                            <Input
                                placeholder="Brief description of the adjustment"
                                value={narration}
                                onChange={(e) => setNarration(e.target.value)}
                                className={isDark ? 'bg-[#23262d] border-[#2d3239] text-white' : ''}
                            />
                        </div>
                    </div>

                    {/* Entry Grid */}
                    <Card className={`border-none shadow-xl overflow-hidden ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                        <table className="w-full text-left">
                            <thead>
                                <tr className={`text-[10px] font-bold uppercase tracking-widest border-b ${isDark ? 'bg-[#1a1d21] text-gray-500 border-[#2d3239]' : 'bg-gray-50 text-gray-500 border-gray-200'
                                    }`}>
                                    <th className="px-6 py-4 w-12 text-center">#</th>
                                    <th className="px-6 py-4 w-1/3">Account Title</th>
                                    <th className="px-6 py-4">Line Description (Narration)</th>
                                    <th className="px-6 py-4 w-32 text-right">Debit (₹)</th>
                                    <th className="px-6 py-4 w-32 text-right">Credit (₹)</th>
                                    <th className="px-6 py-4 w-12"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200/5">
                                {lines.map((line, index) => (
                                    <tr key={line.id} className="group hover:bg-black/5 transition-colors">
                                        <td className="px-6 py-4 text-center text-xs font-mono text-gray-500">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4">
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <Button
                                                        variant="outline"
                                                        role="combobox"
                                                        className={cn(
                                                            "w-full justify-between font-normal",
                                                            !line.accountCode && "text-muted-foreground",
                                                            isDark ? "bg-[#1a1d21] border-[#2d3239] hover:bg-[#1a1d21]/80 text-white" : ""
                                                        )}
                                                    >
                                                        {line.accountName || "Select account..."}
                                                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-[400px] p-0" align="start">
                                                    <Command className={isDark ? 'bg-[#1a1d21] text-white' : ''}>
                                                        <CommandInput placeholder="Search ledger account..." />
                                                        <CommandEmpty>No account found.</CommandEmpty>
                                                        <CommandGroup className="max-h-[300px] overflow-y-auto">
                                                            {accounts.map((acc) => (
                                                                <CommandItem
                                                                    key={acc.id}
                                                                    value={`${acc.code} ${acc.name}`}
                                                                    onSelect={() => handleAccountSelect(line.id, acc)}
                                                                    className={isDark ? 'hover:bg-[#23262d] aria-selected:bg-[#23262d]' : ''}
                                                                >
                                                                    <Check
                                                                        className={cn(
                                                                            "mr-2 h-4 w-4",
                                                                            line.accountCode === acc.code ? "opacity-100" : "opacity-0"
                                                                        )}
                                                                    />
                                                                    <div className="flex flex-col">
                                                                        <span className="font-medium">{acc.name}</span>
                                                                        <span className="text-[10px] text-gray-500 uppercase">{acc.code} | {acc.type}</span>
                                                                    </div>
                                                                </CommandItem>
                                                            ))}
                                                        </CommandGroup>
                                                    </Command>
                                                </PopoverContent>
                                            </Popover>
                                        </td>
                                        <td className="px-6 py-4">
                                            <Input
                                                placeholder="Line narration..."
                                                value={line.description}
                                                onChange={(e) => updateLine(line.id, 'description', e.target.value)}
                                                className={`text-xs h-9 ${isDark ? 'bg-[#1a1d21] border-[#2d3239] text-white' : ''}`}
                                            />
                                        </td>
                                        <td className="px-6 py-4">
                                            <Input
                                                type="number"
                                                placeholder="0.00"
                                                value={line.debit}
                                                onChange={(e) => updateLine(line.id, 'debit', e.target.value)}
                                                className={`text-right text-xs font-mono h-9 ${isDark ? 'bg-[#1a1d21] border-[#2d3239] text-emerald-500' : 'text-emerald-600'
                                                    }`}
                                            />
                                        </td>
                                        <td className="px-6 py-4">
                                            <Input
                                                type="number"
                                                placeholder="0.00"
                                                value={line.credit}
                                                onChange={(e) => updateLine(line.id, 'credit', e.target.value)}
                                                className={`text-right text-xs font-mono h-9 ${isDark ? 'bg-[#1a1d21] border-[#2d3239] text-rose-500' : 'text-rose-600'
                                                    }`}
                                            />
                                        </td>
                                        <td className="px-6 py-4">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => removeLine(line.id)}
                                                className="h-8 w-8 text-gray-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className={`${isDark ? 'bg-[#1a1d21]' : 'bg-gray-100'}`}>
                                    <td colSpan={3} className="px-6 py-4">
                                        <Button
                                            variant="ghost"
                                            onClick={addLine}
                                            className="text-blue-500 hover:text-blue-400 hover:bg-blue-500/10 gap-2 text-xs"
                                        >
                                            <Plus className="w-3 h-3" /> Add New Row
                                        </Button>
                                    </td>
                                    <td className={`px-6 py-4 text-right font-bold font-mono ${isDark ? 'text-emerald-500' : 'text-emerald-600'}`}>
                                        ₹{totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className={`px-6 py-4 text-right font-bold font-mono ${isDark ? 'text-rose-500' : 'text-rose-600'}`}>
                                        ₹{totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                    </Card>

                    {/* Balance Check */}
                    <div className="flex justify-end pr-6">
                        <div className={`flex items-center gap-3 px-6 py-3 rounded-xl border ${isBalanced
                            ? isDark ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : isDark ? 'bg-rose-500/10 border-rose-500/20 text-rose-500' : 'bg-rose-50 border-rose-200 text-rose-700'
                            }`}>
                            <div className="flex flex-col text-right">
                                <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">Difference</span>
                                <span className="text-lg font-bold font-mono">₹{difference.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className={`p-2 rounded-full ${isBalanced ? 'bg-emerald-500/20' : 'bg-rose-500/20'}`}>
                                {isBalanced ? <Check className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
                            </div>
                            {!isBalanced && (
                                <div className="text-xs font-semibold max-w-[150px]">
                                    Debit must equal credit to save this voucher.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
