"use client";

import React from "react";
import { Calendar, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { motion } from "framer-motion";

export type DateRangeOption =
    | "today"
    | "yesterday"
    | "last7days"
    | "last30days"
    | "thisMonth"
    | "lastMonth"
    | "thisQuarter"
    | "thisYear"
    | "custom";

interface DateRangeSelectorProps {
    value: DateRangeOption;
    onChange: (value: DateRangeOption) => void;
    className?: string;
}

const dateRangeLabels: Record<DateRangeOption, string> = {
    today: "Today",
    yesterday: "Yesterday",
    last7days: "Last 7 Days",
    last30days: "Last 30 Days",
    thisMonth: "This Month",
    lastMonth: "Last Month",
    thisQuarter: "This Quarter",
    thisYear: "This Year",
    custom: "Custom Range",
};

export function getDateRangeFromOption(option: DateRangeOption): { startDate: Date; endDate: Date } {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    switch (option) {
        case "today":
            return { startDate: today, endDate: now };
        case "yesterday":
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            return { startDate: yesterday, endDate: today };
        case "last7days":
            const last7 = new Date(today);
            last7.setDate(last7.getDate() - 7);
            return { startDate: last7, endDate: now };
        case "last30days":
            const last30 = new Date(today);
            last30.setDate(last30.getDate() - 30);
            return { startDate: last30, endDate: now };
        case "thisMonth":
            const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
            return { startDate: monthStart, endDate: now };
        case "lastMonth":
            const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
            return { startDate: lastMonthStart, endDate: lastMonthEnd };
        case "thisQuarter":
            const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
            const quarterStart = new Date(now.getFullYear(), quarterMonth, 1);
            return { startDate: quarterStart, endDate: now };
        case "thisYear":
            const yearStart = new Date(now.getFullYear(), 0, 1);
            return { startDate: yearStart, endDate: now };
        default:
            return { startDate: today, endDate: now };
    }
}

export function DateRangeSelector({ value, onChange, className = "" }: DateRangeSelectorProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            className={className}
        >
            <Select value={value} onValueChange={(v) => onChange(v as DateRangeOption)}>
                <SelectTrigger className="w-[180px] h-9 text-sm bg-transparent border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                    <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-blue-500" />
                        <SelectValue placeholder="Select range" />
                    </div>
                </SelectTrigger>
                <SelectContent>
                    {(Object.keys(dateRangeLabels) as DateRangeOption[])
                        .filter(key => key !== "custom") // Hide custom for now
                        .map((key) => (
                            <SelectItem key={key} value={key} className="text-sm">
                                {dateRangeLabels[key]}
                            </SelectItem>
                        ))}
                </SelectContent>
            </Select>
        </motion.div>
    );
}
