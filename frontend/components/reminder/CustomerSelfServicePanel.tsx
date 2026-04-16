"use client";

import { useState, useEffect } from "react";
import { useTheme } from "@/contexts/theme-context";
import { usePortalAuth } from "@/contexts/portal-auth-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { portalDataApi } from '@/lib/portal-api';;
import {
    Calendar, Clock, AlertTriangle, CheckCircle2,
    Loader2, HandCoins, BellOff, FileWarning
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface SelfServiceStatus {
    paymentPromise?: {
        promiseDate: string;
        promisedAt: string;
        notes?: string;
    };
    snooze?: {
        snoozedUntil: string;
        reason?: string;
        snoozeCount: number;
    };
    dispute?: {
        status: string;
        reason: string;
        raisedAt: string;
    };
}

interface CustomerSelfServicePanelProps {
    invoiceId: string;
    invoiceNumber?: string;
    amountDue: number;
    dueDate: string;
    isPortal?: boolean; // If true, uses portal endpoints
}

export function CustomerSelfServicePanel({
    invoiceId,
    invoiceNumber,
    amountDue,
    dueDate,
    isPortal = false
}: CustomerSelfServicePanelProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();
    const { isAuthenticated } = usePortalAuth();

    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<SelfServiceStatus | null>(null);

    // Dialog states
    const [promiseDialogOpen, setPromiseDialogOpen] = useState(false);
    const [snoozeDialogOpen, setSnoozeDialogOpen] = useState(false);
    const [disputeDialogOpen, setDisputeDialogOpen] = useState(false);

    // Form states
    const [promiseDate, setPromiseDate] = useState("");
    const [promiseNotes, setPromiseNotes] = useState("");
    const [snoozeDays, setSnoozeDays] = useState(3);
    const [snoozeReason, setSnoozeReason] = useState("");
    const [disputeReason, setDisputeReason] = useState("");

    const fetchStatus = async () => {
        try {
            let res;
            if (isPortal) {
                res = await portalDataApi.getInvoiceSelfServiceStatus(invoiceId);
            } else {
                res = await api.get(`/v1/reminders/self-service/${invoiceId}/status`);
            }

            if (res.data.success) {
                setStatus(res.data.data);
            }
        } catch (err) {
            // Status not found is ok
        }
    };

    useEffect(() => {
        if (invoiceId) {
            fetchStatus();
        }
    }, [invoiceId, isPortal]);

    const handlePaymentPromise = async () => {
        if (!promiseDate) {
            toast({ title: "Error", description: "Please select a date", variant: "destructive" });
            return;
        }

        try {
            setLoading(true);
            let res;
            if (isPortal) {
                res = await portalDataApi.createPaymentPromise(invoiceId, {
                    promiseDate,
                    notes: promiseNotes || undefined
                });
            } else {
                res = await api.post(`/v1/reminders/self-service/${invoiceId}/promise`, {
                    promiseDate,
                    notes: promiseNotes || undefined
                });
            }

            if (res.data.success) {
                toast({ title: "Success", description: "Payment promise recorded" });
                setPromiseDialogOpen(false);
                setPromiseDate("");
                setPromiseNotes("");
                fetchStatus();
            } else {
                toast({
                    title: "Error",
                    description: res.data.message || "Failed to record promise",
                    variant: "destructive"
                });
            }
        } catch (err: any) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to record promise",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    const handleSnooze = async () => {
        if (snoozeDays < 1 || snoozeDays > 14) {
            toast({ title: "Error", description: "Snooze must be 1-14 days", variant: "destructive" });
            return;
        }

        try {
            setLoading(true);
            let res;
            if (isPortal) {
                res = await portalDataApi.snoozeReminder(invoiceId, {
                    days: snoozeDays,
                    reason: snoozeReason || undefined
                });
            } else {
                res = await api.post(`/v1/reminders/self-service/${invoiceId}/snooze`, {
                    days: snoozeDays,
                    reason: snoozeReason || undefined
                });
            }

            if (res.data.success) {
                toast({ title: "Success", description: `Reminders snoozed for ${snoozeDays} days` });
                setSnoozeDialogOpen(false);
                setSnoozeDays(3);
                setSnoozeReason("");
                fetchStatus();
            } else {
                toast({
                    title: "Error",
                    description: res.data.message || "Failed to snooze",
                    variant: "destructive"
                });
            }
        } catch (err: any) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to snooze",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDispute = async () => {
        if (!disputeReason.trim()) {
            toast({ title: "Error", description: "Please provide a reason", variant: "destructive" });
            return;
        }

        try {
            setLoading(true);
            let res;
            if (isPortal) {
                res = await portalDataApi.raiseDispute(invoiceId, {
                    reason: disputeReason
                });
            } else {
                res = await api.post(`/v1/reminders/self-service/${invoiceId}/dispute`, {
                    reason: disputeReason
                });
            }

            if (res.data.success) {
                toast({ title: "Success", description: "Dispute raised successfully" });
                setDisputeDialogOpen(false);
                setDisputeReason("");
                fetchStatus();
            } else {
                toast({
                    title: "Error",
                    description: res.data.message || "Failed to raise dispute",
                    variant: "destructive"
                });
            }
        } catch (err: any) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to raise dispute",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    const isOverdue = new Date(dueDate) < new Date();

    return (
        <Card className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className={cn("text-base", isDark ? "text-white" : "")}>
                            Self-Service Options
                        </CardTitle>
                        <CardDescription>
                            {invoiceNumber && `Invoice #${invoiceNumber}`}
                        </CardDescription>
                    </div>
                    {isOverdue && (
                        <Badge variant="destructive" className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Overdue
                        </Badge>
                    )}
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Invoice Summary */}
                <div className={cn(
                    "p-3 rounded-lg",
                    isDark ? "bg-[#1a1d20]" : "bg-gray-50"
                )}>
                    <div className="flex justify-between items-center">
                        <span className={isDark ? "text-gray-400" : "text-gray-600"}>Amount Due</span>
                        <span className={cn("font-bold text-lg", isDark ? "text-white" : "text-gray-900")}>
                            ₹{amountDue.toLocaleString()}
                        </span>
                    </div>
                    <div className="flex justify-between items-center mt-1">
                        <span className={isDark ? "text-gray-400" : "text-gray-600"}>Due Date</span>
                        <span className={isOverdue ? "text-red-500 font-medium" : (isDark ? "text-gray-300" : "text-gray-700")}>
                            {new Date(dueDate).toLocaleDateString()}
                        </span>
                    </div>
                </div>

                {/* Active Status */}
                {status && (
                    <div className="space-y-2">
                        {status.paymentPromise && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="flex items-center gap-2 p-2 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"
                            >
                                <CheckCircle2 className="h-4 w-4 text-green-600" />
                                <span className="text-sm text-green-700 dark:text-green-400">
                                    Promise to pay by {new Date(status.paymentPromise.promiseDate).toLocaleDateString()}
                                </span>
                            </motion.div>
                        )}
                        {status.snooze && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="flex items-center gap-2 p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800"
                            >
                                <BellOff className="h-4 w-4 text-blue-600" />
                                <span className="text-sm text-blue-700 dark:text-blue-400">
                                    Snoozed until {new Date(status.snooze.snoozedUntil).toLocaleDateString()}
                                </span>
                            </motion.div>
                        )}
                        {status.dispute && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="flex items-center gap-2 p-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800"
                            >
                                <FileWarning className="h-4 w-4 text-orange-600" />
                                <span className="text-sm text-orange-700 dark:text-orange-400">
                                    Dispute: {status.dispute.status}
                                </span>
                            </motion.div>
                        )}
                    </div>
                )}

                {/* Action Buttons */}
                <div className="grid grid-cols-3 gap-2">
                    {/* Payment Promise */}
                    <Dialog open={promiseDialogOpen} onOpenChange={setPromiseDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="outline" className="flex flex-col h-auto py-3">
                                <HandCoins className="h-5 w-5 mb-1" />
                                <span className="text-xs">Promise</span>
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Promise to Pay</DialogTitle>
                                <DialogDescription>
                                    Select when you will make the payment
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                    <Label>Payment Date</Label>
                                    <Input
                                        type="date"
                                        value={promiseDate}
                                        min={new Date().toISOString().split('T')[0]}
                                        onChange={(e) => setPromiseDate(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Notes (optional)</Label>
                                    <Textarea
                                        placeholder="Any additional notes..."
                                        value={promiseNotes}
                                        onChange={(e) => setPromiseNotes(e.target.value)}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setPromiseDialogOpen(false)}>Cancel</Button>
                                <Button onClick={handlePaymentPromise} disabled={loading}>
                                    {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                                    Confirm Promise
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* Snooze */}
                    <Dialog open={snoozeDialogOpen} onOpenChange={setSnoozeDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="outline" className="flex flex-col h-auto py-3">
                                <BellOff className="h-5 w-5 mb-1" />
                                <span className="text-xs">Snooze</span>
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Snooze Reminders</DialogTitle>
                                <DialogDescription>
                                    Pause reminders for a few days
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                    <Label>Snooze for (days)</Label>
                                    <Input
                                        type="number"
                                        min="1"
                                        max="14"
                                        value={snoozeDays}
                                        onChange={(e) => setSnoozeDays(parseInt(e.target.value) || 3)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Reason (optional)</Label>
                                    <Textarea
                                        placeholder="Why do you need more time?"
                                        value={snoozeReason}
                                        onChange={(e) => setSnoozeReason(e.target.value)}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setSnoozeDialogOpen(false)}>Cancel</Button>
                                <Button onClick={handleSnooze} disabled={loading}>
                                    {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                                    Snooze Reminders
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* Dispute */}
                    <Dialog open={disputeDialogOpen} onOpenChange={setDisputeDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="outline" className="flex flex-col h-auto py-3">
                                <FileWarning className="h-5 w-5 mb-1" />
                                <span className="text-xs">Dispute</span>
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Raise Dispute</DialogTitle>
                                <DialogDescription>
                                    Report an issue with this invoice
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                    <Label>Reason for Dispute</Label>
                                    <Textarea
                                        placeholder="Please describe the issue..."
                                        value={disputeReason}
                                        onChange={(e) => setDisputeReason(e.target.value)}
                                        rows={4}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setDisputeDialogOpen(false)}>Cancel</Button>
                                <Button variant="destructive" onClick={handleDispute} disabled={loading}>
                                    {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                                    Raise Dispute
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardContent>
        </Card>
    );
}

export default CustomerSelfServicePanel;
