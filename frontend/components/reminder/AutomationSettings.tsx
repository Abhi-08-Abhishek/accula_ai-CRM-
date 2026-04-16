"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/contexts/theme-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import api from "@/lib/api";
import {
    Cpu,
    Zap,
    Shield,
    Bell,
    Loader2,
    Save,
    Sparkles,
    AlertTriangle,
    RefreshCcw,
    Mail
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface AutomationConfig {
    autoEscalate: boolean;
    maxRetries: number;
    retryDelayMinutes: number;
    fallbackChannel: string;
    aiToneEnabled: boolean;
    aiTimingEnabled: boolean;
    notifyManagerOnFailure: boolean;
    managerEmail?: string;
}

export function AutomationSettings() {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [config, setConfig] = useState<AutomationConfig>({
        autoEscalate: true,
        maxRetries: 3,
        retryDelayMinutes: 60,
        fallbackChannel: 'sms',
        aiToneEnabled: true,
        aiTimingEnabled: true,
        notifyManagerOnFailure: true,
        managerEmail: ""
    });

    const fetchConfig = async () => {
        try {
            setLoading(true);
            const res = await api.get("/v1/reminders/config");
            if (res.data.success) {
                setConfig(res.data.data);
            }
        } catch (err: any) {
            console.error("Failed to fetch config", err);
            toast({
                title: "Error",
                description: "Failed to load automation parameters.",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchConfig();
    }, []);

    const handleSave = async () => {
        try {
            setSaving(true);
            const res = await api.post("/v1/reminders/config", config);
            if (res.data.success) {
                toast({
                    title: "Intelligence Updated",
                    description: "Neural ruleset has been synchronized to the edge."
                });
            }
        } catch (err: any) {
            toast({
                title: "Sync Failed",
                description: err.response?.data?.message || "Failed to save configuration.",
                variant: "destructive"
            });
        } finally {
            setSaving(false);
        }
    };

    const updateField = (field: keyof AutomationConfig, value: any) => {
        setConfig(prev => ({ ...prev, [field]: value }));
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 space-y-4">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest text-center">
                    Accessing Global <br /> Automation Config...
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-8 max-w-5xl mx-auto">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-500 shadow-inner">
                        <Cpu className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className={cn("text-2xl font-black tracking-tight", isDark ? "text-white" : "text-gray-900")}>
                            Automation <span className="text-blue-600">Engine</span>
                        </h3>
                        <p className={cn("text-xs font-bold uppercase tracking-[0.2em]", isDark ? "text-gray-500" : "text-gray-400")}>
                            Configuring Global Intelligence Protocols
                        </p>
                    </div>
                </div>
                <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="rounded-2xl bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20 font-black uppercase text-[10px] tracking-widest h-11 px-8"
                >
                    {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                    Save Changes
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* AI Rule Section */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
                                <Sparkles className="h-4 w-4 text-blue-500" />
                                GenAI Intelligence
                            </CardTitle>
                            <CardDescription>Cognitive processing for reminder strategy</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>AI Tone Modulation</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Gemini 2.0 dynamic content</p>
                                </div>
                                <Switch
                                    checked={config.aiToneEnabled}
                                    onCheckedChange={(c) => updateField('aiToneEnabled', c)}
                                />
                            </div>

                            <div className="flex items-center justify-between p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>Predictive Timing</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Optimal engagement delivery</p>
                                </div>
                                <Switch
                                    checked={config.aiTimingEnabled}
                                    onCheckedChange={(c) => updateField('aiTimingEnabled', c)}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Escalation Rule Section */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-rose-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
                                <Zap className="h-4 w-4 text-rose-500" />
                                Auto-Escalation
                            </CardTitle>
                            <CardDescription>Automated recovery level advancement</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-rose-500/5 border border-rose-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>Global Auto-Escalate</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Trigger workflows on overdue</p>
                                </div>
                                <Switch
                                    checked={config.autoEscalate}
                                    onCheckedChange={(c) => updateField('autoEscalate', c)}
                                />
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Fallback Communication</Label>
                                <Select
                                    value={config.fallbackChannel || "sms"}
                                    onValueChange={(v) => updateField('fallbackChannel', v)}
                                >
                                    <SelectTrigger className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-none shadow-2xl">
                                        <SelectItem value="sms">Fallback: SMS Text</SelectItem>
                                        <SelectItem value="email">Fallback: Smart Email</SelectItem>
                                        <SelectItem value="call">Fallback: Voice Pulse</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Reliability Section */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-amber-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
                                <RefreshCcw className="h-4 w-4 text-amber-500" />
                                Retry & Persistence
                            </CardTitle>
                            <CardDescription>Ensuring 100% delivery reliability</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Max Attempts</Label>
                                    <Input
                                        type="number"
                                        value={config.maxRetries}
                                        onChange={(e) => updateField('maxRetries', parseInt(e.target.value) || 0)}
                                        className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Retry Delay (Min)</Label>
                                    <Input
                                        type="number"
                                        value={config.retryDelayMinutes}
                                        onChange={(e) => updateField('retryDelayMinutes', parseInt(e.target.value) || 0)}
                                        className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent"
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Oversight Section */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.4 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
                                <Shield className="h-4 w-4 text-emerald-500" />
                                Manager Oversight
                            </CardTitle>
                            <CardDescription>Escalation visibility protocols</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>Failure Notifications</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Alert manager on exhausted retries</p>
                                </div>
                                <Switch
                                    checked={config.notifyManagerOnFailure}
                                    onCheckedChange={(c) => updateField('notifyManagerOnFailure', c)}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 text-emerald-600/70">Notification Matrix Email</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-3 h-4 w-4 text-emerald-500" />
                                    <Input
                                        value={config.managerEmail || ""}
                                        onChange={(e) => updateField('managerEmail', e.target.value)}
                                        placeholder="manager@accula.com"
                                        className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent pl-10"
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            </div>

            <div className={cn(
                "p-6 rounded-[2rem] border border-dashed flex items-center justify-between",
                isDark ? "bg-blue-500/5 border-blue-500/20" : "bg-blue-50 border-blue-200"
            )}>
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-blue-500 rounded-full">
                        <Zap className="h-4 w-4 text-white" />
                    </div>
                    <p className={cn("text-xs font-bold", isDark ? "text-blue-400" : "text-blue-700")}>
                        All rules are processed in ISO-27001 compliant secure environments per-tenant.
                    </p>
                </div>
            </div>
        </div>
    );
}

export default AutomationSettings;
