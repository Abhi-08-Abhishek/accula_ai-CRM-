'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
    Receipt,
    FileCheck,
    FileText,
    Truck,
    Users,
    Package,
    Plus,
    Zap,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

interface QuickAction {
    label: string;
    icon: React.ElementType;
    href: string;
    color: string;
    description?: string;
}

interface QuickActionsPanelProps {
    isDark?: boolean;
    actions?: QuickAction[];
}

const defaultActions: QuickAction[] = [
    {
        label: 'New Invoice',
        icon: Receipt,
        href: '/invoices/new',
        color: 'blue',
        description: 'Create invoice',
    },
    {
        label: 'New Estimate',
        icon: FileCheck,
        href: '/estimates/new',
        color: 'emerald',
        description: 'Create estimate',
    },
    {
        label: 'New Bill',
        icon: FileText,
        href: '/bills/new',
        color: 'violet',
        description: 'Record bill',
    },
    {
        label: 'Purchase Order',
        icon: Truck,
        href: '/purchase-orders/new',
        color: 'amber',
        description: 'Create PO',
    },
    {
        label: 'Add Customer',
        icon: Users,
        href: '/customers',
        color: 'rose',
        description: 'New customer',
    },
    {
        label: 'Add Product',
        icon: Package,
        href: '/products',
        color: 'indigo',
        description: 'New product',
    },
];

/**
 * Quick Actions Panel Component
 * Provides quick access to common actions
 */
export default function QuickActionsPanel({
    isDark = false,
    actions = defaultActions,
}: QuickActionsPanelProps) {
    const router = useRouter();

    const colorClasses: Record<string, { bg: string; text: string; hover: string }> = {
        blue: {
            bg: 'bg-blue-500/10',
            text: 'text-blue-500',
            hover: 'hover:bg-blue-500/20',
        },
        emerald: {
            bg: 'bg-emerald-500/10',
            text: 'text-emerald-500',
            hover: 'hover:bg-emerald-500/20',
        },
        violet: {
            bg: 'bg-violet-500/10',
            text: 'text-violet-500',
            hover: 'hover:bg-violet-500/20',
        },
        amber: {
            bg: 'bg-amber-500/10',
            text: 'text-amber-500',
            hover: 'hover:bg-amber-500/20',
        },
        rose: {
            bg: 'bg-rose-500/10',
            text: 'text-rose-500',
            hover: 'hover:bg-rose-500/20',
        },
        indigo: {
            bg: 'bg-indigo-500/10',
            text: 'text-indigo-500',
            hover: 'hover:bg-indigo-500/20',
        },
    };

    return (
        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
            <CardHeader className="pb-4">
                <div className="flex items-center gap-2">
                    <Zap className={`w-5 h-5 ${isDark ? 'text-yellow-400' : 'text-yellow-500'}`} />
                    <CardTitle className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        Quick Actions
                    </CardTitle>
                </div>
                <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                    Common tasks at your fingertips
                </p>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {actions.map((action) => {
                        const Icon = action.icon;
                        const colors = colorClasses[action.color] || colorClasses.blue;

                        return (
                            <button
                                key={action.label}
                                onClick={() => router.push(action.href)}
                                className={`flex flex-col items-center justify-center p-4 rounded-xl transition-all ${colors.bg
                                    } ${colors.hover} ${isDark ? 'border border-[#2d3136]' : 'border border-gray-200'}`}
                            >
                                <div className={`p-2 rounded-lg ${colors.bg} mb-2`}>
                                    <Icon className={`w-5 h-5 ${colors.text}`} />
                                </div>
                                <span
                                    className={`text-sm font-medium text-center ${isDark ? 'text-white' : 'text-gray-900'
                                        }`}
                                >
                                    {action.label}
                                </span>
                                {action.description && (
                                    <span
                                        className={`text-xs text-center mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'
                                            }`}
                                    >
                                        {action.description}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
}
