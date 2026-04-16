'use client';

import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { timeTrackingApi, teamApi } from '@/lib/api-client';
import {
    Plus, Search, RefreshCcw, Loader2, MoreVertical,
    Clock, Play, Square, Calendar, Timer,
    Trash2, Edit, BarChart3, Download, Filter,
    ChevronLeft, ChevronRight, Users, TrendingUp, DollarSign
} from 'lucide-react';
import { format, startOfWeek, endOfWeek, subWeeks, addWeeks, parseISO, isWithinInterval } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function TimeTrackingPage() {
    const { user, activeCompany, loading: authLoading, hasPermission } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const isAdmin = (user as any)?.role === 'admin' || (user as any)?.role === 'ADMIN';

    const [entries, setEntries] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [runningTimer, setRunningTimer] = useState<any>(null);
    const [elapsedTime, setElapsedTime] = useState(0);
    const [totals, setTotals] = useState<any>({ totalHours: 0, totalBillable: 0 });
    const [showQuickAdd, setShowQuickAdd] = useState(false);
    const [quickTask, setQuickTask] = useState('');
    const timerRef = useRef<any>(null);

    // Enhanced filtering
    const [currentWeek, setCurrentWeek] = useState(new Date());
    const [datePreset, setDatePreset] = useState('thisWeek');
    const [employeeFilter, setEmployeeFilter] = useState('');
    const [employees, setEmployees] = useState<any[]>([]);
    const [exporting, setExporting] = useState(false);
    const [showFilters, setShowFilters] = useState(false);

    // Calculate week bounds
    const weekStart = useMemo(() => startOfWeek(currentWeek, { weekStartsOn: 1 }), [currentWeek]);
    const weekEnd = useMemo(() => endOfWeek(currentWeek, { weekStartsOn: 1 }), [currentWeek]);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchEntries();
            checkRunningTimer();
            if (isAdmin) fetchEmployees();
        }
    }, [user, activeCompany, weekStart, weekEnd, employeeFilter]);

    useEffect(() => {
        if (runningTimer) {
            timerRef.current = setInterval(() => {
                const startTime = new Date(runningTimer.timerStarted).getTime();
                const now = Date.now();
                setElapsedTime(Math.floor((now - startTime) / 1000));
            }, 1000);
        }
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [runningTimer]);

    const fetchEntries = async () => {
        try {
            setLoading(true);
            const params: any = {
                page: 1,
                limit: 100,
                startDate: format(weekStart, 'yyyy-MM-dd'),
                endDate: format(weekEnd, 'yyyy-MM-dd')
            };
            if (employeeFilter) params.employeeId = employeeFilter;
            const res = await timeTrackingApi.getAll(params);
            setEntries(res.data.data || []);
            setTotals(res.data.totals || { totalHours: 0, totalBillable: 0 });
        } catch (err) {
            console.error('Failed to fetch time entries:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchEmployees = async () => {
        try {
            const res = await teamApi.getEmployees();
            setEmployees(res.data.data || res.data || []);
        } catch (err) {
            console.error('Failed to fetch employees:', err);
        }
    };

    const checkRunningTimer = async () => {
        try {
            const res = await timeTrackingApi.getRunningTimer();
            if (res.data.hasRunningTimer) setRunningTimer(res.data.data);
        } catch (err) {
            console.error('Failed to check running timer:', err);
        }
    };

    const handleStartTimer = async () => {
        try {
            const res = await timeTrackingApi.startTimer({ taskName: quickTask || 'Untitled Task' });
            setRunningTimer(res.data.data);
            setQuickTask('');
            setShowQuickAdd(false);
        } catch (err) {
            console.error('Failed to start timer:', err);
        }
    };

    const handleStopTimer = async () => {
        if (!runningTimer) return;
        try {
            await timeTrackingApi.stopTimer(runningTimer.id);
            setRunningTimer(null);
            setElapsedTime(0);
            fetchEntries();
        } catch (err) {
            console.error('Failed to stop timer:', err);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this time entry?')) return;
        try {
            await timeTrackingApi.delete(id);
            fetchEntries();
        } catch (err) {
            console.error('Failed to delete entry:', err);
        }
    };

    // Week navigation
    const goToPreviousWeek = () => setCurrentWeek(subWeeks(currentWeek, 1));
    const goToNextWeek = () => setCurrentWeek(addWeeks(currentWeek, 1));
    const goToThisWeek = () => setCurrentWeek(new Date());

    // Enhanced stats calculations
    const todayEntries = useMemo(() => {
        const today = format(new Date(), 'yyyy-MM-dd');
        return entries.filter(e => format(new Date(e.date), 'yyyy-MM-dd') === today);
    }, [entries]);

    const todayHours = useMemo(() => {
        return todayEntries.reduce((sum, e) => sum + (e.duration || 0), 0) / 60;
    }, [todayEntries]);

    const billableEntries = useMemo(() => entries.filter(e => e.isBillable), [entries]);
    const nonBillableHours = useMemo(() => {
        return entries.filter(e => !e.isBillable).reduce((sum, e) => sum + (e.duration || 0), 0) / 60;
    }, [entries]);

    // CSV Export
    const handleExportCSV = async () => {
        try {
            setExporting(true);
            const csvData = entries.map(entry => ({
                'Date': format(new Date(entry.date), 'yyyy-MM-dd'),
                'Task': entry.taskName || 'Untitled',
                'Description': entry.description || '-',
                'Project': entry.project?.name || '-',
                'Customer': entry.customer?.name || '-',
                'Duration (mins)': entry.duration || 0,
                'Duration (hours)': ((entry.duration || 0) / 60).toFixed(2),
                'Billable': entry.isBillable ? 'Yes' : 'No',
                'Hourly Rate': entry.hourlyRate || 0,
                'Billable Amount': entry.billableAmount || 0,
            }));

            const headers = Object.keys(csvData[0] || {});
            const csvContent = [
                headers.join(','),
                ...csvData.map(row => headers.map(h => `"${String((row as any)[h]).replace(/"/g, '""')}"`).join(','))
            ].join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `time-entries-${format(weekStart, 'yyyy-MM-dd')}-to-${format(weekEnd, 'yyyy-MM-dd')}.csv`;
            link.click();
        } catch (err) {
            console.error('Export failed:', err);
        } finally {
            setExporting(false);
        }
    };

    const formatDuration = (minutes: number) => {
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return h > 0 ? `${h}h ${m}m` : `${m}m`;
    };

    const formatElapsedTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const formatAmount = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);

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
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Time Tracking</h1>
                        {/* Week Navigator */}
                        <div className="flex items-center gap-1 ml-4">
                            <button onClick={goToPreviousWeek} className={cn("p-1.5 rounded-lg", isDark ? "hover:bg-[#2d3136] text-gray-400" : "hover:bg-gray-100 text-gray-600")}>
                                <ChevronLeft size={18} />
                            </button>
                            <button onClick={goToThisWeek} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium", isDark ? "bg-[#2d3136] text-white" : "bg-gray-100 text-gray-700")}>
                                {format(weekStart, 'MMM d')} - {format(weekEnd, 'MMM d, yyyy')}
                            </button>
                            <button onClick={goToNextWeek} className={cn("p-1.5 rounded-lg", isDark ? "hover:bg-[#2d3136] text-gray-400" : "hover:bg-gray-100 text-gray-600")}>
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Employee Filter (Admin only) */}
                        {isAdmin && employees.length > 0 && (
                            <select
                                value={employeeFilter}
                                onChange={(e) => setEmployeeFilter(e.target.value)}
                                className={cn("px-3 py-1.5 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300")}
                            >
                                <option value="">All Employees</option>
                                {employees.map((emp: any) => (
                                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                                ))}
                            </select>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleExportCSV}
                            disabled={exporting || entries.length === 0}
                            className={cn("h-8", isDark ? "border-[#2d3136] hover:bg-[#2d3136]" : "")}
                        >
                            <Download className={cn("w-4 h-4 mr-1.5", exporting && "animate-pulse")} />
                            {exporting ? 'Exporting...' : 'Export'}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={fetchEntries} disabled={loading} className={cn("h-8", isDark ? "text-gray-300 hover:bg-[#2d3136]" : "")}>
                            <RefreshCcw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </Button>
                        <Button size="sm" className="h-8" onClick={() => setShowQuickAdd(true)}>
                            <Plus className="w-4 h-4 mr-1.5" />New Entry
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Running Timer Widget */}
                    <AnimatePresence>
                        {runningTimer && (
                            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                                className="p-5 rounded-xl border mb-6 bg-gradient-to-r from-blue-600 to-blue-700 border-blue-500 text-white">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-white/20 rounded-full"><Timer className="animate-pulse" size={24} /></div>
                                        <div>
                                            <p className="text-sm text-blue-100">Timer Running</p>
                                            <p className="text-xl font-bold">{runningTimer.taskName || 'Untitled Task'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-6">
                                        <div className="text-3xl font-mono font-bold">{formatElapsedTime(elapsedTime)}</div>
                                        <button onClick={handleStopTimer} className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium">
                                            <Square size={16} />Stop
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Quick Start Timer Modal */}
                    <AnimatePresence>
                        {showQuickAdd && !runningTimer && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowQuickAdd(false)}>
                                <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
                                    onClick={e => e.stopPropagation()} className={cn("p-6 rounded-2xl w-full max-w-md", isDark ? "bg-[#232629]" : "bg-white")}>
                                    <h2 className={cn("text-lg font-bold mb-4", isDark ? "text-white" : "text-gray-900")}>Start Timer</h2>
                                    <input type="text" placeholder="What are you working on?" value={quickTask} onChange={(e) => setQuickTask(e.target.value)} autoFocus
                                        className={cn("w-full px-4 py-3 rounded-lg border text-lg mb-4", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300 text-gray-900")} />
                                    <div className="flex gap-3">
                                        <button onClick={() => setShowQuickAdd(false)} className={cn("flex-1 py-2 rounded-lg border font-medium", isDark ? "border-[#2d3136] text-gray-300" : "border-gray-300 text-gray-600")}>Cancel</button>
                                        <button onClick={handleStartTimer} className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2">
                                            <Play size={18} />Start Timer
                                        </button>
                                    </div>
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                        {/* Weekly Hours */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center gap-3">
                                <div className={cn("p-3 rounded-lg", isDark ? "bg-blue-900/30" : "bg-blue-100")}>
                                    <Clock className="text-blue-500" size={20} />
                                </div>
                                <div>
                                    <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>This Week</p>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{totals.totalHours?.toFixed(1) || '0'}h</p>
                                </div>
                            </div>
                        </motion.div>

                        {/* Today Hours */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
                            className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center gap-3">
                                <div className={cn("p-3 rounded-lg", isDark ? "bg-violet-900/30" : "bg-violet-100")}>
                                    <TrendingUp className="text-violet-500" size={20} />
                                </div>
                                <div>
                                    <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Today</p>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{todayHours.toFixed(1)}h</p>
                                </div>
                            </div>
                        </motion.div>

                        {/* Billable Amount */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                            className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center gap-3">
                                <div className={cn("p-3 rounded-lg", isDark ? "bg-green-900/30" : "bg-green-100")}>
                                    <DollarSign className="text-green-500" size={20} />
                                </div>
                                <div>
                                    <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Billable</p>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{formatAmount(totals.totalBillable)}</p>
                                </div>
                            </div>
                        </motion.div>

                        {/* Entry Count */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
                            className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center gap-3">
                                <div className={cn("p-3 rounded-lg", isDark ? "bg-orange-900/30" : "bg-orange-100")}>
                                    <Calendar className="text-orange-500" size={20} />
                                </div>
                                <div>
                                    <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Entries</p>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{entries.length}</p>
                                </div>
                            </div>
                        </motion.div>
                    </div>

                    {/* Time Entries Table */}
                    <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                        <div className={cn("p-4 flex items-center gap-4 border-b", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                            <div className="relative flex-1">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input type="text" placeholder="Search entries..."
                                    className={cn("w-full pl-9 pr-4 py-2 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300 text-gray-900")} />
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
                        ) : entries.length === 0 ? (
                            <div className="text-center py-20">
                                <Clock size={48} className="mx-auto text-gray-400 mb-4" />
                                <p className={cn("text-lg font-medium", isDark ? "text-gray-300" : "text-gray-700")}>No time entries yet</p>
                                <p className={cn("text-sm mt-1", isDark ? "text-gray-500" : "text-gray-500")}>Start a timer or add a manual entry</p>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead className={cn("text-xs uppercase", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600")}>
                                    <tr>
                                        <th className="px-4 py-3 text-left">Task</th>
                                        <th className="px-4 py-3 text-left">Project</th>
                                        <th className="px-4 py-3 text-left">Date</th>
                                        <th className="px-4 py-3 text-right">Duration</th>
                                        <th className="px-4 py-3 text-center">Billable</th>
                                        <th className="px-4 py-3 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-200")}>
                                    {entries.map((entry) => (
                                        <tr key={entry.id} className={cn("transition-colors", isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")}>
                                            <td className="px-4 py-3">
                                                <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{entry.taskName || 'Untitled'}</p>
                                                {entry.description && <p className={cn("text-xs mt-0.5", isDark ? "text-gray-400" : "text-gray-500")}>{entry.description.slice(0, 50)}</p>}
                                            </td>
                                            <td className="px-4 py-3"><p className={isDark ? "text-gray-300" : "text-gray-600"}>{entry.project?.name || '-'}</p></td>
                                            <td className="px-4 py-3"><p className={isDark ? "text-gray-300" : "text-gray-600"}>{entry.date ? format(new Date(entry.date), 'dd MMM yyyy') : '-'}</p></td>
                                            <td className={cn("px-4 py-3 text-right font-mono font-medium", isDark ? "text-white" : "text-gray-900")}>{formatDuration(entry.duration || 0)}</td>
                                            <td className="px-4 py-3 text-center">
                                                {entry.isBillable ? (
                                                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-600">{formatAmount(entry.billableAmount)}</span>
                                                ) : <span className="text-gray-400">-</span>}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <button className={cn("p-1.5 rounded-lg", isDark ? "hover:bg-[#3d4148]" : "hover:bg-gray-100")}><MoreVertical size={16} /></button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem><Edit size={14} className="mr-2" />Edit</DropdownMenuItem>
                                                        <DropdownMenuItem onClick={() => handleDelete(entry.id)} className="text-red-500"><Trash2 size={14} className="mr-2" />Delete</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
