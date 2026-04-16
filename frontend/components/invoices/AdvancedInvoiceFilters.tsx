'use client';

import React, { useState } from 'react';
import { useTheme } from '@/contexts/theme-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Filter, X, CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface AdvancedFiltersProps {
    onApply: (filters: FilterValues) => void;
    onReset: () => void;
}

export interface FilterValues {
    dateFrom?: Date;
    dateTo?: Date;
    amountMin?: number;
    amountMax?: number;
    customers?: string[];
    statuses?: string[];
}

export function AdvancedInvoiceFilters({ onApply, onReset }: AdvancedFiltersProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [open, setOpen] = useState(false);
    const [dateFrom, setDateFrom] = useState<Date | undefined>();
    const [dateTo, setDateTo] = useState<Date | undefined>();
    const [amountMin, setAmountMin] = useState<string>('');
    const [amountMax, setAmountMax] = useState<string>('');

    const handleApply = () => {
        const filters: FilterValues = {};

        if (dateFrom) filters.dateFrom = dateFrom;
        if (dateTo) filters.dateTo = dateTo;
        if (amountMin) filters.amountMin = parseFloat(amountMin);
        if (amountMax) filters.amountMax = parseFloat(amountMax);

        onApply(filters);
        setOpen(false);
    };

    const handleReset = () => {
        setDateFrom(undefined);
        setDateTo(undefined);
        setAmountMin('');
        setAmountMax('');
        onReset();
        setOpen(false);
    };

    const hasActiveFilters = dateFrom || dateTo || amountMin || amountMax;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                        "relative",
                        isDark ? 'border-[#3d4148]' : '',
                        hasActiveFilters && 'border-blue-500'
                    )}
                >
                    <Filter className="h-4 w-4 mr-2" />
                    Advanced Filters
                    {hasActiveFilters && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 bg-blue-500 rounded-full" />
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className={cn(
                    "w-96 p-4",
                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                )}
                align="end"
            >
                <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                        <h3 className={cn("font-semibold text-sm", isDark ? 'text-white' : 'text-gray-900')}>
                            Advanced Filters
                        </h3>
                        {hasActiveFilters && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleReset}
                                className={cn("h-7 text-xs", isDark ? 'hover:bg-[#2d3136]' : '')}
                            >
                                <X className="h-3 w-3 mr-1" />
                                Clear All
                            </Button>
                        )}
                    </div>

                    {/* Date Range */}
                    <div className="space-y-2">
                        <Label className={cn("text-xs font-medium", isDark ? 'text-gray-400' : 'text-gray-600')}>
                            Date Range
                        </Label>
                        <div className="grid grid-cols-2 gap-2">
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className={cn(
                                            "justify-start text-left font-normal",
                                            !dateFrom && "text-muted-foreground",
                                            isDark ? 'border-[#3d4148]' : ''
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-3 w-3" />
                                        {dateFrom ? format(dateFrom, 'dd MMM yyyy') : 'From'}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className={cn("w-auto p-0", isDark ? 'bg-[#232629] border-[#2d3136]' : '')} align="start">
                                    <Calendar
                                        mode="single"
                                        selected={dateFrom}
                                        onSelect={setDateFrom}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>

                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className={cn(
                                            "justify-start text-left font-normal",
                                            !dateTo && "text-muted-foreground",
                                            isDark ? 'border-[#3d4148]' : ''
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-3 w-3" />
                                        {dateTo ? format(dateTo, 'dd MMM yyyy') : 'To'}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className={cn("w-auto p-0", isDark ? 'bg-[#232629] border-[#2d3136]' : '')} align="start">
                                    <Calendar
                                        mode="single"
                                        selected={dateTo}
                                        onSelect={setDateTo}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                    </div>

                    {/* Amount Range */}
                    <div className="space-y-2">
                        <Label className={cn("text-xs font-medium", isDark ? 'text-gray-400' : 'text-gray-600')}>
                            Amount Range (₹)
                        </Label>
                        <div className="grid grid-cols-2 gap-2">
                            <Input
                                type="number"
                                placeholder="Min"
                                value={amountMin}
                                onChange={(e) => setAmountMin(e.target.value)}
                                className={cn(
                                    "h-9 text-sm",
                                    isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''
                                )}
                            />
                            <Input
                                type="number"
                                placeholder="Max"
                                value={amountMax}
                                onChange={(e) => setAmountMax(e.target.value)}
                                className={cn(
                                    "h-9 text-sm",
                                    isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''
                                )}
                            />
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2 pt-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setOpen(false)}
                            className={cn("flex-1", isDark ? 'border-[#3d4148]' : '')}
                        >
                            Cancel
                        </Button>
                        <Button
                            size="sm"
                            onClick={handleApply}
                            className="flex-1 bg-blue-600 hover:bg-blue-700"
                        >
                            Apply Filters
                        </Button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
