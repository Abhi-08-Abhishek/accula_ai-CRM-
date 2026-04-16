'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { purchaseQuotationApi } from '@/lib/api-client';
import { useToast } from '@/components/ui/use-toast';
import Link from 'next/link';
import {
    Plus, Search, RefreshCcw, MoreVertical,
    FileText, CheckCircle, ArrowRight, Loader2,
    Package, Clock, XCircle, Pause, Edit, Printer, ShieldCheck
} from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

const statusConfig: Record<string, { color: string; bg: string; icon: any }> = {
    Draft: { color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText },
    Verified: { color: 'text-emerald-600', bg: 'bg-emerald-100', icon: ShieldCheck },
    Converted: { color: 'text-blue-600', bg: 'bg-blue-100', icon: CheckCircle },
    Cancelled: { color: 'text-red-600', bg: 'bg-red-100', icon: XCircle },
};

export default function PurchaseQuotationsPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [quotations, setQuotations] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchQuotations();
        }
    }, [user, activeCompany]);

    const fetchQuotations = async () => {
        try {
            setLoading(true);
            const res = await purchaseQuotationApi.getAll();
            setQuotations(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch purchase quotations:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async (id: string) => {
        try {
            await purchaseQuotationApi.verify(id);
            toast({ title: 'Success', description: 'Quotation verified by Owner' });
            fetchQuotations();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to verify quotation', variant: 'destructive' });
        }
    };

    const handleConvertToPO = async (id: string) => {
        try {
            await purchaseQuotationApi.convertToPO(id);
            toast({ title: 'Success', description: 'Converted to Purchase Order' });
            fetchQuotations();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to convert to PO', variant: 'destructive' });
        }
    };

    const filteredQuotations = quotations.filter(q =>
        q.quotationNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.vendor?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.brokerName?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (authLoading) return <div className="flex items-center justify-center min-h-screen"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Purchase Quotations</h1>
                        <Badge variant="outline">{quotations.length} records</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Link href="/purchase-quotations/new">
                            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700">
                                <Plus className="w-4 h-4 mr-1.5" />New Quotation
                            </Button>
                        </Link>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto space-y-6">
                        <div className={cn("p-4 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="relative max-w-md">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search by Number, Vendor or Broker..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className={cn("w-full pl-9 pr-4 py-2 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300")}
                                />
                            </div>
                        </div>

                        <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <table className="w-full text-sm">
                                <thead className={cn("text-xs uppercase", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600")}>
                                    <tr>
                                        <th className="px-4 py-3 text-left">Quotation #</th>
                                        <th className="px-4 py-3 text-left">Vendor</th>
                                        <th className="px-4 py-3 text-left">Broker</th>
                                        <th className="px-4 py-3 text-left">Date</th>
                                        <th className="px-4 py-3 text-left">Status</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-200")}>
                                    {filteredQuotations.map((q) => {
                                        const config = statusConfig[q.status] || statusConfig.Draft;
                                        const Icon = config.icon;
                                        return (
                                            <tr key={q.id} className={cn("transition-colors", isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")}>
                                                <td className="px-4 py-3 font-medium text-blue-500">{q.quotationNumber}</td>
                                                <td className="px-4 py-3 text-gray-900 dark:text-gray-100">{q.vendor?.name || 'Local Vendor'}</td>
                                                <td className="px-4 py-3 text-gray-500">{q.brokerName || '-'}</td>
                                                <td className="px-4 py-3 text-gray-500">{q.date ? format(new Date(q.date), 'dd MMM yyyy') : '-'}</td>
                                                <td className="px-4 py-3">
                                                    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase", config.bg, config.color)}>
                                                        <Icon size={10} />{q.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white">₹{q.totalAmount?.toLocaleString() || '0'}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical size={14} /></Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/purchase-quotations/edit/${q.id}`}><Edit size={14} className="mr-2" />Edit</Link>
                                                            </DropdownMenuItem>
                                                            {q.status === 'Draft' && (
                                                                <DropdownMenuItem onClick={() => handleVerify(q.id)} className="text-emerald-600">
                                                                    <ShieldCheck size={14} className="mr-2" />Verify (Owner)
                                                                </DropdownMenuItem>
                                                            )}
                                                            {q.status === 'Verified' && (
                                                                <DropdownMenuItem onClick={() => handleConvertToPO(q.id)} className="text-blue-600">
                                                                    <ArrowRight size={14} className="mr-2" />Convert to PO
                                                                </DropdownMenuItem>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filteredQuotations.length === 0 && (
                                        <tr><td colSpan={7} className="text-center py-20 text-gray-500">No purchase quotations found.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
