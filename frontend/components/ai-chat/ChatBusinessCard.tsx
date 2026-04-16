// components/ai-chat/ChatBusinessCard.tsx
'use client';

import React from 'react';
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle, Info } from 'lucide-react';

export interface BusinessCardProps {
    title: string;
    value: string | number;
    change?: number;
    status?: 'healthy' | 'warning' | 'danger' | 'info';
    description?: string;
    footer?: string;
}

export default function ChatBusinessCard({
    title,
    value,
    change,
    status = 'info',
    description,
    footer
}: BusinessCardProps) {
    const getStatusColor = () => {
        switch (status) {
            case 'healthy': return 'text-green-500 bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800';
            case 'warning': return 'text-amber-500 bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800';
            case 'danger': return 'text-red-500 bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800';
            default: return 'text-blue-500 bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800';
        }
    };

    const getStatusIcon = () => {
        switch (status) {
            case 'healthy': return <CheckCircle className="w-5 h-5 text-green-500" />;
            case 'warning': return <AlertCircle className="w-5 h-5 text-amber-500" />;
            case 'danger': return <AlertCircle className="w-5 h-5 text-red-500" />;
            default: return <Info className="w-5 h-5 text-blue-500" />;
        }
    };

    return (
        <div className={`mt-4 p-4 rounded-2xl border ${getStatusColor()} shadow-sm transition-all hover:shadow-md`}>
            <div className="flex justify-between items-start mb-2">
                <div>
                    <h6 className="text-[10px] font-bold uppercase tracking-wider opacity-70">{title}</h6>
                    <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-xl font-bold dark:text-white">
                            {typeof value === 'number' ? `₹${value.toLocaleString()}` : value}
                        </span>
                        {change !== undefined && (
                            <span className={`text-[10px] font-bold flex items-center gap-0.5 ${change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                {change >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                {Math.abs(change)}%
                            </span>
                        )}
                    </div>
                </div>
                {getStatusIcon()}
            </div>

            {description && (
                <p className="text-[12px] text-gray-600 dark:text-gray-300 mt-2 leading-relaxed">
                    {description}
                </p>
            )}

            {footer && (
                <div className="mt-3 pt-3 border-t border-black/5 dark:border-white/5">
                    <p className="text-[10px] text-gray-500 font-medium">
                        {footer}
                    </p>
                </div>
            )}
        </div>
    );
}
