"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Calendar, AlertTriangle, Receipt, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { dashboardApi } from "@/lib/api-client";

interface PaymentEvent {
    id: string;
    type: "receivable" | "payable";
    customer?: string;
    vendor?: string;
    amount: number;
    dueDate: string;
    invoiceNumber?: string;
    billNumber?: string;
    status: "upcoming" | "due_today" | "overdue";
}

interface UpcomingPaymentsCalendarProps {
    isDark?: boolean;
}

function formatINR(value: number): string {
    if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `₹${(value / 1000).toFixed(0)}K`;
    return `₹${value}`;
}

function formatDate(date: Date): string {
    const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
    return date.toLocaleDateString("en-IN", options);
}

function getDaysUntil(dateStr: string): number {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const target = new Date(dateStr);
    target.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function getStatus(daysUntil: number): "overdue" | "due_today" | "upcoming" {
    if (daysUntil < 0) return "overdue";
    if (daysUntil === 0) return "due_today";
    return "upcoming";
}

export function UpcomingPaymentsCalendar({ isDark = false }: UpcomingPaymentsCalendarProps) {
    const router = useRouter();
    const [filter, setFilter] = useState<"all" | "receivable" | "payable">("all");
    const [payments, setPayments] = useState<PaymentEvent[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchUpcomingDues = async () => {
            try {
                setLoading(true);
                const response = await dashboardApi.getUpcomingDues();
                if (response.data?.success && response.data?.data) {
                    const data = response.data.data;

                    // Transform API data to our format
                    const transformed: PaymentEvent[] = [];

                    // Receivables (upcoming invoice payments)
                    if (data.receivables && Array.isArray(data.receivables)) {
                        data.receivables.forEach((item: any) => {
                            const daysUntil = getDaysUntil(item.dueDate);
                            transformed.push({
                                id: item.id || item.invoiceId,
                                type: "receivable",
                                customer: item.customerName || item.customer?.name,
                                amount: item.amount || item.balanceDue || item.total,
                                dueDate: item.dueDate,
                                invoiceNumber: item.invoiceNumber || item.number,
                                status: getStatus(daysUntil),
                            });
                        });
                    }

                    // Payables (upcoming bill payments)
                    if (data.payables && Array.isArray(data.payables)) {
                        data.payables.forEach((item: any) => {
                            const daysUntil = getDaysUntil(item.dueDate);
                            transformed.push({
                                id: item.id || item.billId,
                                type: "payable",
                                vendor: item.vendorName || item.vendor?.name,
                                amount: item.amount || item.balanceDue || item.total,
                                dueDate: item.dueDate,
                                billNumber: item.billNumber || item.number,
                                status: getStatus(daysUntil),
                            });
                        });
                    }

                    // Sort by due date
                    transformed.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
                    setPayments(transformed);
                }
            } catch (error) {
                console.error("Failed to fetch upcoming dues:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchUpcomingDues();
    }, []);

    const filteredPayments = useMemo(() => {
        if (filter === "all") return payments;
        return payments.filter(p => p.type === filter);
    }, [payments, filter]);

    // Calculate summaries
    const totalReceivable = payments.filter(p => p.type === "receivable").reduce((sum, p) => sum + p.amount, 0);
    const totalPayable = payments.filter(p => p.type === "payable").reduce((sum, p) => sum + p.amount, 0);
    const overdueCount = payments.filter(p => p.status === "overdue").length;
    const dueTodayCount = payments.filter(p => p.status === "due_today").length;

    const getStatusStyles = (status: string) => {
        switch (status) {
            case "overdue":
                return { bg: "bg-red-500/20", text: "text-red-500" };
            case "due_today":
                return { bg: "bg-amber-500/20", text: "text-amber-500" };
            default:
                return { bg: "bg-blue-500/20", text: "text-blue-500" };
        }
    };

    if (loading) {
        return (
            <div className={`p-5 rounded-xl border ${isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"}`}>
                <div className="animate-pulse space-y-4">
                    <div className={`h-6 w-40 rounded ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className={`h-16 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                        <div className={`h-16 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                    </div>
                    <div className="space-y-2">
                        {[1, 2, 3].map(i => (
                            <div key={i} className={`h-16 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`p-5 rounded-xl border ${isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"}`}>
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${isDark ? "bg-amber-500/20" : "bg-amber-100"}`}>
                        <Calendar className="w-4 h-4 text-amber-500" />
                    </div>
                    <div>
                        <h3 className={`font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>Upcoming Payments</h3>
                        <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Next 14 days</p>
                    </div>
                </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3 mb-4">
                <div className={`p-3 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-50"}`}>
                    <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>To Receive</p>
                    <p className="text-lg font-bold text-emerald-500">{formatINR(totalReceivable)}</p>
                </div>
                <div className={`p-3 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-50"}`}>
                    <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>To Pay</p>
                    <p className="text-lg font-bold text-red-500">{formatINR(totalPayable)}</p>
                </div>
            </div>

            {/* Alerts */}
            {(overdueCount > 0 || dueTodayCount > 0) && (
                <div className={`flex items-center gap-3 p-2 rounded-lg mb-4 ${isDark ? "bg-amber-500/10" : "bg-amber-50"}`}>
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span className={`text-xs ${isDark ? "text-amber-400" : "text-amber-700"}`}>
                        {overdueCount > 0 && `${overdueCount} overdue`}
                        {overdueCount > 0 && dueTodayCount > 0 && " · "}
                        {dueTodayCount > 0 && `${dueTodayCount} due today`}
                    </span>
                </div>
            )}

            {/* Filter Tabs */}
            <div className={`flex gap-1 p-1 rounded-lg mb-4 ${isDark ? "bg-[#2d3136]" : "bg-gray-100"}`}>
                {[
                    { key: "all", label: "All" },
                    { key: "receivable", label: "Receivables" },
                    { key: "payable", label: "Payables" },
                ].map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => setFilter(tab.key as any)}
                        className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${filter === tab.key
                                ? isDark ? "bg-[#232629] text-white" : "bg-white text-gray-900 shadow-sm"
                                : isDark ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Payments List */}
            <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredPayments.length === 0 ? (
                    <div className={`text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">No upcoming payments</p>
                    </div>
                ) : (
                    <AnimatePresence>
                        {filteredPayments.slice(0, 6).map((payment, index) => {
                            const styles = getStatusStyles(payment.status);
                            const daysUntil = getDaysUntil(payment.dueDate);

                            return (
                                <motion.div
                                    key={payment.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    transition={{ delay: index * 0.05 }}
                                    className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${isDark ? "hover:bg-[#2d3136] bg-[#2d3136]/50" : "hover:bg-gray-50 bg-gray-50/50"
                                        }`}
                                    onClick={() => router.push(payment.type === "receivable" ? `/invoices` : `/bills`)}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2 rounded-lg ${styles.bg}`}>
                                            {payment.type === "receivable" ? (
                                                <Receipt className={`w-4 h-4 ${styles.text}`} />
                                            ) : (
                                                <FileText className={`w-4 h-4 ${styles.text}`} />
                                            )}
                                        </div>
                                        <div>
                                            <p className={`text-sm font-medium ${isDark ? "text-white" : "text-gray-900"}`}>
                                                {payment.customer || payment.vendor}
                                            </p>
                                            <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                                {payment.invoiceNumber || payment.billNumber}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className={`text-sm font-semibold ${payment.type === "receivable" ? "text-emerald-500" : "text-red-500"}`}>
                                            {payment.type === "receivable" ? "+" : "-"}{formatINR(payment.amount)}
                                        </p>
                                        <Badge
                                            variant="outline"
                                            className={`text-[10px] ${payment.status === "overdue"
                                                    ? "border-red-500/30 text-red-500"
                                                    : payment.status === "due_today"
                                                        ? "border-amber-500/30 text-amber-500"
                                                        : "border-blue-500/30 text-blue-500"
                                                }`}
                                        >
                                            {payment.status === "overdue"
                                                ? `${Math.abs(daysUntil)}d overdue`
                                                : payment.status === "due_today"
                                                    ? "Today"
                                                    : `In ${daysUntil}d`}
                                        </Badge>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                )}
            </div>

            {/* Footer */}
            {filteredPayments.length > 6 && (
                <div className={`mt-3 pt-3 border-t ${isDark ? "border-[#3d4148]" : "border-gray-200"}`}>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={`w-full text-xs ${isDark ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}
                        onClick={() => router.push("/calendar")}
                    >
                        View all {filteredPayments.length} payments
                    </Button>
                </div>
            )}
        </div>
    );
}
