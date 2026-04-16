'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, TrendingUp, ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Customer {
    id: string;
    name: string;
    amount: number;
    invoiceCount?: number;
}

interface TopCustomersWidgetProps {
    customers: Customer[];
    isDark?: boolean;
    limit?: number;
}

/**
 * Top Customers Widget Component
 * Displays top customers by revenue
 */
export default function TopCustomersWidget({
    customers,
    isDark = false,
    limit = 5,
}: TopCustomersWidgetProps) {
    const router = useRouter();
    const topCustomers = customers.slice(0, limit);

    const formatCurrency = (value: number) => {
        if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
        if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
        return `₹${value.toLocaleString('en-IN')}`;
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map((word) => word[0])
            .join('')
            .substring(0, 2)
            .toUpperCase();
    };

    const getColorForIndex = (index: number) => {
        const colors = [
            'from-blue-500 to-blue-600',
            'from-emerald-500 to-emerald-600',
            'from-violet-500 to-violet-600',
            'from-amber-500 to-amber-600',
            'from-rose-500 to-rose-600',
        ];
        return colors[index % colors.length];
    };

    return (
        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
            <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Top Customers
                        </CardTitle>
                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            By revenue this month
                        </p>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push('/customers')}
                        className={`text-xs ${isDark ? 'text-blue-400 hover:bg-[#2d3136]' : 'text-blue-600'}`}
                    >
                        View All
                        <ChevronRight className="w-3 h-3 ml-1" />
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                {topCustomers.length > 0 ? (
                    <div className="space-y-3">
                        {topCustomers.map((customer, index) => (
                            <div
                                key={customer.id}
                                onClick={() => router.push(`/customers/${customer.id}`)}
                                className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50'
                                    }`}
                            >
                                <div className="flex items-center gap-3 flex-1">
                                    {/* Rank Badge */}
                                    <div
                                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white bg-gradient-to-br ${getColorForIndex(
                                            index
                                        )}`}
                                    >
                                        {index + 1}
                                    </div>

                                    {/* Customer Info */}
                                    <div className="flex-1 min-w-0">
                                        <p
                                            className={`text-sm font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'
                                                }`}
                                        >
                                            {customer.name}
                                        </p>
                                        {customer.invoiceCount && (
                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                {customer.invoiceCount} invoice{customer.invoiceCount !== 1 ? 's' : ''}
                                            </p>
                                        )}
                                    </div>

                                    {/* Amount */}
                                    <div className="text-right">
                                        <p
                                            className={`text-sm font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-600'
                                                }`}
                                        >
                                            {formatCurrency(customer.amount)}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-8">
                        <Users
                            className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'
                                }`}
                        />
                        <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            No customer data available
                        </p>
                        <Button
                            size="sm"
                            className="mt-3"
                            onClick={() => router.push('/customers')}
                        >
                            Add Customer
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
