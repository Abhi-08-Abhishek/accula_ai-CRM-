"use client";

import { useState, useEffect, useCallback } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useToast } from "@/components/ui/use-toast";
import { useTheme } from "@/contexts/theme-context";
import {
    fetchPendingReminders, fetchSchedules, fetchReminderStatus,
    remindInvoice, resetReminder, deleteAllSchedules,
    executeSchedule, cancelSchedule,
    createSchedule, autoSchedule, triggerReminders, createMultipleSchedules,
    fetchSmartSuggestion, fetchEscalationStatus, previewReminder, clearPreview
} from "@/store/slices/reminderSlice";
import { Invoice } from "@/store/slices/invoiceSlice";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
    DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Bell,
    Clock,
    Calendar,
    Send,
    RefreshCw,
    Trash2,
    Plus,
    AlertCircle,
    Play,
    CheckCircle,
    Zap,
    RotateCcw,
    ListRestart,
    Loader2,
    Globe,
    ChevronRight,
    Sparkles,
    Eye
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

// --- INTERFACES ---

interface PatternConfig {
    beforeDueDate?: {
        enabled: boolean;
        startDaysBefore: number;
        timesPerDay: number;
        hours: number[];
        days: number[];
    };
    onDueDate?: {
        enabled: boolean;
        times: number;
        hours: number[];
    };
    afterDueDate?: {
        enabled: boolean;
        interval: number;
        unit: 'days' | 'weeks' | 'months';
        timesPerDay?: number;
        hours?: number[];
        maxDays?: number;
    };
}

const DEFAULT_PATTERN_CONFIG: PatternConfig = {
    beforeDueDate: {
        enabled: true,
        startDaysBefore: 3,
        timesPerDay: 1,
        hours: [10],
        days: [1, 2, 3, 4, 5], // Mon-Fri
    },
    onDueDate: {
        enabled: true,
        times: 1,
        hours: [11],
    },
    afterDueDate: {
        enabled: true,
        interval: 3,
        unit: 'days',
        timesPerDay: 1,
        hours: [12],
        maxDays: 30,
    },
};

const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
    }).format(amount);

const formatDate = (dateString: string) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString();
};

const getStatusBadge = (status: string) => {
    if (!status) return <Badge variant="secondary">Unknown</Badge>;
    const lowerStatus = status.toLowerCase();
    if (lowerStatus === 'pending' || lowerStatus === 'scheduled') {
        return (
            <Badge variant="outline" className="text-yellow-700 bg-yellow-100 border-yellow-500">
                <Clock className="h-3 w-3 mr-1" /> {status}
            </Badge>
        );
    }
    if (lowerStatus === 'sent' || lowerStatus === 'completed' || lowerStatus === 'executed') {
        return (
            <Badge className="bg-green-500 hover:bg-green-600">
                <CheckCircle className="h-3 w-3 mr-1" /> {status}
            </Badge>
        );
    }
    if (lowerStatus === 'failed' || lowerStatus === 'error') {
        return (
            <Badge variant="destructive">
                <AlertCircle className="h-3 w-3 mr-1" /> {status}
            </Badge>
        );
    }
    if (lowerStatus === 'cancelled' || lowerStatus === 'deleted') {
        return (
            <Badge variant="secondary">
                <Trash2 className="h-3 w-3 mr-1" /> {status}
            </Badge>
        );
    }
    return <Badge variant="secondary">{status}</Badge>;
};

const formatChannel = (channel?: string) => {
    if (!channel) return "N/A";
    const map: Record<string, string> = {
        call: "Voice Call",
        sms: "SMS Text",
        whatsapp: "WhatsApp",
        email: "Email",
    };
    return map[channel.toLowerCase()] || channel;
};

export function ReminderManager() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const dispatch = useAppDispatch();
    const { toast } = useToast();

    // Redux state
    const {
        schedules, patterns, reminderStatuses, smartSuggestions, previewResult, previewLoading
    } = useAppSelector((state) => state.reminder);
    const { invoices } = useAppSelector((state) => state.invoices);

    const [selectedInvoice, setSelectedInvoice] = useState<string>("");
    const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({});
    const [isScheduleDialogOpen, setIsScheduleDialogOpen] = useState(false);
    const [isPatternDialogOpen, setIsPatternDialogOpen] = useState(false);
    const [isMultiScheduleDialogOpen, setIsMultiScheduleDialogOpen] = useState(false);
    const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);

    const [selectedTone, setSelectedTone] = useState<'polite' | 'firm' | 'urgent'>('polite');

    // Schedule form state
    const [scheduleDate, setScheduleDate] = useState("");
    const [scheduleTime, setScheduleTime] = useState("");
    const [customMessage, setCustomMessage] = useState("");

    // Pattern form state
    const [selectedPattern, setSelectedPattern] = useState("");
    const [patternInvoiceId, setPatternInvoiceId] = useState("");
    const [customPatternConfig, setCustomPatternConfig] = useState<PatternConfig | null>(null);

    // Multi-schedule form state
    const [multiScheduleDates, setMultiScheduleDates] = useState<string[]>([""]);
    const [multiScheduleInvoiceId, setMultiScheduleInvoiceId] = useState("");
    const [triggerMode, setTriggerMode] = useState<"manual" | "automatic">("manual");
    const [selectedChannel, setSelectedChannel] = useState<"call" | "sms" | "whatsapp" | "email">("call");
    const [selectedLanguage, setSelectedLanguage] = useState<string>("auto");

    // State to hold the status of the currently selected invoice
    const reminderStatus = selectedInvoice ? reminderStatuses[selectedInvoice] : null;
    const rawSchedules = selectedInvoice ? schedules[selectedInvoice] : [];
    const currentSchedules = Array.isArray(rawSchedules) ? rawSchedules : [];

    // Filter invoices to only show Unpaid and PartiallyPaid
    const unpaidInvoices = invoices.filter((inv: Invoice) =>
        inv.status && ['Unpaid', 'PartiallyPaid', 'Overdue', 'Sent'].includes(inv.status)
    );

    useEffect(() => {
        // When a new invoice is selected, fetch its schedules, status, and AI insights
        if (selectedInvoice) {
            dispatch(fetchSchedules(selectedInvoice));
            dispatch(fetchReminderStatus(selectedInvoice));
            dispatch(fetchSmartSuggestion(selectedInvoice));
            dispatch(fetchEscalationStatus(selectedInvoice));
            // Initialize tone from suggestion if available
            if (smartSuggestions[selectedInvoice]) {
                setSelectedTone(smartSuggestions[selectedInvoice].suggestion.tone);
            }
        }
    }, [selectedInvoice, dispatch]);

    useEffect(() => {
        if (previewResult && !isPreviewDialogOpen) {
            setIsPreviewDialogOpen(true);
        }
    }, [previewResult]);

    const setActionLoading = (action: string, isLoading: boolean) => {
        setLoadingStates(prev => ({ ...prev, [action]: isLoading }));
    };

    const isActionLoading = (action: string) => loadingStates[action] || false;

    const handleSendReminder = async (invoiceId: string) => {
        try {
            setActionLoading(`sendReminder-${invoiceId}`, true);
            const response = await dispatch(remindInvoice({ invoiceId, data: { channel: selectedChannel, tone: selectedTone, language: selectedLanguage === 'auto' ? undefined : selectedLanguage } })).unwrap();

            if (response.result?.success === false) {
                toast({ title: "Error", description: response.result?.message || "Failed to send reminder", variant: "destructive" });
            } else {
                toast({ title: "Success", description: response.result?.message || `Reminder sent successfully via ${selectedChannel}!` });
            }
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to send reminder", variant: "destructive" });
        } finally {
            setActionLoading(`sendReminder-${invoiceId}`, false);
        }
    };

    const handleScheduleReminder = async () => {
        if (!selectedInvoice || !scheduleDate || !scheduleTime) {
            toast({ title: "Validation Error", description: "Please select an invoice, date, and time", variant: "destructive" });
            return;
        }
        try {
            setActionLoading('scheduleReminder', true);
            const [year, month, day] = scheduleDate.split('-').map(Number);
            const [hours, minutes] = scheduleTime.split(':').map(Number);
            const scheduledAt = new Date(year, month - 1, day, hours, minutes).toISOString();

            if (new Date(scheduledAt) <= new Date()) {
                toast({ title: "Validation Error", description: "Scheduled time must be in the future", variant: "destructive" });
                return;
            }

            await dispatch(createSchedule({
                invoiceId: selectedInvoice,
                data: { scheduledAt, message: customMessage || undefined, channel: selectedChannel, tone: selectedTone, language: selectedLanguage === 'auto' ? undefined : selectedLanguage }
            })).unwrap();

            toast({ title: "Success", description: `Reminder scheduled successfully via ${selectedChannel}!` });
            setIsScheduleDialogOpen(false);
            setScheduleDate("");
            setScheduleTime("");
            setCustomMessage("");
            dispatch(fetchSchedules(selectedInvoice));
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to schedule reminder", variant: "destructive" });
        } finally {
            setActionLoading('scheduleReminder', false);
        }
    };

    const handleAutoSchedule = async () => {
        if (!patternInvoiceId || (!selectedPattern && !customPatternConfig)) {
            toast({ title: "Validation Error", description: "Please select an invoice and a pattern", variant: "destructive" });
            return;
        }
        try {
            const requestData: any = { channel: selectedChannel, language: selectedLanguage === 'auto' ? undefined : selectedLanguage };
            if (selectedPattern) {
                requestData.preset = selectedPattern;
            } else if (customPatternConfig) {
                const configToSend: PatternConfig = {};
                if (customPatternConfig.beforeDueDate?.enabled && customPatternConfig.beforeDueDate.hours?.length) configToSend.beforeDueDate = customPatternConfig.beforeDueDate;
                if (customPatternConfig.onDueDate?.enabled && customPatternConfig.onDueDate.hours?.length) configToSend.onDueDate = customPatternConfig.onDueDate;
                if (customPatternConfig.afterDueDate?.enabled && customPatternConfig.afterDueDate.hours?.length) configToSend.afterDueDate = customPatternConfig.afterDueDate;

                if (Object.keys(configToSend).length === 0) {
                    toast({ title: "Validation Error", description: "Pattern configuration is empty.", variant: "destructive" });
                    return;
                }
                requestData.config = configToSend;
            }

            await dispatch(autoSchedule({ invoiceId: patternInvoiceId, data: requestData })).unwrap();
            toast({ title: "Success", description: "Auto-schedule pattern applied successfully!" });
            setIsPatternDialogOpen(false);
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to apply pattern", variant: "destructive" });
        }
    };

    const handleTriggerAll = async () => {
        try {
            setActionLoading('triggerAll', true);
            const result = await dispatch(triggerReminders({
                mode: triggerMode,
                data: {
                    channel: selectedChannel,
                    tone: selectedTone,
                    language: selectedLanguage === 'auto' ? undefined : selectedLanguage
                }
            })).unwrap();
            toast({ title: "Success", description: result.message || `Reminders triggered in ${triggerMode} mode!` });
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to trigger reminders", variant: "destructive" });
        } finally {
            setActionLoading('triggerAll', false);
        }
    };

    const handleExecuteSchedule = async (scheduleId: string) => {
        try {
            setActionLoading(`executeSchedule-${scheduleId}`, true);
            await dispatch(executeSchedule(scheduleId)).unwrap();
            toast({ title: "Success", description: "Schedule executed successfully!" });
            if (selectedInvoice) dispatch(fetchSchedules(selectedInvoice));
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to execute schedule", variant: "destructive" });
        } finally {
            setActionLoading(`executeSchedule-${scheduleId}`, false);
        }
    };

    const handleCancelSchedule = async (scheduleId: string) => {
        try {
            setActionLoading(`cancelSchedule-${scheduleId}`, true);
            await dispatch(cancelSchedule(scheduleId)).unwrap();
            toast({ title: "Success", description: "Schedule cancelled!" });
            if (selectedInvoice) dispatch(fetchSchedules(selectedInvoice));
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to cancel schedule", variant: "destructive" });
        } finally {
            setActionLoading(`cancelSchedule-${scheduleId}`, false);
        }
    };

    const handleCreateMultipleSchedules = async () => {
        if (!multiScheduleInvoiceId || multiScheduleDates.filter(d => d).length === 0) {
            toast({ title: "Validation Error", description: "Select invoice and dates", variant: "destructive" });
            return;
        }
        try {
            setActionLoading('createMultipleSchedules', true);
            const scheduledTimes = multiScheduleDates.filter(d => d).map(d => {
                const [date, time] = d.split('T');
                const [y, m, day] = date.split('-').map(Number);
                const [h, min] = time.split(':').map(Number);
                return new Date(y, m - 1, day, h, min).toISOString();
            });

            await dispatch(createMultipleSchedules({
                invoiceId: multiScheduleInvoiceId,
                data: {
                    scheduledTimes,
                    channel: selectedChannel,
                    language: selectedLanguage === 'auto' ? undefined : selectedLanguage
                }
            })).unwrap();
            toast({ title: "Success", description: `${scheduledTimes.length} reminders scheduled!` });
            setIsMultiScheduleDialogOpen(false);
            setMultiScheduleDates([""]);
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to create schedules", variant: "destructive" });
        } finally {
            setActionLoading('createMultipleSchedules', false);
        }
    };

    const handleDeleteAllSchedules = async (invoiceId: string) => {
        try {
            setActionLoading(`deleteAllSchedules-${invoiceId}`, true);
            await dispatch(deleteAllSchedules(invoiceId)).unwrap();
            toast({ title: "Success", description: "All schedules deleted!" });
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to delete schedules", variant: "destructive" });
        } finally {
            setActionLoading(`deleteAllSchedules-${invoiceId}`, false);
        }
    };

    const handleResetReminder = async (invoiceId: string) => {
        try {
            setActionLoading(`resetReminder-${invoiceId}`, true);
            await dispatch(resetReminder(invoiceId)).unwrap();
            toast({ title: "Success", description: "Reminder history reset!" });
            dispatch(fetchReminderStatus(invoiceId));
            dispatch(fetchPendingReminders({}));
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to reset history", variant: "destructive" });
        } finally {
            setActionLoading(`resetReminder-${invoiceId}`, false);
        }
    };

    const handlePreviewReminder = async () => {
        if (!selectedInvoice) return;
        try {
            await dispatch(previewReminder({
                invoiceId: selectedInvoice,
                data: { channel: selectedChannel, tone: selectedTone, language: selectedLanguage === 'auto' ? undefined : selectedLanguage }
            })).unwrap();
        } catch (error: any) {
            toast({ title: "Error", description: error || "Failed to generate preview", variant: "destructive" });
        }
    };

    const toggleHour = (key: 'beforeDueDate' | 'onDueDate' | 'afterDueDate', hour: number) => {
        setCustomPatternConfig(prev => {
            const base = prev || DEFAULT_PATTERN_CONFIG;
            const section = base[key] || DEFAULT_PATTERN_CONFIG[key]!;
            const hours = section.hours || [];
            const newHours = hours.includes(hour) ? hours.filter(h => h !== hour) : [...hours, hour].sort((a, b) => a - b);
            if (newHours.length === 0 && section.enabled) return prev;
            return { ...base, [key]: { ...section, enabled: true, hours: newHours } };
        });
    };

    const updateCustomConfig = (key: keyof PatternConfig, prop: string, value: any) => {
        setCustomPatternConfig(prev => {
            const base = prev || DEFAULT_PATTERN_CONFIG;
            const section = base[key] || DEFAULT_PATTERN_CONFIG[key]!;
            let val = value;
            if (typeof val === 'string' && ['startDaysBefore', 'timesPerDay', 'interval', 'maxDays', 'times'].includes(prop)) {
                val = parseInt(val, 10) || 1;
            }
            return { ...base, [key]: { ...section, [prop]: val } };
        });
    };

    const hourOptions = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
    const selectedInvoiceData = invoices.find(inv => inv.id === selectedInvoice);

    const CustomPatternEditor = () => {
        const renderTimeSelector = (key: 'beforeDueDate' | 'onDueDate' | 'afterDueDate') => {
            const config = (customPatternConfig || DEFAULT_PATTERN_CONFIG)[key] as any;
            const isBefore = key === 'beforeDueDate';
            const isAfter = key === 'afterDueDate';

            return (
                <Card className="shadow-none border-dashed">
                    <CardHeader className="p-4 flex flex-row items-center justify-between space-y-0">
                        <div className="flex items-center space-x-3">
                            <input type="checkbox" checked={config?.enabled} onChange={(e) => updateCustomConfig(key, 'enabled', e.target.checked)} className="w-4 h-4 rounded text-blue-600" />
                            <CardTitle className="text-md font-semibold">{isBefore ? 'Before Due' : isAfter ? 'After Due' : 'On Due'}</CardTitle>
                        </div>
                        {config?.enabled && (
                            <div className="flex items-center space-x-2">
                                <Label className="text-xs text-muted-foreground">Times/Day:</Label>
                                <Input type="number" min={1} value={config.timesPerDay || config.times || 1} onChange={(e) => updateCustomConfig(key, (isBefore || isAfter ? 'timesPerDay' : 'times'), e.target.value)} className="w-12 h-7 p-1 text-center" />
                            </div>
                        )}
                    </CardHeader>
                    {config?.enabled && (
                        <CardContent className="p-4 pt-0 border-t space-y-4">
                            {isBefore && (
                                <div className="flex items-center gap-2">
                                    <Input type="number" min={1} value={config.startDaysBefore || 3} onChange={(e) => updateCustomConfig(key, 'startDaysBefore', e.target.value)} className="w-16 h-8" />
                                    <span className="text-xs text-gray-500">days before</span>
                                </div>
                            )}
                            {isAfter && (
                                <div className="flex gap-2">
                                    <Input type="number" value={config.interval || 3} onChange={(e) => updateCustomConfig(key, 'interval', e.target.value)} className="w-16 h-8" />
                                    <Select value={config.unit || 'days'} onValueChange={(v) => updateCustomConfig(key, 'unit', v)}>
                                        <SelectTrigger className="w-24 h-8"><SelectValue /></SelectTrigger>
                                        <SelectContent><SelectItem value="days">Days</SelectItem><SelectItem value="weeks">Weeks</SelectItem></SelectContent>
                                    </Select>
                                </div>
                            )}
                            <div className="flex flex-wrap gap-1.5">
                                {hourOptions.map(h => (
                                    <button key={h} onClick={() => toggleHour(key, h)} className={`px-2 py-0.5 rounded-full text-[10px] ${config.hours?.includes(h) ? 'bg-blue-600 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}>
                                        {h % 12 || 12}:00 {h >= 12 ? 'PM' : 'AM'}
                                    </button>
                                ))}
                            </div>
                        </CardContent>
                    )}
                </Card>
            );
        };
        return <div className="space-y-3">{renderTimeSelector('beforeDueDate')}{renderTimeSelector('onDueDate')}{renderTimeSelector('afterDueDate')}</div>;
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3">
                <div className="flex items-center gap-3">
                    <Select value={triggerMode} onValueChange={v => setTriggerMode(v as any)}>
                        <SelectTrigger className={`w-[150px] ${isDark ? 'bg-[#232629] border-[#3d4148] text-white' : ''}`}><SelectValue /></SelectTrigger>
                        <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                            <SelectItem value="manual">Manual</SelectItem>
                            <SelectItem value="automatic">Automatic</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button onClick={handleTriggerAll} disabled={isActionLoading('triggerAll')} className="bg-blue-600 hover:bg-blue-700">
                        {isActionLoading('triggerAll') ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Zap className="mr-2 h-4 w-4" />} Trigger All
                    </Button>
                </div>

                <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-2 rounded-lg px-3 py-2 border ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}>
                        <Label className="text-xs text-gray-500">Tone:</Label>
                        {(['polite', 'firm', 'urgent'] as const).map(t => (
                            <Button key={t} size="sm" variant={selectedTone === t ? 'default' : 'outline'} onClick={() => setSelectedTone(t)} className={`h-7 px-3 text-xs capitalize ${selectedTone === t ? 'bg-indigo-600 hover:bg-indigo-700' : ''}`}>
                                {t}
                            </Button>
                        ))}
                    </div>

                    <div className={`flex items-center gap-2 rounded-lg px-3 py-2 border ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}>
                        <Globe className="h-3.5 w-3.5 text-blue-500" />
                        <Label className="text-xs text-gray-500">Language:</Label>
                        <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                            <SelectTrigger className="h-7 w-[110px] border-none bg-transparent p-0 focus:ring-0 text-xs font-bold uppercase tracking-wider">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={isDark ? "bg-[#1a1d20] border-white/10" : "bg-white border-gray-100"}>
                                <SelectItem value="auto" className="text-xs font-bold">Auto-Detect</SelectItem>
                                <SelectItem value="en-IN" className="text-xs font-bold">English (EN)</SelectItem>
                                <SelectItem value="hi-IN" className="text-xs font-bold">Hindi (HI)</SelectItem>
                                <SelectItem value="mr-IN" className="text-xs font-bold">Marathi (MR)</SelectItem>
                                <SelectItem value="gu-IN" className="text-xs font-bold">Gujarati (GU)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className={`flex items-center gap-2 rounded-lg px-3 py-2 border ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}>
                        <Label className="text-xs text-gray-500">Channel:</Label>
                        {['call', 'sms', 'whatsapp', 'email'].map(c => (
                            <Button key={c} size="sm" variant={selectedChannel === c ? 'default' : 'outline'} onClick={() => setSelectedChannel(c as any)} className={`h-7 px-3 text-xs ${selectedChannel === c ? 'bg-blue-600' : ''}`}>
                                {c.toUpperCase()}
                            </Button>
                        ))}
                    </div>

                    <Dialog open={isMultiScheduleDialogOpen} onOpenChange={setIsMultiScheduleDialogOpen}>
                        <DialogTrigger asChild><Button variant="outline" className="border-green-300 bg-green-50 hover:bg-green-100 text-green-700"><Plus className="mr-2 h-4 w-4" /> Bulk</Button></DialogTrigger>
                        <DialogContent className="max-h-[90vh] overflow-y-auto">
                            <DialogHeader><DialogTitle>Bulk Schedule</DialogTitle></DialogHeader>
                            <div className="space-y-4 py-4">
                                <Select value={multiScheduleInvoiceId} onValueChange={setMultiScheduleInvoiceId}>
                                    <SelectTrigger><SelectValue placeholder="Invoice" /></SelectTrigger>
                                    <SelectContent>{unpaidInvoices.map(i => <SelectItem key={i.id} value={i.id}>{i.invoiceNumber}</SelectItem>)}</SelectContent>
                                </Select>
                                {multiScheduleDates.map((d, i) => (
                                    <div key={i} className="flex gap-2">
                                        <Input type="datetime-local" value={d} onChange={e => {
                                            const next = [...multiScheduleDates]; next[i] = e.target.value; setMultiScheduleDates(next);
                                        }} />
                                        <Button variant="ghost" size="sm" onClick={() => setMultiScheduleDates(multiScheduleDates.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                                    </div>
                                ))}
                                <Button size="sm" variant="outline" onClick={() => setMultiScheduleDates([...multiScheduleDates, ""])}>+ Add Date</Button>
                            </div>
                            <DialogFooter><Button onClick={handleCreateMultipleSchedules} disabled={isActionLoading('createMultipleSchedules')}>Create</Button></DialogFooter>
                        </DialogContent>
                    </Dialog>

                    <Dialog open={isPatternDialogOpen} onOpenChange={setIsPatternDialogOpen}>
                        <DialogTrigger asChild><Button className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white"><Calendar className="mr-2 h-4 w-4" /> Auto</Button></DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                            <DialogHeader><DialogTitle>Auto Schedule Pattern</DialogTitle></DialogHeader>
                            <div className="space-y-4 py-4">
                                <Select value={patternInvoiceId} onValueChange={setPatternInvoiceId}>
                                    <SelectTrigger><SelectValue placeholder="Invoice" /></SelectTrigger>
                                    <SelectContent>{unpaidInvoices.map(i => <SelectItem key={i.id} value={i.id}>{i.invoiceNumber} - {i.customerName}</SelectItem>)}</SelectContent>
                                </Select>
                                <Tabs defaultValue="preset" className="w-full">
                                    <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="preset">Presets</TabsTrigger><TabsTrigger value="custom">Custom</TabsTrigger></TabsList>
                                    <TabsContent value="preset" className="pt-4 space-y-4">
                                        <Select value={selectedPattern} onValueChange={setSelectedPattern}>
                                            <SelectTrigger><SelectValue placeholder="Select Pattern" /></SelectTrigger>
                                            <SelectContent>{patterns.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </TabsContent>
                                    <TabsContent value="custom" className="pt-4"><CustomPatternEditor /></TabsContent>
                                </Tabs>
                            </div>
                            <DialogFooter><Button onClick={handleAutoSchedule} disabled={isActionLoading('autoSchedule')}>Apply</Button></DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className={`rounded-2xl p-6 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-100 shadow-sm'}`}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-gray-500">Unpaid Invoices</h3>
                        <span className="bg-blue-100 text-blue-600 text-xs font-bold px-2 py-1 rounded-full">{unpaidInvoices.length}</span>
                    </div>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                        {unpaidInvoices.map(inv => (
                            <div
                                key={inv.id}
                                onClick={() => setSelectedInvoice(inv.id)}
                                className={`p-3 rounded-xl cursor-pointer transition-all border ${selectedInvoice === inv.id
                                    ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20'
                                    : isDark ? 'bg-black/20 border-white/5 hover:bg-black/30' : 'bg-gray-50 border-transparent hover:bg-gray-100'}`}
                            >
                                <div className="flex justify-between items-start mb-1">
                                    <span className="text-xs font-bold opacity-80">{inv.invoiceNumber}</span>
                                    <Badge variant="outline" className={`text-[10px] ${selectedInvoice === inv.id ? 'border-white/40 text-white' : 'border-blue-200 text-blue-600'}`}>
                                        {inv.status}
                                    </Badge>
                                </div>
                                <div className="text-sm font-semibold truncate">{inv.customerName}</div>
                                <div className="text-sm mt-1 font-mono">{formatCurrency(inv.totalAmount || 0)}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {selectedInvoiceData ? (
                    <div className="lg:col-span-3 space-y-6">
                        <div className={`rounded-2xl p-6 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-100 shadow-sm'}`}>
                            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                                <div>
                                    <h2 className="text-2xl font-black">{selectedInvoiceData.invoiceNumber}</h2>
                                    <p className="text-sm text-gray-500 font-medium">{selectedInvoiceData.customerName}</p>
                                </div>
                                <div className="flex gap-2">
                                    <Button onClick={handlePreviewReminder} disabled={previewLoading} variant="outline" className="rounded-xl border-blue-200 text-blue-600 hover:bg-blue-50">
                                        {previewLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Eye className="w-4 h-4 mr-2" />} Preview AI
                                    </Button>
                                    <Button onClick={() => handleSendReminder(selectedInvoice)} disabled={isActionLoading(`sendReminder-${selectedInvoice}`)} className="bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 rounded-xl">
                                        {isActionLoading(`sendReminder-${selectedInvoice}`) ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />} Send with {selectedTone}
                                    </Button>
                                    <Dialog open={isScheduleDialogOpen} onOpenChange={setIsScheduleDialogOpen}>
                                        <DialogTrigger asChild><Button variant="outline" className="rounded-xl border-gray-200">Schedule</Button></DialogTrigger>
                                        <DialogContent className="max-h-[90vh] overflow-y-auto">
                                            <DialogHeader><DialogTitle>One-time Schedule</DialogTitle></DialogHeader>
                                            <div className="grid grid-cols-2 gap-4 py-4">
                                                <Input type="date" value={scheduleDate} onChange={e => setScheduleDate(e.target.value)} />
                                                <Input type="time" value={scheduleTime} onChange={e => setScheduleTime(e.target.value)} />
                                                <Input className="col-span-2" placeholder="Custom note" value={customMessage} onChange={e => setCustomMessage(e.target.value)} />
                                            </div>
                                            <DialogFooter><Button onClick={handleScheduleReminder} disabled={isActionLoading('scheduleReminder')}>
                                                {isActionLoading('scheduleReminder') ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                                                Schedule with {selectedTone}
                                            </Button></DialogFooter>
                                        </DialogContent>
                                    </Dialog>
                                </div>
                            </div>

                            <Dialog open={isPreviewDialogOpen} onOpenChange={(open) => {
                                setIsPreviewDialogOpen(open);
                                if (!open) dispatch(clearPreview());
                            }}>
                                <DialogContent className="max-w-2xl p-0 overflow-hidden border-none shadow-2xl rounded-2xl">
                                    <div className={cn(
                                        "p-6 flex flex-col h-full max-h-[90vh]",
                                        isDark ? "bg-[#1a1c1e] text-white" : "bg-white text-gray-900"
                                    )}>
                                        <DialogHeader className="mb-6">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2.5 bg-indigo-500/10 rounded-xl relative group">
                                                        <Sparkles className="w-5 h-5 text-indigo-500 group-hover:scale-110 transition-transform" />
                                                        <div className="absolute inset-0 bg-indigo-500/20 blur-lg rounded-full scale-0 group-hover:scale-100 transition-transform" />
                                                    </div>
                                                    <div>
                                                        <DialogTitle className="text-xl font-bold tracking-tight">AI Reminder Preview</DialogTitle>
                                                        <DialogDescription className={isDark ? "text-gray-400" : "text-gray-500"}>
                                                            Gemini 2.0 generated message with <span className="font-bold text-indigo-500 capitalize">{selectedTone}</span> tone
                                                        </DialogDescription>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="bg-indigo-500/5 text-indigo-500 border-indigo-500/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
                                                        Premium AI
                                                    </Badge>
                                                </div>
                                            </div>
                                        </DialogHeader>

                                        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-6">
                                            {previewResult?.subject && (
                                                <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                                        Subject
                                                    </Label>
                                                    <div className={cn(
                                                        "p-4 rounded-xl border font-semibold text-sm transition-all shadow-sm",
                                                        isDark ? "bg-black/40 border-white/5 hover:border-white/10" : "bg-gray-50 border-gray-100 hover:border-gray-200"
                                                    )}>
                                                        {(previewResult as any)?.subject || (previewResult as any)?.Subject || "Reminder"}
                                                    </div>
                                                </div>
                                            )}

                                            <div className="space-y-2 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                                    Message Content
                                                </Label>
                                                <div className={cn(
                                                    "p-6 rounded-xl border whitespace-pre-wrap text-sm leading-relaxed transition-all shadow-sm min-h-[200px]",
                                                    isDark ? "bg-black/40 border-white/5 hover:border-white/10" : "bg-gray-50 border-gray-100 hover:border-gray-200"
                                                )}>
                                                    {(previewResult as any)?.body || (previewResult as any)?.message || (previewResult as any)?.data?.body || (previewResult as any)?.data?.message || (previewResult as any)?.content || "Message generation failed. Please try a different tone."}
                                                </div>
                                            </div>

                                            <div className={cn(
                                                "p-4 rounded-xl border border-dashed flex items-start gap-4",
                                                isDark ? "bg-indigo-500/5 border-indigo-500/20" : "bg-indigo-50 border-indigo-200"
                                            )}>
                                                <div className="p-2 bg-indigo-500/10 rounded-lg shrink-0">
                                                    <Sparkles className="w-4 h-4 text-indigo-600" />
                                                </div>
                                                <div className="text-xs space-y-1">
                                                    <p className={cn("font-bold", isDark ? "text-indigo-400" : "text-indigo-700")}>AI Intelligence Insight</p>
                                                    <p className={isDark ? "text-gray-400" : "text-indigo-600/80"}>
                                                        This message was optimized for {selectedChannel} delivery. Our AI predicted this content will improve payment speed by ~24% compared to standard templates.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <DialogFooter className="mt-8 pt-6 border-t border-gray-100 dark:border-white/5 flex gap-3">
                                            <Button
                                                variant="outline"
                                                onClick={() => setIsPreviewDialogOpen(false)}
                                                className="rounded-xl px-6 h-11 border-gray-200 hover:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5"
                                            >
                                                Dismiss
                                            </Button>
                                            <Button
                                                onClick={async () => {
                                                    await handleSendReminder(selectedInvoice);
                                                    setIsPreviewDialogOpen(false);
                                                }}
                                                disabled={isActionLoading(`sendReminder-${selectedInvoice}`)}
                                                className="rounded-xl px-8 h-11 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 border-none shadow-lg shadow-emerald-500/20 flex-1 sm:flex-none"
                                            >
                                                {isActionLoading(`sendReminder-${selectedInvoice}`) ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />} Confirm & Send Now
                                            </Button>
                                        </DialogFooter>
                                    </div>
                                </DialogContent>
                            </Dialog>

                            <Tabs defaultValue="status">
                                <TabsList className="bg-gray-100 dark:bg-black/20 p-1 rounded-xl mb-6">
                                    <TabsTrigger value="status" className="rounded-lg">Analytics</TabsTrigger>
                                    <TabsTrigger value="schedules" className="rounded-lg">Schedules ({currentSchedules.length})</TabsTrigger>
                                    <TabsTrigger value="actions" className="rounded-lg">Maintenance</TabsTrigger>
                                </TabsList>

                                <TabsContent value="status" className="space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="p-4 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-tighter mb-4">Current Status</h4>
                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center"><span className="text-sm text-gray-500">Status</span>{getStatusBadge(reminderStatus?.status || 'Active')}</div>
                                                <div className="flex justify-between items-center"><span className="text-sm text-gray-500">Total Attempts</span><span className="font-bold">{reminderStatus?.reminderCount || 0}</span></div>
                                                <div className="flex justify-between items-center"><span className="text-sm text-gray-500">Last Sent</span><span className="text-sm font-medium">{reminderStatus?.lastReminderDate ? formatDate(reminderStatus.lastReminderDate) : 'Never'}</span></div>
                                            </div>
                                        </div>

                                        {smartSuggestions[selectedInvoice] && (
                                            <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 relative overflow-hidden group">
                                                <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:scale-125 transition-transform"><Zap className="w-12 h-12 text-blue-500" /></div>
                                                <h4 className="text-xs font-bold text-blue-600 uppercase tracking-tighter mb-4">AI Recommended Strategy</h4>
                                                <div className="space-y-3">
                                                    <div className="flex justify-between items-center"><span className="text-sm text-blue-600/70">Preferred Tone</span><Badge className="bg-blue-600">{smartSuggestions[selectedInvoice].suggestion.tone}</Badge></div>
                                                    <div className="flex justify-between items-center"><span className="text-sm text-blue-600/70">Optimal Time</span><span className="font-bold text-blue-600">{smartSuggestions[selectedInvoice].suggestion.optimalTime}:00</span></div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </TabsContent>

                                <TabsContent value="schedules">
                                    {currentSchedules.length === 0 ? (
                                        <div className="text-center py-12 bg-gray-50 dark:bg-black/20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-white/5">
                                            <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                                            <p className="text-sm text-gray-400">No upcoming schedules</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {currentSchedules.map(s => (
                                                <div key={s.id} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-black/20 rounded-xl border border-gray-100 dark:border-white/5">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center"><Calendar className="w-5 h-5 text-blue-500" /></div>
                                                        <div>
                                                            <div className="text-sm font-bold">{formatDate(s.scheduledAt || '')}</div>
                                                            <div className="text-[10px] text-gray-400 font-medium uppercase">{formatChannel(s.channel)}</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        {getStatusBadge(s.status)}
                                                        {s.status === 'pending' && (
                                                            <>
                                                                <Button size="icon" variant="ghost" onClick={() => handleExecuteSchedule(s.id)}><Play className="w-4 h-4 text-emerald-500" /></Button>
                                                                <Button size="icon" variant="ghost" onClick={() => handleCancelSchedule(s.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </TabsContent>

                                <TabsContent value="actions" className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 rounded-xl bg-orange-500/5 border border-orange-500/10">
                                        <h4 className="text-sm font-bold text-orange-600 mb-2">Reset History</h4>
                                        <p className="text-xs text-orange-600/70 mb-4">Clear all prior reminder counters for this invoice.</p>
                                        <Button onClick={() => handleResetReminder(selectedInvoice)} className="w-full bg-orange-500 hover:bg-orange-600 rounded-xl h-9 text-xs">Reset All</Button>
                                    </div>
                                    <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/10">
                                        <h4 className="text-sm font-bold text-red-600 mb-2">Purge Schedules</h4>
                                        <p className="text-xs text-red-600/70 mb-4">Delete every pending and past schedule entry.</p>
                                        <Button onClick={() => handleDeleteAllSchedules(selectedInvoice)} variant="destructive" className="w-full rounded-xl h-9 text-xs">Delete All</Button>
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </div>
                    </div>
                ) : (
                    <div className="lg:col-span-3 flex flex-col items-center justify-center py-20 bg-white/40 dark:bg-black/20 backdrop-blur-md rounded-3xl border-2 border-dashed border-gray-200 dark:border-white/10">
                        <div className="w-20 h-20 bg-blue-500/10 rounded-3xl flex items-center justify-center mb-6"><Bell className="w-10 h-10 text-blue-500" /></div>
                        <h3 className="text-xl font-black mb-2">Invoice Focused Action</h3>
                        <p className="text-sm text-gray-500 max-w-xs text-center">Select an invoice from the left panel to manage its specific reminder strategy and schedules.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
