"use client";

import React from "react";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Scale,
    Calculator,
    Wallet,
    TrendingUp,
    TrendingDown,
    Users,
    Receipt,
    Building2,
    BookOpen,
    Sparkles,
    History,
    ChevronRight,
    Brain,
    Truck,
    Settings,
    Activity,
} from "lucide-react";

interface SidebarItem {
    id: string;
    label: string;
    icon: any;
    badge?: string;
}

interface ReportSidebarProps {
    activeTab: string;
    onTabChange: (id: string) => void;
    isDark: boolean;
}

export const sidebarItems: SidebarItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'trial-balance', label: 'Trial Balance', icon: Scale },
    { id: 'profit-loss', label: 'Profit & Loss', icon: TrendingUp },
    { id: 'balance-sheet', label: 'Balance Sheet', icon: Calculator },
    { id: 'cash-flow', label: 'Cash Flow', icon: Wallet },
    { id: 'ar-aging', label: 'Receivables Aging', icon: TrendingUp },
    { id: 'ap-aging', label: 'Payables Aging', icon: TrendingDown },
    { id: 'customer-balance', label: 'Customer Balances', icon: Users },
    { id: 'sales-by-item', label: 'Sales by Item', icon: Receipt },
    { id: 'sales-by-customer', label: 'Sales by Customer', icon: Building2 },
    { id: 'ledger', label: 'General Ledger', icon: BookOpen },
    { id: 'payment-flow', label: 'Payment Flow', icon: Wallet, badge: 'Live' },
    { id: 'customer-insights', label: 'Customer Insights', icon: Brain, badge: 'AI' },
    { id: 'vendor-insights', label: 'Vendor Insights', icon: Truck, badge: 'AI' },
    { id: 'gst', label: 'GST Reports', icon: Sparkles, badge: 'AI' },
    { id: 'cfo-benchmark', label: 'CFO Benchmarks', icon: Activity, badge: 'New' },
    { id: 'history', label: 'Report History', icon: History },
    // { id: 'settings', label: 'Reporting Settings', icon: Settings },
];

export function ReportSidebar({ activeTab, onTabChange, isDark }: ReportSidebarProps) {
    return (
        <nav className={cn(
            "w-56 border-r overflow-y-auto transition-all duration-300",
            isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
        )}>
            <div className="p-3">
                <p className={cn(
                    "text-xs font-medium uppercase tracking-wide mb-2 px-3",
                    isDark ? "text-gray-500" : "text-gray-400"
                )}>Reports</p>
                <div className="space-y-1">
                    {sidebarItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => onTabChange(item.id)}
                            className={cn(
                                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group",
                                activeTab === item.id
                                    ? isDark ? "bg-blue-600/20 text-blue-400 shadow-[inset_0_0_10px_rgba(37,99,235,0.1)]" : "bg-blue-50 text-blue-600 shadow-sm"
                                    : isDark ? "text-gray-300 hover:bg-[#2d3136]" : "text-gray-700 hover:bg-gray-50"
                            )}
                        >
                            <item.icon className={cn(
                                "w-4 h-4 transition-transform group-hover:scale-110",
                                activeTab === item.id ? "text-blue-500" : "text-gray-400"
                            )} />
                            <span className="flex-1 text-left">{item.label}</span>
                            {item.badge === 'AI' && (
                                <span className="px-1 py-0.5 rounded text-[9px] font-bold bg-gradient-to-r from-violet-500 to-purple-500 text-white ml-auto">AI</span>
                            )}
                            {activeTab === item.id && !item.badge && (
                                <ChevronRight className="w-4 h-4 ml-auto opacity-50" />
                            )}
                        </button>
                    ))}
                </div>
            </div>
        </nav>
    );
}
