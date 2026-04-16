'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CustomerNotificationBell } from '@/components/portal/CustomerNotificationBell';
import { CustomerAnalytics } from '@/components/portal/CustomerAnalytics';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
    FileText, Receipt, DollarSign, Clock, AlertTriangle, ChevronRight, TrendingUp,
    CreditCard, User, FolderOpen, Sparkles
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
// PHASE 2: Re-enable logistics
// import { PortalShipmentWidget } from '@/components/portal/PortalShipmentWidget';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface PortalDashboard {
    customerName: string;
    totalInvoiced: number;
    invoiceCount: number;
    outstandingBalance: number;
    unpaidCount: number;
    totalPaid: number;
    paymentCount: number;
    recentInvoices: any[];
    paymentTrend: any[]; // Ideally strict types but sticking to existing pattern for now
    invoiceStatus: any[];
}

export default function PortalDashboardPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout, customer } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [dashboard, setDashboard] = useState<PortalDashboard | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchDashboard();
        }
    }, [isAuthenticated]);

    const fetchDashboard = async () => {
        setLoading(true);
        try {
            const res = await portalDataApi.getDashboard();
            setDashboard(res.data.dashboard);
        } catch (err: any) {
            if (err.response?.status === 401) {
                logout();
            } else {
                toast({ title: 'Error', description: 'Failed to load dashboard', variant: 'destructive' });
            }
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);
    };

    const formatDate = (date: string) => {
        return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Paid': return isDark ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'Unpaid': return isDark ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-red-100 text-red-700 border-red-200';
            case 'PartiallyPaid': return isDark ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-amber-100 text-amber-700 border-amber-200';
            default: return isDark ? 'bg-gray-500/20 text-gray-400 border-gray-500/30' : 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 17) return 'Good afternoon';
        return 'Good evening';
    };

    const quickActions = [
        { label: 'View Invoices', icon: Receipt, href: '/portal/invoices', color: 'blue' },
        { label: 'Make Payment', icon: CreditCard, href: '/portal/payments', color: 'green' },
        { label: 'Upload Document', icon: FolderOpen, href: '/portal/documents', color: 'purple' },
        { label: 'My Profile', icon: User, href: '/portal/profile', color: 'amber' },
    ];

    if (authLoading || (loading && !dashboard)) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                    <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading dashboard...</p>
                </div>
            </div>
        );
    }

    if (!isAuthenticated) return null;

    const stats = [
        {
            label: 'Total Invoiced',
            value: dashboard?.totalInvoiced || 0,
            subtext: `${dashboard?.invoiceCount || 0} invoices`,
            icon: FileText,
            color: 'blue',
            gradient: isDark ? 'from-blue-500/20 to-blue-600/10' : 'from-blue-50 to-blue-100'
        },
        {
            label: 'Outstanding',
            value: dashboard?.outstandingBalance || 0,
            subtext: `${dashboard?.unpaidCount || 0} unpaid`,
            icon: AlertTriangle,
            color: 'amber',
            gradient: isDark ? 'from-amber-500/20 to-amber-600/10' : 'from-amber-50 to-amber-100'
        },
        {
            label: 'Total Paid',
            value: dashboard?.totalPaid || 0,
            subtext: `${dashboard?.paymentCount || 0} payments`,
            icon: DollarSign,
            color: 'emerald',
            gradient: isDark ? 'from-emerald-500/20 to-emerald-600/10' : 'from-emerald-50 to-emerald-100'
        },
        {
            label: 'Avg Invoice',
            value: dashboard?.invoiceCount ? (dashboard.totalInvoiced / dashboard.invoiceCount) : 0,
            subtext: 'per invoice',
            icon: TrendingUp,
            color: 'purple',
            gradient: isDark ? 'from-purple-500/20 to-purple-600/10' : 'from-purple-50 to-purple-100'
        }
    ];

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-2">
                        <Sparkles className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {getGreeting()}, {customer?.name?.split(' ')[0] || 'Customer'}!
                        </h1>
                    </div>
                    <div className="flex items-center gap-2">
                        <CustomerNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-6">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-4 gap-4">
                            {stats.map((stat, i) => (
                                <div
                                    key={i}
                                    className={`p-5 rounded-xl border bg-gradient-to-br transition-all hover:shadow-md
                                        ${stat.gradient}
                                        ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <p className={`text-xs font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            {stat.label}
                                        </p>
                                        <div className={`p-2 rounded-lg ${isDark ? `bg-${stat.color}-500/20` : `bg-${stat.color}-100`}`}>
                                            <stat.icon className={`w-4 h-4 text-${stat.color}-500`} />
                                        </div>
                                    </div>
                                    <p className={`text-2xl font-bold ${stat.color === 'amber'
                                        ? (isDark ? 'text-amber-400' : 'text-amber-600')
                                        : stat.color === 'emerald'
                                            ? (isDark ? 'text-emerald-400' : 'text-emerald-600')
                                            : (isDark ? 'text-white' : 'text-gray-900')
                                        }`}>
                                        {formatCurrency(stat.value)}
                                    </p>
                                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        {stat.subtext}
                                    </p>
                                </div>
                            ))}
                        </div>

                        {/* Analytics Charts */}
                        <CustomerAnalytics
                            paymentTrend={dashboard?.paymentTrend || []}
                            invoiceStatus={dashboard?.invoiceStatus || []}
                        />

                        {/* Quick Actions */}
                        <div className={cn(
                            "p-5 rounded-xl border",
                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                        )}>
                            <h3 className={`text-sm font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Quick Actions
                            </h3>
                            <div className="grid grid-cols-4 gap-3">
                                {quickActions.map((action, i) => (
                                    <Link key={i} href={action.href}>
                                        <div className={cn(
                                            "p-4 rounded-lg border text-center transition-all hover:shadow-md cursor-pointer",
                                            isDark
                                                ? 'border-[#3d4148] hover:border-[#4d5158] bg-[#2d3136]'
                                                : 'border-gray-200 hover:border-gray-300 bg-gray-50 hover:bg-white'
                                        )}>
                                            <div className={cn(
                                                "w-10 h-10 mx-auto mb-2 rounded-lg flex items-center justify-center",
                                                action.color === 'blue' ? (isDark ? 'bg-blue-500/20' : 'bg-blue-100') :
                                                    action.color === 'green' ? (isDark ? 'bg-green-500/20' : 'bg-green-100') :
                                                        action.color === 'purple' ? (isDark ? 'bg-purple-500/20' : 'bg-purple-100') :
                                                            (isDark ? 'bg-amber-500/20' : 'bg-amber-100')
                                            )}>
                                                <action.icon className={cn(
                                                    "w-5 h-5",
                                                    action.color === 'blue' ? 'text-blue-500' :
                                                        action.color === 'green' ? 'text-green-500' :
                                                            action.color === 'purple' ? 'text-purple-500' :
                                                                'text-amber-500'
                                                )} />
                                            </div>
                                            <p className={`text-xs font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                {action.label}
                                            </p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>

                        {/* PHASE 2: Re-enable logistics
                        <PortalShipmentWidget
                            isDark={isDark}
                            portalType="customer"
                            fetchShipmentsSummary={portalDataApi.getShipmentsSummary}
                            navigateTo="/portal/shipments"
                        />
                        */}

                        {/* Recent Invoices */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                <div>
                                    <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Recent Invoices</h2>
                                    <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Your latest invoice activity</p>
                                </div>
                                <Link href="/portal/invoices">
                                    <Button variant="ghost" size="sm" className={`gap-1 ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'}`}>
                                        View All <ChevronRight className="w-4 h-4" />
                                    </Button>
                                </Link>
                            </div>

                            {dashboard?.recentInvoices?.length ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice #</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Due Date</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                            <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Status</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {dashboard.recentInvoices.map(invoice => (
                                            <TableRow
                                                key={invoice.id}
                                                className={`cursor-pointer transition-colors ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}
                                                onClick={() => router.push(`/portal/invoices/${invoice.id}`)}
                                            >
                                                <TableCell>
                                                    <span className="font-medium text-blue-500 hover:underline">
                                                        {invoice.invoiceNumber}
                                                    </span>
                                                </TableCell>
                                                <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                    {formatDate(invoice.issueDate)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1.5">
                                                        <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                            {invoice.dueDate ? formatDate(invoice.dueDate) : '-'}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {formatCurrency(invoice.totalAmount)}
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <Badge variant="outline" className={getStatusColor(invoice.status)}>
                                                        {invoice.status}
                                                    </Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="p-12 text-center">
                                    <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                        <Receipt className={`w-8 h-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                    </div>
                                    <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No invoices yet</p>
                                    <p className={`text-sm mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Your invoices will appear here</p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
