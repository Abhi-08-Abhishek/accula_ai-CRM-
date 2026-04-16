'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { CalendarIcon, X } from 'lucide-react';
import { format, subDays, startOfMonth, endOfMonth, subMonths, startOfQuarter, endOfQuarter } from 'date-fns';
import { cn } from '@/lib/utils';

interface DateRangeFilterProps {
    onChange: (range: { from: Date; to: Date } | null) => void;
    className?: string;
    isDark?: boolean;
}

const presetRanges = [
    { label: 'All Time', value: 'all', getValue: () => null },
    { label: 'Today', value: 'today', getValue: () => ({ from: new Date(), to: new Date() }) },
    { label: 'Last 7 Days', value: '7days', getValue: () => ({ from: subDays(new Date(), 7), to: new Date() }) },
    { label: 'Last 30 Days', value: '30days', getValue: () => ({ from: subDays(new Date(), 30), to: new Date() }) },
    { label: 'This Month', value: 'thisMonth', getValue: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }) },
    { label: 'Last Month', value: 'lastMonth', getValue: () => ({ from: startOfMonth(subMonths(new Date(), 1)), to: endOfMonth(subMonths(new Date(), 1)) }) },
    { label: 'This Quarter', value: 'thisQuarter', getValue: () => ({ from: startOfQuarter(new Date()), to: endOfQuarter(new Date()) }) },
];

export default function DateRangeFilter({ onChange, className, isDark }: DateRangeFilterProps) {
    const [selectedPreset, setSelectedPreset] = useState('all');
    const [showCustom, setShowCustom] = useState(false);
    const [customFrom, setCustomFrom] = useState('');
    const [customTo, setCustomTo] = useState('');

    const handlePresetChange = (value: string) => {
        setSelectedPreset(value);

        if (value === 'custom') {
            setShowCustom(true);
            return;
        }

        setShowCustom(false);
        const preset = presetRanges.find(p => p.value === value);
        if (preset) {
            const range = preset.getValue();
            onChange(range);
        }
    };

    const handleCustomApply = () => {
        if (customFrom && customTo) {
            onChange({ from: new Date(customFrom), to: new Date(customTo) });
        }
    };

    const handleClearCustom = () => {
        setCustomFrom('');
        setCustomTo('');
        setSelectedPreset('all');
        setShowCustom(false);
        onChange(null);
    };

    return (
        <div className={cn("flex items-center gap-2", className)}>
            <Select value={selectedPreset} onValueChange={handlePresetChange}>
                <SelectTrigger className={cn("w-[160px]", isDark ? "bg-[#2d3136] border-[#3d4148]" : "")}>
                    <CalendarIcon className="w-4 h-4 mr-2 opacity-50" />
                    <SelectValue placeholder="Date Range" />
                </SelectTrigger>
                <SelectContent className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                    {presetRanges.map((preset) => (
                        <SelectItem key={preset.value} value={preset.value}>
                            {preset.label}
                        </SelectItem>
                    ))}
                    <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
            </Select>

            {showCustom && (
                <div className="flex items-center gap-2">
                    <Input
                        type="date"
                        value={customFrom}
                        onChange={(e) => setCustomFrom(e.target.value)}
                        className={cn("w-[130px]", isDark ? "bg-[#2d3136] border-[#3d4148]" : "")}
                        placeholder="From"
                    />
                    <span className={isDark ? "text-gray-500" : "text-gray-400"}>to</span>
                    <Input
                        type="date"
                        value={customTo}
                        onChange={(e) => setCustomTo(e.target.value)}
                        className={cn("w-[130px]", isDark ? "bg-[#2d3136] border-[#3d4148]" : "")}
                        placeholder="To"
                    />
                    <Button size="sm" onClick={handleCustomApply} className="bg-blue-600 hover:bg-blue-700">
                        Apply
                    </Button>
                    <Button size="sm" variant="ghost" onClick={handleClearCustom}>
                        <X className="w-4 h-4" />
                    </Button>
                </div>
            )}
        </div>
    );
}
