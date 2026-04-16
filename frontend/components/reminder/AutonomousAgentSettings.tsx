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
    Bot,
    ShieldAlert,
    Clock,
    CheckCircle2,
    Loader2,
    Save,
    Sparkles,
    Calendar,
    BellRing,
    LayoutDashboard
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ProactiveAgentConfig {
    proactiveApprovalEnabled: boolean;
    approvalReminderFrequency: 'daily' | 'weekly';
    proactiveAnomalyEnabled: boolean;
    anomalyThreshold: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    dailyDigestEnabled: boolean;
    dailyDigestTime: string;
}

interface ChatbotConfig {
    systemPrompt: string;
    welcomeMessage: string;
    fallbackMessage: string;
    enableWhatsAppAutoReply: boolean;
}

export function AutonomousAgentSettings() {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [config, setConfig] = useState<ProactiveAgentConfig>({
        proactiveApprovalEnabled: true,
        approvalReminderFrequency: 'daily',
        proactiveAnomalyEnabled: true,
        anomalyThreshold: 'MEDIUM',
        dailyDigestEnabled: true,
        dailyDigestTime: "09:00"
    });

    const [chatbotConfig, setChatbotConfig] = useState<ChatbotConfig>({
        systemPrompt: "",
        welcomeMessage: "",
        fallbackMessage: "",
        enableWhatsAppAutoReply: true
    });

    const [whatsAppStatus, setWhatsAppStatus] = useState<'connected' | 'disconnected' | 'qr_ready' | 'loading'>('loading');

    const fetchConfig = async () => {
        try {
            setLoading(true);
            const [remindersRes, chatbotRes, whatsappRes] = await Promise.all([
                api.get("/v1/reminders/config"),
                api.get("/v1/chatbot/config"),
                api.get("/v1/whatsapp/status")
            ]);

            if (remindersRes.data.success) {
                const data = remindersRes.data.data;
                setConfig({
                    proactiveApprovalEnabled: data.proactiveApprovalEnabled ?? true,
                    approvalReminderFrequency: data.approvalReminderFrequency ?? 'daily',
                    proactiveAnomalyEnabled: data.proactiveAnomalyEnabled ?? true,
                    anomalyThreshold: data.anomalyThreshold ?? 'MEDIUM',
                    dailyDigestEnabled: data.dailyDigestEnabled ?? true,
                    dailyDigestTime: data.dailyDigestTime ?? '09:00',
                });
            }

            if (chatbotRes.data.success) {
                setChatbotConfig(chatbotRes.data.data);
            }

            if (whatsappRes.data.success) {
                setWhatsAppStatus(whatsappRes.data.status);
            }
        } catch (err: any) {
            console.error("Failed to fetch config", err);
            toast({
                title: "Fetch Failed",
                description: "Could not retrieve autonomous agent parameters.",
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
            await Promise.all([
                api.post("/v1/reminders/config", config),
                api.put("/v1/chatbot/config", chatbotConfig)
            ]);

            toast({
                title: "Agents Synchronized",
                description: "Proactive AI protocols updated across all nodes."
            });
        } catch (err: any) {
            toast({
                title: "Update Failed",
                description: err.response?.data?.message || "Failed to synchronize agent config.",
                variant: "destructive"
            });
        } finally {
            setSaving(false);
        }
    };

    const updateField = (field: keyof ProactiveAgentConfig, value: any) => {
        setConfig(prev => ({ ...prev, [field]: value }));
    };

    const updateChatbotField = (field: keyof ChatbotConfig, value: any) => {
        setChatbotConfig(prev => ({ ...prev, [field]: value }));
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 space-y-4">
                <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest text-center">
                    Calibrating Proactive <br /> AI Agents...
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-8 max-w-5xl mx-auto">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="p-3 rounded-2xl bg-violet-500/10 text-violet-500 shadow-inner">
                        <Bot className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className={cn("text-2xl font-black tracking-tight", isDark ? "text-white" : "text-gray-900")}>
                            Autonomous <span className="text-violet-600">Agents</span>
                        </h3>
                        <p className={cn("text-xs font-bold uppercase tracking-[0.2em]", isDark ? "text-gray-500" : "text-gray-400")}>
                            Outbound Proactive Intelligence
                        </p>
                    </div>
                </div>
                <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="rounded-2xl bg-violet-600 hover:bg-violet-700 shadow-lg shadow-violet-600/20 font-black uppercase text-[10px] tracking-widest h-11 px-8"
                >
                    {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                    Deploy Protocols
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Approval Agent Section */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-violet-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-violet-500">
                                <CheckCircle2 className="h-4 w-4" />
                                Approval Sentinel
                            </CardTitle>
                            <CardDescription>Automated follow-ups for pending approvals</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-violet-500/5 border border-violet-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>Enable Agent</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Ai-driven outbound reminders</p>
                                </div>
                                <Switch
                                    checked={config.proactiveApprovalEnabled}
                                    onCheckedChange={(c) => updateField('proactiveApprovalEnabled', c)}
                                />
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Interaction Frequency</Label>
                                <Select
                                    value={config.approvalReminderFrequency}
                                    onValueChange={(v) => updateField('approvalReminderFrequency', v)}
                                    disabled={!config.proactiveApprovalEnabled}
                                >
                                    <SelectTrigger className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-none shadow-2xl">
                                        <SelectItem value="daily">Daily Pulse (Recommended)</SelectItem>
                                        <SelectItem value="weekly">Weekly Summary</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Anomaly Agent Section */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-orange-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-orange-500">
                                <ShieldAlert className="h-4 w-4" />
                                Business Anomaly Detector
                            </CardTitle>
                            <CardDescription>Real-time scanning for financial irregularities</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-orange-500/5 border border-orange-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>Anomaly Monitoring</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Neural scan of ledger activities</p>
                                </div>
                                <Switch
                                    checked={config.proactiveAnomalyEnabled}
                                    onCheckedChange={(c) => updateField('proactiveAnomalyEnabled', c)}
                                />
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Sensitivity Threshold</Label>
                                <Select
                                    value={config.anomalyThreshold}
                                    onValueChange={(v) => updateField('anomalyThreshold', v)}
                                    disabled={!config.proactiveAnomalyEnabled}
                                >
                                    <SelectTrigger className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-none shadow-2xl">
                                        <SelectItem value="LOW">High Sensitivity (All Alerts)</SelectItem>
                                        <SelectItem value="MEDIUM">Balanced (Recommended)</SelectItem>
                                        <SelectItem value="HIGH">Low Sensitivity (Fewer Alerts)</SelectItem>
                                        <SelectItem value="CRITICAL">Critical Only (Minimal Noise)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Daily Digest Section */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-blue-500">
                                <LayoutDashboard className="h-4 w-4" />
                                Executive Daily Digest
                            </CardTitle>
                            <CardDescription>AI-generated overview of business health</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>Automated Delivery</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Daily briefing via Email/WhatsApp</p>
                                </div>
                                <Switch
                                    checked={config.dailyDigestEnabled}
                                    onCheckedChange={(c) => updateField('dailyDigestEnabled', c)}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Target Delivery Time</Label>
                                <div className="relative">
                                    <Clock className="absolute left-3 top-3 h-4 w-4 text-blue-500" />
                                    <Input
                                        type="time"
                                        value={config.dailyDigestTime}
                                        onChange={(e) => updateField('dailyDigestTime', e.target.value)}
                                        disabled={!config.dailyDigestEnabled}
                                        className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent pl-10"
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Agent Persona/WhatsApp Section */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                >
                    <Card className={cn(
                        "h-full border-none shadow-2xl relative overflow-hidden",
                        isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                    )}>
                        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-600" />
                        <CardHeader>
                            <CardTitle className="flex items-center justify-between text-sm font-black uppercase tracking-widest text-emerald-500">
                                <div className="flex items-center gap-2">
                                    <Sparkles className="h-4 w-4" />
                                    Agent Persona & WhatsApp
                                </div>
                                <Badge variant="outline" className={cn(
                                    "px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter",
                                    whatsAppStatus === 'connected' ? "border-emerald-500 text-emerald-500 bg-emerald-500/10" : "border-gray-500 text-gray-500"
                                )}>
                                    WhatsApp: {whatsAppStatus}
                                </Badge>
                            </CardTitle>
                            <CardDescription>Customizing AI interaction style and automation</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10">
                                <div>
                                    <p className={cn("font-black text-sm", isDark ? "text-white" : "text-gray-900")}>WhatsApp AI Auto-Reply</p>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter">Enable AI to answer customer/vendor queries</p>
                                </div>
                                <Switch
                                    checked={chatbotConfig.enableWhatsAppAutoReply}
                                    onCheckedChange={(c) => updateChatbotField('enableWhatsAppAutoReply', c)}
                                />
                            </div>

                            <div className="grid gap-4">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">System Persona (Instructions)</Label>
                                    <textarea
                                        value={chatbotConfig.systemPrompt}
                                        onChange={(e) => updateChatbotField('systemPrompt', e.target.value)}
                                        placeholder="e.g., Act as a helpful financial advisor for a small business..."
                                        className={cn(
                                            "w-full min-h-[100px] p-3 rounded-xl border text-xs focus:ring-2 focus:ring-emerald-500 transition-all outline-none",
                                            isDark ? "bg-black/20 border-white/10 text-white" : "bg-white border-gray-100 text-gray-900"
                                        )}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Welcome Message</Label>
                                    <Input
                                        value={chatbotConfig.welcomeMessage}
                                        onChange={(e) => updateChatbotField('welcomeMessage', e.target.value)}
                                        placeholder="Welcome! How can I help you today?"
                                        className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent text-xs"
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            </div>

            <div className={cn(
                "p-6 rounded-[2rem] border border-dashed flex items-center justify-between",
                isDark ? "bg-violet-500/5 border-violet-500/20" : "bg-violet-50 border-violet-200"
            )}>
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-violet-500 rounded-full">
                        <Sparkles className="h-4 w-4 text-white" />
                    </div>
                    <p className={cn("text-xs font-bold", isDark ? "text-violet-400" : "text-violet-700")}>
                        Autonomous agents process data asynchronously and will never interfere with your active workflow.
                    </p>
                </div>
            </div>
        </div>
    );
}

export default AutonomousAgentSettings;
