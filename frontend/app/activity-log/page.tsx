'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { auditLogApi } from '@/lib/api-client';
import {
    RefreshCcw, Loader2, Activity, Clock, Search, Filter, X,
    FileText, Plus, Trash2, Edit, LogIn, LogOut, Eye, User,
    ChevronDown, Calendar, MoreHorizontal, Download, Shield,
    TrendingUp, Zap, Settings, CheckCircle, AlertTriangle, FileSpreadsheet,
    Users, CalendarRange
} from 'lucide-react';
import { format, formatDistanceToNow, isToday, isYesterday, parseISO, subDays, startOfDay, endOfDay } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell
} from 'recharts';

// Enhanced action icons and colors for comprehensive audit logging
const actionIcons: Record<string, any> = {
    // CRUD
    create: Plus, update: Edit, delete: Trash2, view: Eye,
    // Auth
    login: LogIn, logout: LogOut, register: User,
    // Business Operations
    approve: CheckCircle, reject: AlertTriangle, send: FileText, apply: CheckCircle,
    void: Trash2, confirm: CheckCircle, convert: FileText, recordPayment: Activity,
    // Banking & Finance
    reconcile: CheckCircle, unreconcile: Activity, depreciate: TrendingUp, dispose: Trash2,
    // Admin
    activate: CheckCircle, deactivate: Activity, toggle: Settings, cancel: X,
    // Automation
    trigger: Zap, remind: Clock, generate: Zap, import: Download, export: Download,
    // Inventory
    adjust: Edit, start: Activity, stop: Activity,
    // Tickets
    close: CheckCircle, reply: FileText, markRead: Eye,
    // Auth extras
    verify: Shield, setup: Settings, disable: AlertTriangle,
    // Default
    default: FileText
};

const actionColors: Record<string, { color: string; bg: string; gradient: string }> = {
    // CRUD
    create: { color: 'text-emerald-500', bg: 'bg-emerald-100 dark:bg-emerald-900/30', gradient: 'from-emerald-500 to-teal-500' },
    update: { color: 'text-blue-500', bg: 'bg-blue-100 dark:bg-blue-900/30', gradient: 'from-blue-500 to-indigo-500' },
    delete: { color: 'text-red-500', bg: 'bg-red-100 dark:bg-red-900/30', gradient: 'from-red-500 to-rose-500' },
    view: { color: 'text-gray-500', bg: 'bg-gray-100 dark:bg-gray-900/30', gradient: 'from-gray-500 to-slate-500' },
    // Auth
    login: { color: 'text-violet-500', bg: 'bg-violet-100 dark:bg-violet-900/30', gradient: 'from-violet-500 to-purple-500' },
    logout: { color: 'text-orange-500', bg: 'bg-orange-100 dark:bg-orange-900/30', gradient: 'from-orange-500 to-amber-500' },
    register: { color: 'text-indigo-500', bg: 'bg-indigo-100 dark:bg-indigo-900/30', gradient: 'from-indigo-500 to-violet-500' },
    // Business Operations
    approve: { color: 'text-green-500', bg: 'bg-green-100 dark:bg-green-900/30', gradient: 'from-green-500 to-emerald-500' },
    reject: { color: 'text-rose-500', bg: 'bg-rose-100 dark:bg-rose-900/30', gradient: 'from-rose-500 to-pink-500' },
    send: { color: 'text-sky-500', bg: 'bg-sky-100 dark:bg-sky-900/30', gradient: 'from-sky-500 to-blue-500' },
    confirm: { color: 'text-teal-500', bg: 'bg-teal-100 dark:bg-teal-900/30', gradient: 'from-teal-500 to-cyan-500' },
    reconcile: { color: 'text-emerald-500', bg: 'bg-emerald-100 dark:bg-emerald-900/30', gradient: 'from-emerald-500 to-green-500' },
    // Export/Import
    export: { color: 'text-cyan-500', bg: 'bg-cyan-100 dark:bg-cyan-900/30', gradient: 'from-cyan-500 to-sky-500' },
    import: { color: 'text-blue-500', bg: 'bg-blue-100 dark:bg-blue-900/30', gradient: 'from-blue-500 to-cyan-500' },
    // Default
    default: { color: 'text-gray-500', bg: 'bg-gray-100 dark:bg-gray-900/30', gradient: 'from-gray-500 to-slate-500' }
};

const PIE_COLORS = ['#3b82f6', '#10b981', '#ef4444', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899'];

// Format relative time with smart formatting
const formatTime = (dateStr: string) => {
    try {
        const date = parseISO(dateStr);
        if (isToday(date)) {
            return formatDistanceToNow(date, { addSuffix: true });
        }
        if (isYesterday(date)) {
            return `Yesterday at ${format(date, 'HH:mm')}`;
        }
        return format(date, 'dd MMM yyyy, HH:mm');
    } catch {
        return '-';
    }
};

// Group logs by date
const groupLogsByDate = (logs: any[]) => {
    const groups: Record<string, any[]> = {};
    logs.forEach(log => {
        try {
            const date = parseISO(log.createdAt);
            let key = format(date, 'yyyy-MM-dd');
            if (isToday(date)) key = 'Today';
            else if (isYesterday(date)) key = 'Yesterday';
            else key = format(date, 'EEEE, dd MMMM yyyy');

            if (!groups[key]) groups[key] = [];
            groups[key].push(log);
        } catch {
            if (!groups['Unknown']) groups['Unknown'] = [];
            groups['Unknown'].push(log);
        }
    });
    return groups;
};

export default function ActivityLogPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();

    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [summary, setSummary] = useState<any>(null);
    const [actionFilter, setActionFilter] = useState('');
    const [resourceFilter, setResourceFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [availableFilters, setAvailableFilters] = useState<{ actions: string[]; resources: string[] }>({ actions: [], resources: [] });
    const [selectedLog, setSelectedLog] = useState<any>(null);
    // Advanced filters
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [datePreset, setDatePreset] = useState('7days');
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchLogs();
            fetchSummary();
            fetchFilters();
        }
    }, [actionFilter, resourceFilter, startDate, endDate, user, activeCompany]);

    const fetchLogs = async () => {
        try {
            setLoading(true);
            const params: any = { limit: 200 };
            if (actionFilter) params.action = actionFilter;
            if (resourceFilter) params.resource = resourceFilter;
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const res = await auditLogApi.getAll(params);
            setLogs(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch audit logs:', err);
        } finally {
            setLoading(false);
        }
    };

    // Apply date preset
    const applyDatePreset = (preset: string) => {
        setDatePreset(preset);
        const today = new Date();
        switch (preset) {
            case 'today':
                setStartDate(format(startOfDay(today), 'yyyy-MM-dd'));
                setEndDate(format(endOfDay(today), 'yyyy-MM-dd'));
                break;
            case '7days':
                setStartDate(format(subDays(today, 7), 'yyyy-MM-dd'));
                setEndDate(format(today, 'yyyy-MM-dd'));
                break;
            case '30days':
                setStartDate(format(subDays(today, 30), 'yyyy-MM-dd'));
                setEndDate(format(today, 'yyyy-MM-dd'));
                break;
            case '90days':
                setStartDate(format(subDays(today, 90), 'yyyy-MM-dd'));
                setEndDate(format(today, 'yyyy-MM-dd'));
                break;
            case 'custom':
                // Keep current dates for custom
                break;
            default:
                setStartDate('');
                setEndDate('');
        }
    };

    // CSV Export function
    const handleExportCSV = async () => {
        try {
            setExporting(true);
            const csvData = filteredLogs.map(log => ({
                'Date': format(parseISO(log.createdAt), 'yyyy-MM-dd HH:mm:ss'),
                'Action': log.action,
                'Resource': log.resource,
                'Resource ID': log.resourceId || '-',
                'User': log.user?.name || log.userId || '-',
                'IP Address': log.ipAddress || '-',
                'Status': log.status || 'success',
                'Changes': log.changes ? JSON.stringify(log.changes) : '-'
            }));

            const headers = Object.keys(csvData[0] || {});
            const csvContent = [
                headers.join(','),
                ...csvData.map(row => headers.map(h => `"${String((row as any)[h]).replace(/"/g, '""')}"`).join(','))
            ].join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `activity-log-${format(new Date(), 'yyyy-MM-dd')}.csv`;
            link.click();
        } catch (err) {
            console.error('Export failed:', err);
        } finally {
            setExporting(false);
        }
    };

    const fetchSummary = async () => {
        try {
            const res = await auditLogApi.getSummary(7);
            setSummary(res.data.data);
        } catch (err) {
            console.error('Failed to fetch summary:', err);
        }
    };

    const fetchFilters = async () => {
        try {
            const res = await auditLogApi.getActionTypes();
            setAvailableFilters(res.data.data || { actions: [], resources: [] });
        } catch (err) {
            console.error('Failed to fetch filters:', err);
        }
    };

    // Filter logs by search
    const filteredLogs = useMemo(() => {
        if (!searchQuery) return logs;
        const query = searchQuery.toLowerCase();
        return logs.filter(log =>
            log.action?.toLowerCase().includes(query) ||
            log.resource?.toLowerCase().includes(query) ||
            log.resourceId?.toLowerCase().includes(query) ||
            log.ipAddress?.includes(query)
        );
    }, [logs, searchQuery]);

    // Group filtered logs
    const groupedLogs = useMemo(() => groupLogsByDate(filteredLogs), [filteredLogs]);

    // Activity chart data (last 7 days mock - would need backend support)
    const activityChartData = useMemo(() => {
        const dailyCounts: Record<string, number> = {};
        filteredLogs.forEach(log => {
            try {
                const date = format(parseISO(log.createdAt), 'MMM dd');
                dailyCounts[date] = (dailyCounts[date] || 0) + 1;
            } catch { }
        });
        return Object.entries(dailyCounts).slice(-7).map(([date, count]) => ({ date, count }));
    }, [filteredLogs]);

    // Pie chart data from summary
    const pieData = useMemo(() => {
        if (!summary?.byAction) return [];
        return summary.byAction.slice(0, 6).map((item: any, idx: number) => ({
            name: item.action,
            value: item.count,
            fill: PIE_COLORS[idx % PIE_COLORS.length]
        }));
    }, [summary]);

    const clearFilters = () => {
        setActionFilter('');
        setResourceFilter('');
        setSearchQuery('');
        setStartDate('');
        setEndDate('');
        setDatePreset('7days');
    };

    const hasActiveFilters = actionFilter || resourceFilter || searchQuery || startDate || endDate;

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-16 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <div className={cn("p-2.5 rounded-xl", isDark ? "bg-violet-900/30" : "bg-violet-100")}>
                            <Shield className="text-violet-500" size={22} />
                        </div>
                        <div>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Activity Log</h1>
                            <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>
                                Monitor all actions and changes in your organization
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <Search className={cn("absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4", isDark ? "text-gray-500" : "text-gray-400")} />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search activities..."
                                className={cn("pl-9 w-64 h-9", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "")}
                            />
                            {searchQuery && (
                                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2">
                                    <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                                </button>
                            )}
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowFilters(!showFilters)}
                            className={cn("h-9", isDark ? "border-[#2d3136] hover:bg-[#2d3136]" : "", showFilters && "bg-blue-50 border-blue-200")}
                        >
                            <Filter className="w-4 h-4 mr-1.5" />
                            Filters
                            {hasActiveFilters && (
                                <Badge className="ml-1.5 h-5 w-5 p-0 flex items-center justify-center bg-blue-500 text-white text-[10px]">
                                    {[actionFilter, resourceFilter, searchQuery].filter(Boolean).length}
                                </Badge>
                            )}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={fetchLogs} disabled={loading} className={cn("h-9", isDark ? "text-gray-300 hover:bg-[#2d3136]" : "")}>
                            <RefreshCcw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                {/* Filters Panel */}
                <AnimatePresence>
                    {showFilters && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className={cn("overflow-hidden border-b", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                        >
                            <div className="p-4 space-y-3">
                                {/* Row 1: Date Presets */}
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <CalendarRange className={cn("w-4 h-4", isDark ? "text-gray-500" : "text-gray-400")} />
                                        <span className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-600")}>Period:</span>
                                        <div className="flex gap-1.5">
                                            {[
                                                { key: 'today', label: 'Today' },
                                                { key: '7days', label: '7 Days' },
                                                { key: '30days', label: '30 Days' },
                                                { key: '90days', label: '90 Days' },
                                                { key: 'custom', label: 'Custom' }
                                            ].map(preset => (
                                                <button
                                                    key={preset.key}
                                                    onClick={() => applyDatePreset(preset.key)}
                                                    className={cn(
                                                        "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                                                        datePreset === preset.key
                                                            ? "bg-violet-500 text-white shadow-sm"
                                                            : isDark ? "bg-[#1a1d21] text-gray-400 hover:text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                                    )}
                                                >
                                                    {preset.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    {datePreset === 'custom' && (
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="date"
                                                value={startDate}
                                                onChange={(e) => setStartDate(e.target.value)}
                                                className={cn("px-2 py-1.5 rounded-lg border text-xs", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300")}
                                            />
                                            <span className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>to</span>
                                            <input
                                                type="date"
                                                value={endDate}
                                                onChange={(e) => setEndDate(e.target.value)}
                                                className={cn("px-2 py-1.5 rounded-lg border text-xs", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300")}
                                            />
                                        </div>
                                    )}
                                    <div className="ml-auto flex items-center gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleExportCSV}
                                            disabled={exporting || filteredLogs.length === 0}
                                            className={cn("h-8 text-xs", isDark ? "border-[#2d3136] hover:bg-[#2d3136]" : "")}
                                        >
                                            <FileSpreadsheet className={cn("w-3.5 h-3.5 mr-1.5", exporting && "animate-pulse")} />
                                            {exporting ? 'Exporting...' : 'Export CSV'}
                                        </Button>
                                    </div>
                                </div>

                                {/* Row 2: Action & Resource Filters */}
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <span className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-600")}>Action:</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {['create', 'update', 'delete', 'view', 'login', 'logout'].map(action => {
                                                const config = actionColors[action] || actionColors.default;
                                                const isActive = actionFilter === action;
                                                return (
                                                    <button
                                                        key={action}
                                                        onClick={() => setActionFilter(isActive ? '' : action)}
                                                        className={cn(
                                                            "px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-all",
                                                            isActive
                                                                ? `bg-gradient-to-r ${config.gradient} text-white shadow-sm`
                                                                : isDark ? "bg-[#1a1d21] text-gray-400 hover:text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                                        )}
                                                    >
                                                        {action}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <div className={cn("h-5 w-px", isDark ? "bg-[#2d3136]" : "bg-gray-200")}></div>
                                    <div className="flex items-center gap-2">
                                        <span className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-600")}>Resource:</span>
                                        <select
                                            value={resourceFilter}
                                            onChange={(e) => setResourceFilter(e.target.value)}
                                            className={cn("px-3 py-1.5 rounded-lg border text-xs font-medium", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300")}
                                        >
                                            <option value="">All Resources</option>
                                            {availableFilters.resources.map(resource => (
                                                <option key={resource} value={resource}>{resource}</option>
                                            ))}
                                        </select>
                                    </div>
                                    {hasActiveFilters && (
                                        <Button variant="ghost" size="sm" onClick={clearFilters} className="ml-auto text-xs text-gray-500 hover:text-gray-700">
                                            <X className="w-3 h-3 mr-1" />Clear All
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-7xl mx-auto space-y-6">
                        {/* Stats Row */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                                className={cn(
                                    "p-5 rounded-2xl border relative overflow-hidden",
                                    isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136]" : "bg-gradient-to-br from-white to-gray-50 border-gray-200"
                                )}>
                                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/10 rounded-full -mr-12 -mt-12"></div>
                                <div className="relative">
                                    <div className="flex items-center gap-2 mb-3">
                                        <div className="p-2 rounded-lg bg-blue-500/20">
                                            <Activity className="w-4 h-4 text-blue-500" />
                                        </div>
                                        <p className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Total Actions (7d)</p>
                                    </div>
                                    <p className={cn("text-3xl font-bold", isDark ? "text-white" : "text-gray-900")}>{summary?.total || 0}</p>
                                    <div className="flex items-center gap-1 mt-1">
                                        <TrendingUp className="w-3 h-3 text-emerald-500" />
                                        <span className="text-xs text-emerald-500">+12% from last week</span>
                                    </div>
                                </div>
                            </motion.div>

                            {summary?.byAction?.slice(0, 3).map((item: any, idx: number) => {
                                const config = actionColors[item.action] || actionColors.default;
                                const Icon = actionIcons[item.action] || actionIcons.default;
                                return (
                                    <motion.div
                                        key={item.action}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.1 * (idx + 1) }}
                                        className={cn(
                                            "p-5 rounded-2xl border relative overflow-hidden cursor-pointer transition-transform hover:scale-[1.02]",
                                            isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136]" : "bg-gradient-to-br from-white to-gray-50 border-gray-200",
                                            actionFilter === item.action && "ring-2 ring-blue-500"
                                        )}
                                        onClick={() => setActionFilter(actionFilter === item.action ? '' : item.action)}
                                    >
                                        <div className="relative">
                                            <div className="flex items-center gap-2 mb-3">
                                                <div className={cn("p-2 rounded-lg", config.bg)}>
                                                    <Icon className={cn("w-4 h-4", config.color)} />
                                                </div>
                                                <p className={cn("text-sm font-medium capitalize", isDark ? "text-gray-400" : "text-gray-500")}>{item.action}</p>
                                            </div>
                                            <p className={cn("text-3xl font-bold", isDark ? "text-white" : "text-gray-900")}>{item.count}</p>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>

                        {/* Charts Row */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Activity Trend Chart */}
                            {activityChartData.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.2 }}
                                    className={cn("lg:col-span-2 p-6 rounded-2xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Activity Trend</h3>
                                            <p className={cn("text-xs mt-0.5", isDark ? "text-gray-400" : "text-gray-500")}>Actions over time</p>
                                        </div>
                                        <Badge variant="outline" className={isDark ? "border-[#2d3136]" : ""}>Last 7 days</Badge>
                                    </div>
                                    <ResponsiveContainer width="100%" height={180}>
                                        <AreaChart data={activityChartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                                            <defs>
                                                <linearGradient id="activityGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
                                                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#2d3136' : '#e5e7eb'} vertical={false} />
                                            <XAxis dataKey="date" tick={{ fontSize: 10, fill: isDark ? '#6b7280' : '#9ca3af' }} axisLine={false} tickLine={false} />
                                            <YAxis tick={{ fontSize: 10, fill: isDark ? '#6b7280' : '#9ca3af' }} axisLine={false} tickLine={false} />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: isDark ? '#232629' : '#fff',
                                                    border: 'none',
                                                    borderRadius: '12px',
                                                    boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
                                                }}
                                            />
                                            <Area type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} fill="url(#activityGradient)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </motion.div>
                            )}

                            {/* Action Distribution */}
                            {pieData.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.3 }}
                                    className={cn("p-6 rounded-2xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                                >
                                    <h3 className={cn("font-semibold mb-1", isDark ? "text-white" : "text-gray-900")}>Action Distribution</h3>
                                    <p className={cn("text-xs mb-3", isDark ? "text-gray-400" : "text-gray-500")}>By type</p>
                                    <ResponsiveContainer width="100%" height={140}>
                                        <PieChart>
                                            <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={2} dataKey="value" stroke="none">
                                                {pieData.map((entry: any, index: number) => (
                                                    <Cell key={`cell-${index}`} fill={entry.fill} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: isDark ? '#232629' : '#fff',
                                                    border: 'none',
                                                    borderRadius: '8px'
                                                }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                                        {pieData.slice(0, 4).map((item: any, idx: number) => (
                                            <div key={idx} className="flex items-center gap-1.5 text-xs">
                                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.fill }}></div>
                                                <span className={cn("capitalize truncate", isDark ? "text-gray-400" : "text-gray-600")}>{item.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </div>

                        {/* Activity Timeline */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                            className={cn("rounded-2xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                        >
                            <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                <div>
                                    <h2 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Activity Timeline</h2>
                                    <p className={cn("text-xs mt-0.5", isDark ? "text-gray-400" : "text-gray-500")}>
                                        {filteredLogs.length} activities {hasActiveFilters && '(filtered)'}
                                    </p>
                                </div>
                                {hasActiveFilters && (
                                    <Badge className="bg-blue-100 text-blue-600">
                                        Filtered
                                    </Badge>
                                )}
                            </div>

                            {loading ? (
                                <div className="flex items-center justify-center py-20">
                                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                                </div>
                            ) : filteredLogs.length === 0 ? (
                                <div className="text-center py-20">
                                    <Activity size={48} className="mx-auto text-gray-400 mb-4" />
                                    <p className={cn("text-lg font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                                        {hasActiveFilters ? 'No activities match your filters' : 'No activity logs found'}
                                    </p>
                                    {hasActiveFilters && (
                                        <Button variant="link" onClick={clearFilters} className="mt-2">Clear filters</Button>
                                    )}
                                </div>
                            ) : (
                                <div className="max-h-[500px] overflow-y-auto">
                                    {Object.entries(groupedLogs).map(([date, dateLogs]) => (
                                        <div key={date}>
                                            {/* Date Header */}
                                            <div className={cn("sticky top-0 px-5 py-2 text-xs font-semibold uppercase tracking-wide z-10",
                                                isDark ? "bg-[#1a1d21] text-gray-500" : "bg-gray-50 text-gray-500"
                                            )}>
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="w-3 h-3" />
                                                    {date}
                                                </div>
                                            </div>

                                            {/* Logs for this date */}
                                            <div className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-100")}>
                                                {dateLogs.map((log: any, idx: number) => {
                                                    const config = actionColors[log.action] || actionColors.default;
                                                    const Icon = actionIcons[log.action] || actionIcons.default;
                                                    const isExpanded = selectedLog === log.id;

                                                    return (
                                                        <motion.div
                                                            key={log.id}
                                                            initial={{ opacity: 0 }}
                                                            animate={{ opacity: 1 }}
                                                            transition={{ delay: idx * 0.02 }}
                                                            className={cn(
                                                                "relative group transition-colors cursor-pointer",
                                                                isDark ? "hover:bg-[#2d3136]/50" : "hover:bg-gray-50"
                                                            )}
                                                            onClick={() => setSelectedLog(isExpanded ? null : log.id)}
                                                        >
                                                            <div className="p-4 pl-5 flex items-start gap-4">
                                                                {/* Timeline indicator */}
                                                                <div className="relative">
                                                                    <div className={cn(
                                                                        "w-10 h-10 rounded-xl flex items-center justify-center",
                                                                        config.bg
                                                                    )}>
                                                                        <Icon className={cn("w-4 h-4", config.color)} />
                                                                    </div>
                                                                    {/* Connecting line */}
                                                                    {idx < dateLogs.length - 1 && (
                                                                        <div className={cn("absolute top-12 left-1/2 -translate-x-1/2 w-0.5 h-8", isDark ? "bg-[#2d3136]" : "bg-gray-200")}></div>
                                                                    )}
                                                                </div>

                                                                {/* Content */}
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <span className={cn("font-semibold capitalize", isDark ? "text-white" : "text-gray-900")}>
                                                                            {log.action}
                                                                        </span>
                                                                        <span className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>on</span>
                                                                        <Badge variant="outline" className={cn("font-medium", isDark ? "border-[#2d3136] text-blue-400" : "text-blue-600")}>
                                                                            {log.resource}
                                                                        </Badge>
                                                                        {log.resourceId && (
                                                                            <span className={cn("text-xs font-mono px-1.5 py-0.5 rounded", isDark ? "bg-[#1a1d21] text-gray-500" : "bg-gray-100 text-gray-500")}>
                                                                                #{log.resourceId.slice(-8)}
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                    <div className="flex items-center gap-4 mt-2 text-xs">
                                                                        <span className={cn("flex items-center gap-1.5", isDark ? "text-gray-500" : "text-gray-500")}>
                                                                            <Clock size={12} />
                                                                            {formatTime(log.createdAt)}
                                                                        </span>
                                                                        {log.ipAddress && (
                                                                            <span className={cn("flex items-center gap-1", isDark ? "text-gray-500" : "text-gray-500")}>
                                                                                <Zap size={10} />
                                                                                {log.ipAddress}
                                                                            </span>
                                                                        )}
                                                                        <Badge className={cn(
                                                                            "text-[10px] h-5",
                                                                            log.status === 'success'
                                                                                ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                                                                                : "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
                                                                        )}>
                                                                            {log.status === 'success' && <CheckCircle className="w-3 h-3 mr-1" />}
                                                                            {log.status === 'failed' && <AlertTriangle className="w-3 h-3 mr-1" />}
                                                                            {log.status}
                                                                        </Badge>
                                                                    </div>

                                                                    {/* Expanded Details */}
                                                                    <AnimatePresence>
                                                                        {isExpanded && log.changes && (
                                                                            <motion.div
                                                                                initial={{ height: 0, opacity: 0 }}
                                                                                animate={{ height: 'auto', opacity: 1 }}
                                                                                exit={{ height: 0, opacity: 0 }}
                                                                                className="mt-3 overflow-hidden"
                                                                            >
                                                                                <div className={cn("p-3 rounded-lg text-xs font-mono", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
                                                                                    <p className={cn("mb-2 font-sans font-medium", isDark ? "text-gray-400" : "text-gray-600")}>Changes:</p>
                                                                                    <pre className={cn("whitespace-pre-wrap", isDark ? "text-gray-300" : "text-gray-700")}>
                                                                                        {JSON.stringify(log.changes, null, 2)}
                                                                                    </pre>
                                                                                </div>
                                                                            </motion.div>
                                                                        )}
                                                                    </AnimatePresence>
                                                                </div>

                                                                {/* Expand indicator */}
                                                                <ChevronDown className={cn(
                                                                    "w-4 h-4 transition-transform",
                                                                    isDark ? "text-gray-500" : "text-gray-400",
                                                                    isExpanded && "rotate-180"
                                                                )} />
                                                            </div>
                                                        </motion.div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    </div>
                </main>
            </div>
        </div>
    );
}
