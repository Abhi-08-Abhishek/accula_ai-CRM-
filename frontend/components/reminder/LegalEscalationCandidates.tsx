"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/contexts/theme-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Gavel, FileText, Send, CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";
import { motion } from "framer-motion";
import api from "@/lib/api";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

interface Candidate {
    invoiceId: string;
    invoiceNumber: string;
    customerName: string;
    amount: number;
    overdueDays: number;
    riskScore: number | string;
    isHighRisk: boolean;
}

export function LegalEscalationCandidates() {
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState<string | null>(null);
    const [candidates, setCandidates] = useState<Candidate[]>([]);
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();

    const fetchCandidates = async () => {
        try {
            setLoading(true);
            const res = await api.get("/v1/reminders/analytics/legal-candidates");
            if (res.data.success) {
                setCandidates(res.data.data);
            }
        } catch (err: any) {
            console.error("Failed to fetch legal candidates", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCandidates();
    }, []);

    const handleSendFormalNotice = async (invoiceId: string, invoiceNumber: string) => {
        try {
            setSubmitting(invoiceId);
            const res = await api.post(`/v1/reminders/escalation/${invoiceId}/formal-notice`);
            if (res.data.success) {
                toast({
                    title: "Formal Notice Sent",
                    description: `Demand letter for ${invoiceNumber} has been delivered.`,
                });
                // Remove from candidates list after success
                setCandidates(prev => prev.filter(c => c.invoiceId !== invoiceId));
            }
        } catch (err: any) {
            toast({
                title: "Escalation Failed",
                description: err.response?.data?.message || "Failed to trigger formal notice.",
                variant: "destructive",
            });
        } finally {
            setSubmitting(null);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(amount);
    };

    if (loading) return null;
    if (candidates.length === 0) return null;

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
        >
            <Card className={cn(
                "border-none shadow-2xl relative overflow-hidden",
                isDark ? "bg-rose-950/20 border border-rose-500/10" : "bg-rose-50 border border-rose-100"
            )}>
                <div className="absolute top-0 right-0 p-8 opacity-10">
                    <Gavel className="w-24 h-24 text-rose-500" />
                </div>
                <CardHeader className="pb-3 border-b border-rose-500/10">
                    <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-rose-500 p-2 text-white shadow-lg shadow-rose-500/20">
                            <ShieldAlert className="h-6 w-6" />
                        </div>
                        <div>
                            <CardTitle className={cn("text-xl font-black uppercase tracking-tight", isDark ? "text-white" : "text-rose-900")}>
                                Legal Escalation <span className="text-rose-500">Pipeline</span>
                            </CardTitle>
                            <CardDescription className={cn("text-xs font-bold uppercase tracking-widest", isDark ? "text-rose-400" : "text-rose-700")}>
                                High-exposure recovery candidates
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="pt-6">
                    <div className="space-y-4">
                        {candidates.map((candidate, i) => (
                            <motion.div
                                key={candidate.invoiceId}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: i * 0.1 }}
                                className={cn(
                                    "group relative flex flex-col md:flex-row md:items-center justify-between p-5 rounded-3xl border transition-all hover:translate-x-1 shadow-sm",
                                    isDark ? "bg-black/30 border-white/5 hover:bg-black/40" : "bg-white border-rose-100 hover:border-rose-200"
                                )}
                            >
                                <div className="flex gap-4">
                                    <div className="flex flex-col">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className={cn("text-sm font-black tracking-tight", isDark ? "text-white" : "text-slate-900")}>
                                                {candidate.customerName}
                                            </span>
                                            <Badge variant="outline" className="text-[9px] font-black uppercase h-4 px-1 border-rose-500/20 text-rose-500 bg-rose-500/5">
                                                ID: {candidate.invoiceNumber}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="flex items-center gap-1 text-[10px] font-bold text-rose-600">
                                                <AlertTriangle className="h-3 w-3" />
                                                <span>{candidate.overdueDays}d OVERDUE</span>
                                            </div>
                                            <div className="w-1 h-1 rounded-full bg-gray-300 dark:bg-white/10" />
                                            <div className="text-[10px] font-bold text-gray-500">
                                                RISK PROFILE: {candidate.riskScore}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-6 mt-4 md:mt-0">
                                    <div className="text-right">
                                        <p className={cn("text-xl font-black tracking-tighter", isDark ? "text-white" : "text-slate-900")}>
                                            {formatCurrency(candidate.amount)}
                                        </p>
                                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Outstanding balance</p>
                                    </div>

                                    <Button
                                        size="sm"
                                        onClick={() => handleSendFormalNotice(candidate.invoiceId, candidate.invoiceNumber)}
                                        disabled={submitting === candidate.invoiceId}
                                        className="rounded-2xl h-11 px-6 bg-rose-600 hover:bg-rose-700 text-white font-black uppercase text-[10px] tracking-widest shadow-lg shadow-rose-600/20"
                                    >
                                        {submitting === candidate.invoiceId ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <>
                                                <FileText className="h-4 w-4 mr-2" />
                                                Issue Notice
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    );
}
