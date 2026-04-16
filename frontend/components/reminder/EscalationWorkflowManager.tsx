"use client";

import { useEffect, useState, useCallback } from "react";
import { useTheme } from "@/contexts/theme-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import api from "@/lib/api";
import {
    ArrowRight, Plus, Play, Pause, Trash2, AlertCircle,
    Phone, Mail, MessageSquare, Loader2, RefreshCcw, Clock, Sparkles, Zap, CheckCircle2, Calendar
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface EscalationStep {
    stepNumber: number;
    channel: string;
    delayDays: number;
    message?: string;
    escalateTo?: string;
}

interface EscalationWorkflow {
    id: string;
    invoiceId: string;
    invoiceNumber?: string;
    customerName?: string;
    status: 'active' | 'completed' | 'cancelled';
    currentStep: number;
    steps: EscalationStep[];
    createdAt: string;
    nextExecutionAt?: string;
}

interface EscalationWorkflowManagerProps {
    invoiceId?: string;
}

export function EscalationWorkflowManager({ invoiceId }: EscalationWorkflowManagerProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [workflows, setWorkflows] = useState<EscalationWorkflow[]>([]);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [creating, setCreating] = useState(false);

    const [newSteps, setNewSteps] = useState<EscalationStep[]>([
        { stepNumber: 1, channel: 'email', delayDays: 0 },
        { stepNumber: 2, channel: 'sms', delayDays: 3 },
        { stepNumber: 3, channel: 'call', delayDays: 7 }
    ]);

    const fetchWorkflows = useCallback(async () => {
        try {
            setLoading(true);
            const url = invoiceId
                ? `/v1/reminders/escalation/${invoiceId}/status`
                : `/v1/reminders/escalation/all`;
            const res = await api.get(url);
            if (res.data.success) {
                setWorkflows(Array.isArray(res.data.data) ? res.data.data : [res.data.data].filter(Boolean));
            }
        } catch (err: any) {
            if (err.response?.status !== 404) {
                toast({
                    title: "Error",
                    description: err.response?.data?.message || "Failed to load workflows",
                    variant: "destructive"
                });
            } else {
                setWorkflows([]);
            }
        } finally {
            setLoading(false);
        }
    }, [invoiceId, toast]);

    useEffect(() => {
        fetchWorkflows();
    }, [fetchWorkflows]);

    const getChannelIcon = (channel: string) => {
        switch (channel) {
            case 'email': return <Mail className="h-4 w-4" />;
            case 'sms': return <MessageSquare className="h-4 w-4" />;
            case 'whatsapp': return <MessageSquare className="h-4 w-4 text-green-500" />;
            case 'call': return <Phone className="h-4 w-4" />;
            default: return <AlertCircle className="h-4 w-4" />;
        }
    };

    const handleCreateWorkflow = async () => {
        if (!invoiceId) return;

        try {
            setCreating(true);
            const res = await api.post(`/v1/reminders/escalation/${invoiceId}`, { steps: newSteps });
            if (res.data.success) {
                toast({ title: "Success", description: "Escalation workflow created" });
                setCreateDialogOpen(false);
                fetchWorkflows();
            }
        } catch (err: any) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to create workflow",
                variant: "destructive"
            });
        } finally {
            setCreating(false);
        }
    };

    const handleCancelWorkflow = async (workflowInvoiceId: string) => {
        try {
            const res = await api.post(`/v1/reminders/escalation/${workflowInvoiceId}/cancel`);
            if (res.data.success) {
                toast({ title: "Success", description: "Workflow cancelled" });
                fetchWorkflows();
            }
        } catch (err: any) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to cancel workflow",
                variant: "destructive"
            });
        }
    };

    const addStep = () => {
        setNewSteps([...newSteps, {
            stepNumber: newSteps.length + 1,
            channel: 'email',
            delayDays: (newSteps[newSteps.length - 1]?.delayDays || 0) + 3
        }]);
    };

    const removeStep = (index: number) => {
        if (newSteps.length <= 1) return;
        const updated = newSteps.filter((_, i) => i !== index).map((s, i) => ({ ...s, stepNumber: i + 1 }));
        setNewSteps(updated);
    };

    const updateStep = (index: number, field: keyof EscalationStep, value: string | number) => {
        const updated = [...newSteps];
        updated[index] = { ...updated[index], [field]: value };
        setNewSteps(updated);
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 space-y-4">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <p className="text-xs font-black uppercase text-gray-400 tracking-widest">Compiling Strategy...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className={cn("text-xl font-black tracking-tight", isDark ? "text-white" : "text-gray-900")}>
                        Escalation <span className="text-blue-600">Workflows</span>
                    </h3>
                    <p className={cn("text-xs font-bold uppercase tracking-[0.2em]", isDark ? "text-gray-500" : "text-gray-400")}>
                        Autonomous Multi-Stage Recovery
                    </p>
                </div>
                <div className="flex gap-3">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={fetchWorkflows}
                        className="rounded-xl border-blue-200 dark:border-blue-900/30"
                    >
                        <RefreshCcw className="h-4 w-4" />
                    </Button>
                    {invoiceId && (
                        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="rounded-xl bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20 font-black uppercase text-[10px] tracking-widest h-9 px-4">
                                    <Plus className="h-4 w-4 mr-1.5" />
                                    New Strategy
                                </Button>
                            </DialogTrigger>
                            <DialogContent className={cn(
                                "max-w-xl border-none p-0 overflow-hidden",
                                isDark ? "bg-[#1a1d20]" : "bg-white"
                            )}>
                                <div className="p-8 border-b border-gray-100 dark:border-white/5 bg-gradient-to-br from-blue-500/5 to-transparent">
                                    <DialogHeader>
                                        <DialogTitle className="text-2xl font-black tracking-tight">Design Escalation Flow</DialogTitle>
                                        <DialogDescription className="font-medium">
                                            Orchestrate a series of targeted reminders for maximum recovery impact.
                                        </DialogDescription>
                                    </DialogHeader>
                                </div>

                                <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto">
                                    {newSteps.map((step, index) => (
                                        <motion.div
                                            key={index}
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            className={cn(
                                                "relative p-5 rounded-3xl border transition-all",
                                                isDark ? "bg-white/5 border-white/5" : "bg-gray-50 border-gray-100"
                                            )}
                                        >
                                            <div className="flex items-center justify-between mb-4">
                                                <Badge className="bg-blue-600 font-black tracking-widest text-[9px] h-5 rounded-full px-2">
                                                    PHASE {step.stepNumber}
                                                </Badge>
                                                {newSteps.length > 1 && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => removeStep(index)}
                                                        className="hover:bg-rose-500/10 rounded-full"
                                                    >
                                                        <Trash2 className="h-4 w-4 text-rose-500" />
                                                    </Button>
                                                )}
                                            </div>
                                            <div className="grid grid-cols-2 gap-6">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Channel</Label>
                                                    <Select
                                                        value={step.channel}
                                                        onValueChange={(v) => updateStep(index, 'channel', v)}
                                                    >
                                                        <SelectTrigger className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                                            <SelectItem value="email">Email</SelectItem>
                                                            <SelectItem value="sms">SMS</SelectItem>
                                                            <SelectItem value="whatsapp">WhatsApp</SelectItem>
                                                            <SelectItem value="call">Voice Call</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Trigger Offset (Days)</Label>
                                                    <div className="relative">
                                                        <Clock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            value={step.delayDays}
                                                            onChange={(e) => updateStep(index, 'delayDays', parseInt(e.target.value) || 0)}
                                                            className="rounded-xl border-gray-100 dark:border-white/10 bg-transparent pl-10"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}

                                    <Button
                                        variant="outline"
                                        className="w-full border-dashed rounded-3xl h-14 border-gray-300 dark:border-white/10 hover:border-blue-500 hover:text-blue-500 transition-all"
                                        onClick={addStep}
                                    >
                                        <Plus className="h-4 w-4 mr-2" />
                                        Append Phase
                                    </Button>
                                </div>

                                <div className="p-8 border-t border-gray-100 dark:border-white/5 flex gap-3">
                                    <Button variant="outline" onClick={() => setCreateDialogOpen(false)} className="rounded-2xl h-12 flex-1 font-black uppercase text-[10px] tracking-widest">
                                        Discard
                                    </Button>
                                    <Button onClick={handleCreateWorkflow} disabled={creating} className="rounded-2xl h-12 flex-1 bg-blue-600 hover:bg-blue-700 font-black uppercase text-[10px] tracking-widest shadow-lg shadow-blue-600/20">
                                        {creating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
                                        Activate Flow
                                    </Button>
                                </div>
                            </DialogContent>
                        </Dialog>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
                <AnimatePresence mode="popLayout">
                    {workflows.length === 0 ? (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className={cn(
                                "p-12 text-center rounded-[2rem] border-2 border-dashed",
                                isDark ? "bg-[#232629]/50 border-white/5" : "bg-gray-50/50 border-gray-100"
                            )}
                        >
                            <Sparkles className={cn("h-10 w-10 mx-auto mb-4 opacity-20", isDark ? "text-gray-400" : "text-gray-400")} />
                            <p className={cn("text-xs font-black uppercase tracking-[0.3em]", isDark ? "text-gray-500" : "text-gray-400")}>
                                Automated Pipelines are Idle
                            </p>
                        </motion.div>
                    ) : (
                        workflows.map((workflow) => (
                            <motion.div
                                key={workflow.id}
                                layout
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                            >
                                <Card className={cn(
                                    "border-none shadow-2xl relative overflow-hidden group",
                                    isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                                )}>
                                    <div className={cn(
                                        "absolute top-0 right-0 h-32 w-32 -mr-8 -mt-8 rounded-full opacity-5 blur-2xl",
                                        workflow.status === 'active' ? "bg-emerald-500 animate-pulse" : "bg-blue-500"
                                    )} />

                                    <CardHeader className="pb-4">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <div className={cn(
                                                    "w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm relative",
                                                    isDark ? "bg-blue-500/10 text-blue-400" : "bg-blue-50 text-blue-600"
                                                )}>
                                                    {(workflow.customerName || 'UN').split(' ').map(n => n[0]).join('')}
                                                    {workflow.status === 'active' && <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-inherit animate-ping" />}
                                                </div>
                                                <div>
                                                    <CardTitle className={cn("text-lg font-black tracking-tight", isDark ? "text-white" : "")}>
                                                        {workflow.customerName || `Invoice #${workflow.invoiceNumber || (workflow.invoiceId ? workflow.invoiceId.slice(-6) : 'Unknown')}`}
                                                    </CardTitle>
                                                    <div className="flex items-center gap-3 mt-1">
                                                        <div className="flex items-center gap-1.5 text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                                            <Calendar className="h-3 w-3" />
                                                            {new Date(workflow.createdAt).toLocaleDateString()}
                                                        </div>
                                                        <div className="w-1 h-1 rounded-full bg-gray-300 dark:bg-white/10" />
                                                        {workflow.nextExecutionAt && workflow.status === 'active' && (
                                                            <div className="flex items-center gap-1.5 text-[10px] font-black text-orange-500 uppercase tracking-widest">
                                                                <Zap className="h-3 w-3" />
                                                                Next: {new Date(workflow.nextExecutionAt).getHours()}:00
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <Badge className={cn(
                                                    "rounded-full font-black uppercase text-[9px] tracking-widest h-6 px-3 shadow-sm",
                                                    workflow.status === 'active'
                                                        ? "bg-emerald-500/10 text-emerald-500 border-none"
                                                        : workflow.status === 'completed'
                                                            ? "bg-blue-500/10 text-blue-500 border-none"
                                                            : "bg-gray-100 text-gray-400 border-none dark:bg-white/5"
                                                )}>
                                                    {workflow.status}
                                                </Badge>
                                                {workflow.status === 'active' && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleCancelWorkflow(workflow.invoiceId)}
                                                        className="rounded-xl hover:bg-rose-500/10 group/btn"
                                                    >
                                                        <Pause className="h-4 w-4 text-orange-500 transition-transform group-hover/btn:scale-110" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </CardHeader>

                                    <CardContent className="pt-2">
                                        <div className="flex items-center gap-4 py-4 px-2 overflow-x-auto scrollbar-hide">
                                            {workflow.steps.map((step, i) => (
                                                <div key={i} className="flex items-center flex-shrink-0">
                                                    <div className={cn(
                                                        "relative flex items-center gap-3 px-5 py-2.5 rounded-2xl transition-all",
                                                        i < workflow.currentStep
                                                            ? "bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20"
                                                            : i === workflow.currentStep && workflow.status === 'active'
                                                                ? "bg-blue-600 text-white shadow-xl shadow-blue-600/30 scale-105 z-10"
                                                                : isDark ? "bg-white/5 text-gray-400" : "bg-gray-100 text-gray-500"
                                                    )}>
                                                        {i < workflow.currentStep ? <CheckCircle2 className="h-3.5 w-3.5" /> : getChannelIcon(step.channel)}
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black uppercase leading-none mb-1">{step.channel}</span>
                                                            <span className="text-[9px] font-bold opacity-70 leading-none">+{step.delayDays}d</span>
                                                        </div>
                                                        {i === workflow.currentStep && workflow.status === 'active' && (
                                                            <div className="absolute -top-1 -right-1 flex h-3 w-3">
                                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                                                                <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    {i < workflow.steps.length - 1 && (
                                                        <div className={cn(
                                                            "w-8 h-0.5 mx-1 translate-y-[-0.5px]",
                                                            i < workflow.currentStep ? "bg-emerald-500/30" : "bg-gray-200 dark:bg-white/5"
                                                        )} />
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            </motion.div>
                        ))
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}

export default EscalationWorkflowManager;
