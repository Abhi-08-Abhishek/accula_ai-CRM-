'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { contractApi, customerApi, vendorApi } from '@/lib/api-client';
import Link from 'next/link';
import {
    Plus, Search, RefreshCcw, MoreVertical, FileText, CheckCircle,
    Clock, XCircle, Loader2, Send, Eye, Edit, Trash2, Filter,
    User, Briefcase, Building2, Download
} from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { cn, formatDate } from '@/lib/utils';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { DocumentPreviewModal } from '@/components/document-preview-modal';

interface Contract {
    id: string;
    contractNumber: string;
    title: string;
    startDate: string;
    endDate: string;
    value?: number;
    currency: string;
    contractType: string;
    status: string;
    acknowledgedAt?: string;
    customer?: { id: string; name: string; email?: string } | null;
    vendor?: { id: string; name: string; email?: string } | null;
    createdAt: string;
}

interface Stats {
    total: number;
    draft: number;
    active: number;
    pending: number;
    expiringSoon: number;
}

const statusConfig: Record<string, { color: string; bg: string; icon: any }> = {
    Draft: { color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText },
    Active: { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle },
    PendingAcknowledgment: { color: 'text-amber-600', bg: 'bg-amber-100', icon: Clock },
    Acknowledged: { color: 'text-blue-600', bg: 'bg-blue-100', icon: CheckCircle },
    Expired: { color: 'text-red-600', bg: 'bg-red-100', icon: XCircle },
    Terminated: { color: 'text-gray-500', bg: 'bg-gray-200', icon: XCircle },
};

const statusTabs = [
    { value: 'all', label: 'All' },
    { value: 'Draft', label: 'Draft' },
    { value: 'Active', label: 'Active' },
    { value: 'PendingAcknowledgment', label: 'Pending' },
    { value: 'Acknowledged', label: 'Acknowledged' },
];

const contractTypes: Record<string, string> = {
    ServiceAgreement: 'Service Agreement',
    SalesContract: 'Sales Contract',
    NDA: 'NDA',
    SLA: 'SLA',
    Subscription: 'Subscription',
    Custom: 'Custom',
};

export default function ContractsPage() {
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [activeTab, setActiveTab] = useState<'customer' | 'vendor'>('customer');
    const [contracts, setContracts] = useState<Contract[]>([]);
    const [customers, setCustomers] = useState<any[]>([]);
    const [vendors, setVendors] = useState<any[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [partyFilter, setPartyFilter] = useState('all');

    // Preview state
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [user, employee, authLoading, router]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchData();
        }
    }, [statusFilter, partyFilter, user, employee, activeCompany, activeTab]);

    useEffect(() => {
        if (activeCompany) {
            fetchParties();
        }
    }, [activeCompany, activeTab]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const params: any = { limit: 50 };
            if (statusFilter !== 'all') params.status = statusFilter;
            if (partyFilter !== 'all') {
                if (activeTab === 'customer') params.customerId = partyFilter;
                else params.vendorId = partyFilter;
            }
            if (searchTerm) params.search = searchTerm;

            // Pass the opposite party type as null to avoid mixing if the backend supports it, 
            // but our backend changes already handle filtering by customerId or vendorId.
            if (activeTab === 'customer') params.vendorId = null;
            else params.customerId = null;

            const [contractsRes, statsRes] = await Promise.all([
                contractApi.getAll(params),
                contractApi.getStats(activeTab === 'customer' ? { customerId: partyFilter !== 'all' ? partyFilter : undefined } : { vendorId: partyFilter !== 'all' ? partyFilter : undefined })
            ]);

            setContracts(contractsRes.data.contracts || []);

            // Map stats to our interface
            const rawStats = statsRes.data.stats;
            const byStatus = rawStats.byStatus || {};
            setStats({
                total: rawStats.total || 0,
                draft: byStatus.Draft?.count || 0,
                active: byStatus.Active?.count || 0,
                pending: byStatus.PendingAcknowledgment?.count || 0,
                expiringSoon: rawStats.expiringSoon || 0
            });
        } catch (err) {
            console.error('Failed to fetch data:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchParties = async () => {
        try {
            if (activeTab === 'customer') {
                const res = await customerApi.getAll();
                setCustomers(res.data.customers || []);
            } else {
                const res = await vendorApi.getAll();
                setVendors(res.data.vendors || []);
            }
        } catch (err) {
            console.error('Failed to fetch parties:', err);
        }
    };

    const handleSearch = () => {
        fetchData();
    };

    const handleSendForAcknowledgment = async (id: string) => {
        try {
            await contractApi.sendForAcknowledgment(id);
            toast({ title: 'Success', description: 'Contract sent for acknowledgment' });
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to send', variant: 'destructive' });
        }
    };

    const handleDelete = async (id: string, contractNumber: string) => {
        if (!confirm(`Delete contract ${contractNumber}? This cannot be undone.`)) return;
        try {
            await contractApi.delete(id);
            toast({ title: 'Deleted', description: 'Contract deleted successfully' });
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to delete', variant: 'destructive' });
        }
    };

    const handleDownload = async (contract: Contract) => {
        try {
            toast({ title: 'Preparing download...', description: 'Please wait' });
            const res = await contractApi.getDownloadUrl(contract.id);
            const downloadUrl = res.data.downloadUrl;
            if (downloadUrl) {
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.setAttribute('target', '_blank');
                link.setAttribute('download', `${contract.contractNumber}.pdf`);
                document.body.appendChild(link);
                link.click();
                link.remove();
                toast({ title: 'Success', description: 'Download started' });
            } else {
                toast({ title: 'Error', description: 'No download URL available', variant: 'destructive' });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to generate download link', variant: 'destructive' });
        }
    };

    const handleView = async (contract: Contract) => {
        try {
            const res = await contractApi.getById(contract.id);
            const viewUrl = res.data.contract.secureDocumentUrl;
            if (viewUrl) {
                setPreviewData({
                    url: viewUrl,
                    title: contract.title,
                    id: contract.id
                });
                setPreviewOpen(true);
            } else {
                toast({ title: 'Information', description: 'No document associated with this contract' });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to open contract document', variant: 'destructive' });
        }
    };

    const formatCurrency = (amount: number, currency: string = 'INR') =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);

    const getDaysRemaining = (endDate: string) => {
        const end = new Date(endDate).getTime();
        const now = Date.now();
        return Math.ceil((end - now) / (1000 * 60 * 60 * 24));
    };

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user && !employee) return null;

    const filteredContracts = contracts.filter(c =>
        c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.contractNumber.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <FileText className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Contracts Management</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchData} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCcw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />Refresh
                        </Button>
                        <Link href="/contracts/new">
                            <Button size="sm" className="h-8 bg-blue-600 hover:bg-blue-700">
                                <Plus className="w-4 h-4 mr-1.5" />New Contract
                            </Button>
                        </Link>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex flex-col items-center justify-center h-full">
                            <Building2 className={`w-12 h-12 mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p>
                        </div>
                    ) : (
                        <div className="max-w-7xl mx-auto space-y-6">
                            {/* Tab Switcher */}
                            <div className={`flex p-1 rounded-xl w-fit ${isDark ? 'bg-[#232629]' : 'bg-white border border-gray-200 shadow-sm'}`}>
                                <button
                                    onClick={() => { setActiveTab('customer'); setPartyFilter('all'); }}
                                    className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'customer'
                                        ? isDark ? 'bg-blue-600 text-white shadow-lg' : 'bg-blue-100 text-blue-700 shadow-sm'
                                        : isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    <User className="w-4 h-4" />
                                    Customer Contracts
                                </button>
                                <button
                                    onClick={() => { setActiveTab('vendor'); setPartyFilter('all'); }}
                                    className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'vendor'
                                        ? isDark ? 'bg-blue-600 text-white shadow-lg' : 'bg-blue-100 text-blue-700 shadow-sm'
                                        : isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    <Briefcase className="w-4 h-4" />
                                    Vendor Contracts
                                </button>
                            </div>

                            {/* Stats Cards */}
                            {stats && (
                                <div className="grid grid-cols-5 gap-4">
                                    {[
                                        { label: 'Total', value: stats.total, color: 'blue' },
                                        { label: 'Draft', value: stats.draft, color: 'gray' },
                                        { label: 'Active', value: stats.active, color: 'green' },
                                        { label: 'Pending', value: stats.pending, color: 'amber' },
                                        { label: 'Expiring Soon', value: stats.expiringSoon, color: 'red' },
                                    ].map((stat, i) => (
                                        <motion.div
                                            key={`${activeTab}-${stat.label}`}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: i * 0.05 }}
                                            className={cn(
                                                "p-4 rounded-xl border",
                                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-sm"
                                            )}
                                        >
                                            <p className={cn("text-xs uppercase tracking-wide", isDark ? "text-gray-500" : "text-gray-400")}>{stat.label}</p>
                                            <p className={cn("text-2xl font-bold mt-1", isDark ? "text-white" : "text-gray-900")}>{stat.value}</p>
                                        </motion.div>
                                    ))}
                                </div>
                            )}

                            {/* Filters */}
                            <div className={cn(
                                "p-4 rounded-xl border",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-sm"
                            )}>
                                <div className="flex flex-wrap items-center gap-4">
                                    {/* Status Tabs */}
                                    <div className={cn("flex gap-1 p-1 rounded-lg", isDark ? "bg-[#1a1d21]" : "bg-gray-100")}>
                                        {statusTabs.map(tab => (
                                            <button
                                                key={tab.value}
                                                onClick={() => setStatusFilter(tab.value)}
                                                className={cn(
                                                    "px-3 py-1.5 text-sm rounded-md transition-all",
                                                    statusFilter === tab.value
                                                        ? isDark ? "bg-[#2d3136] shadow text-blue-400" : "bg-white shadow text-blue-600"
                                                        : isDark ? "text-gray-400 hover:text-white" : "text-gray-600 hover:text-gray-900"
                                                )}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Party Filter */}
                                    <Select value={partyFilter} onValueChange={setPartyFilter}>
                                        <SelectTrigger className={cn("w-[200px]", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "")}>
                                            <div className="flex items-center">
                                                <Filter className="w-4 h-4 mr-2" />
                                                <SelectValue placeholder={`All ${activeTab === 'customer' ? 'Customers' : 'Vendors'}`} />
                                            </div>
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All {activeTab === 'customer' ? 'Customers' : 'Vendors'}</SelectItem>
                                            {(activeTab === 'customer' ? customers : vendors).map(p => (
                                                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    {/* Search */}
                                    <div className="relative flex-1 min-w-[200px]">
                                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            placeholder={`Search ${activeTab} contracts...`}
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                            className={cn(
                                                "w-full pl-9 pr-4 py-2 rounded-lg border text-sm",
                                                isDark
                                                    ? "bg-[#1a1d21] border-[#2d3136] text-white placeholder-gray-500"
                                                    : "bg-white border-gray-200 text-gray-900 placeholder-gray-500 focus:ring-2 ring-blue-500/10"
                                            )}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Table */}
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-sm"
                            )}>
                                {loading ? (
                                    <div className="flex items-center justify-center py-20">
                                        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                                    </div>
                                ) : filteredContracts.length === 0 ? (
                                    <div className="text-center py-20">
                                        <FileText size={48} className="mx-auto text-gray-400 mb-4" />
                                        <p className={cn("text-lg font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                                            No {activeTab} contracts found
                                        </p>
                                        <p className={cn("text-sm mt-1", isDark ? "text-gray-500" : "text-gray-500")}>
                                            Create your first {activeTab} contract
                                        </p>
                                        <Link href="/contracts/new">
                                            <Button className="mt-4 bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1.5" />Create Contract</Button>
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead className={cn(
                                                "text-xs uppercase",
                                                isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600"
                                            )}>
                                                <tr>
                                                    <th className="px-6 py-4 text-left">Contract #</th>
                                                    <th className="px-6 py-4 text-left">Title</th>
                                                    <th className="px-6 py-4 text-left">{activeTab === 'customer' ? 'Customer' : 'Vendor'}</th>
                                                    <th className="px-6 py-4 text-left">Type</th>
                                                    <th className="px-6 py-4 text-left">Period</th>
                                                    <th className="px-6 py-4 text-left">Status</th>
                                                    <th className="px-6 py-4 text-right">Value</th>
                                                    <th className="px-6 py-4 text-center">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-100")}>
                                                <AnimatePresence mode="popLayout">
                                                    {filteredContracts.map((contract) => {
                                                        const config = statusConfig[contract.status] || statusConfig.Draft;
                                                        const Icon = config.icon;
                                                        const daysRemaining = getDaysRemaining(contract.endDate);
                                                        const party = activeTab === 'customer' ? contract.customer : contract.vendor;

                                                        return (
                                                            <motion.tr
                                                                key={contract.id}
                                                                initial={{ opacity: 0 }}
                                                                animate={{ opacity: 1 }}
                                                                exit={{ opacity: 0 }}
                                                                className={cn("transition-colors", isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")}
                                                            >
                                                                <td className="px-6 py-4">
                                                                    <Link href={`/contracts/${contract.id}`} className="text-blue-500 hover:underline font-medium">
                                                                        {contract.contractNumber}
                                                                    </Link>
                                                                </td>
                                                                <td className={cn("px-6 py-4 font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                                    {contract.title}
                                                                </td>
                                                                <td className="px-6 py-4">
                                                                    {party ? (
                                                                        <Link href={`/${activeTab}s/${party.id}`} className={cn("hover:underline flex items-center gap-2", isDark ? "text-gray-300" : "text-gray-700")}>
                                                                            {activeTab === 'customer' ? <User className="w-4 h-4 text-gray-400" /> : <Briefcase className="w-4 h-4 text-gray-400" />}
                                                                            {party.name}
                                                                        </Link>
                                                                    ) : (
                                                                        <span className={cn("text-gray-400", isDark ? "text-gray-500" : "text-gray-400")}>-</span>
                                                                    )}
                                                                </td>
                                                                <td className={cn("px-6 py-4 text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                                                    {contractTypes[contract.contractType] || contract.contractType}
                                                                </td>
                                                                <td className="px-6 py-4">
                                                                    <div className={cn("text-xs space-y-1", isDark ? "text-gray-400" : "text-gray-500")}>
                                                                        <p>{format(new Date(contract.startDate), 'dd MMM yyyy')} - {format(new Date(contract.endDate), 'dd MMM yyyy')}</p>
                                                                        {daysRemaining > 0 && daysRemaining <= 30 && (
                                                                            <span className={cn("block font-medium", isDark ? "text-amber-400" : "text-amber-600")}>
                                                                                {daysRemaining} days left
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4">
                                                                    <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium", config.bg, config.color)}>
                                                                        <Icon size={12} />
                                                                        {contract.status === 'PendingAcknowledgment' ? 'Pending' : contract.status}
                                                                    </span>
                                                                </td>
                                                                <td className={cn("px-6 py-4 text-right font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                                    {contract.value ? formatCurrency(contract.value, contract.currency) : '-'}
                                                                </td>
                                                                <td className="px-6 py-4 text-center">
                                                                    <DropdownMenu>
                                                                        <DropdownMenuTrigger asChild>
                                                                            <button className={cn("p-2 rounded-lg transition-colors outline-none", isDark ? "hover:bg-[#3d4148] text-gray-400" : "hover:bg-gray-100 text-gray-500")}>
                                                                                <MoreVertical size={16} />
                                                                            </button>
                                                                        </DropdownMenuTrigger>
                                                                        <DropdownMenuContent align="end" className={isDark ? "bg-[#232629] border-[#3d4148]" : ""}>
                                                                            <DropdownMenuItem asChild className={isDark ? "text-gray-200 focus:bg-[#2d3136]" : ""}>
                                                                                <Link href={`/contracts/${contract.id}`} className="flex items-center w-full"><Eye size={14} className="mr-2" />View Details</Link>
                                                                            </DropdownMenuItem>
                                                                            <DropdownMenuItem onClick={() => handleView(contract)} className={isDark ? "text-gray-200 focus:bg-[#2d3136]" : ""}>
                                                                                <Eye size={14} className="mr-2 text-blue-400" />Preview Document
                                                                            </DropdownMenuItem>
                                                                            <DropdownMenuItem onClick={() => handleDownload(contract)} className={isDark ? "text-gray-200 focus:bg-[#2d3136]" : ""}>
                                                                                <Download size={14} className="mr-2 text-green-400" />Download PDF
                                                                            </DropdownMenuItem>
                                                                            {contract.status === 'Draft' && (
                                                                                <>
                                                                                    <DropdownMenuItem asChild className={isDark ? "text-gray-200 focus:bg-[#2d3136]" : ""}>
                                                                                        <Link href={`/contracts/${contract.id}/edit`} className="flex items-center w-full"><Edit size={14} className="mr-2" />Edit</Link>
                                                                                    </DropdownMenuItem>
                                                                                    <DropdownMenuItem onClick={() => handleSendForAcknowledgment(contract.id)} className={isDark ? "text-gray-200 focus:bg-[#2d3136]" : ""}>
                                                                                        <Send size={14} className="mr-2" />Send for Acknowledgment
                                                                                    </DropdownMenuItem>
                                                                                    <DropdownMenuSeparator className={isDark ? "bg-[#3d4148]" : ""} />
                                                                                    <DropdownMenuItem onClick={() => handleDelete(contract.id, contract.contractNumber)} className="text-red-500 focus:text-red-500 focus:bg-red-500/10">
                                                                                        <Trash2 size={14} className="mr-2" />Delete
                                                                                    </DropdownMenuItem>
                                                                                </>
                                                                            )}
                                                                            {contract.status === 'Active' && (
                                                                                <DropdownMenuItem onClick={() => handleSendForAcknowledgment(contract.id)} className={isDark ? "text-gray-200 focus:bg-[#2d3136]" : ""}>
                                                                                    <Send size={14} className="mr-2" />Resend for Acknowledgment
                                                                                </DropdownMenuItem>
                                                                            )}
                                                                        </DropdownMenuContent>
                                                                    </DropdownMenu>
                                                                </td>
                                                            </motion.tr>
                                                        );
                                                    })}
                                                </AnimatePresence>
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />

            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Contract Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? () => handleDownload(contracts.find(c => c.id === previewData.id) as Contract) : undefined}
            />
        </div>
    );
}


