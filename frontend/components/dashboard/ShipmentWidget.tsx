'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logisticsApi } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { Truck, Package, CheckCircle2, AlertCircle, ChevronRight, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface ShipmentWidgetProps {
    isDark: boolean;
}

interface ShipmentSummary {
    total: number;
    byStatus: Record<string, number>;
    recentShipments: Array<{
        id: string;
        shipmentNumber: string;
        status: string;
        destCity?: string;
        carrier?: { name: string };
    }>;
}

const getStatusColor = (status: string, isDark: boolean) => {
    const colors: Record<string, string> = {
        Draft: isDark ? 'text-gray-400' : 'text-gray-600',
        Pending: isDark ? 'text-yellow-400' : 'text-yellow-600',
        InTransit: isDark ? 'text-purple-400' : 'text-purple-600',
        OutForDelivery: isDark ? 'text-orange-400' : 'text-orange-600',
        Delivered: isDark ? 'text-emerald-400' : 'text-emerald-600',
        Failed: isDark ? 'text-red-400' : 'text-red-600',
    };
    return colors[status] || colors.Draft;
};

const getStatusIcon = (status: string) => {
    if (status === 'Delivered') return CheckCircle2;
    if (['Failed', 'Exception'].includes(status)) return AlertCircle;
    if (['InTransit', 'OutForDelivery'].includes(status)) return Truck;
    return Clock;
};

export function ShipmentWidget({ isDark }: ShipmentWidgetProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [summary, setSummary] = useState<ShipmentSummary | null>(null);

    useEffect(() => {
        fetchSummary();
    }, []);

    const fetchSummary = async () => {
        try {
            const res = await logisticsApi.getSummary();
            if (res.data?.data) {
                setSummary(res.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch shipment summary:', err);
        } finally {
            setLoading(false);
        }
    };

    // Calculate stats
    const inTransit = (summary?.byStatus?.InTransit || 0) + (summary?.byStatus?.OutForDelivery || 0) + (summary?.byStatus?.AtHub || 0);
    const delivered = summary?.byStatus?.Delivered || 0;
    const pending = (summary?.byStatus?.Draft || 0) + (summary?.byStatus?.Pending || 0) + (summary?.byStatus?.AwaitingPickup || 0);
    const issues = (summary?.byStatus?.Failed || 0) + (summary?.byStatus?.Exception || 0);

    return (
        <div className={cn(
            "p-5 rounded-xl border",
            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
        )}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className={cn(
                        "p-2 rounded-lg",
                        isDark ? 'bg-purple-500/20' : 'bg-purple-100'
                    )}>
                        <Truck className="w-4 h-4 text-purple-500" />
                    </div>
                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        Shipments
                    </h3>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push('/logistics')}
                    className={`text-xs ${isDark ? 'text-purple-400 hover:text-purple-300' : 'text-purple-600 hover:text-purple-700'}`}
                >
                    View All <ChevronRight className="w-3 h-3 ml-1" />
                </Button>
            </div>

            {loading ? (
                <div className="space-y-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </div>
            ) : !summary || summary.total === 0 ? (
                <div className={`text-center py-6 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                    <Package className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-medium">No shipments yet</p>
                    <Button
                        size="sm"
                        className="mt-3"
                        onClick={() => router.push('/logistics/new')}
                    >
                        Create Shipment
                    </Button>
                </div>
            ) : (
                <>
                    {/* Quick Stats */}
                    <div className="grid grid-cols-4 gap-2 mb-4">
                        {[
                            { label: 'Total', value: summary.total, color: 'blue' },
                            { label: 'In Transit', value: inTransit, color: 'purple' },
                            { label: 'Delivered', value: delivered, color: 'emerald' },
                            { label: 'Issues', value: issues, color: 'red' },
                        ].map((stat, i) => (
                            <div
                                key={i}
                                className={cn(
                                    "p-2 rounded-lg text-center",
                                    isDark ? 'bg-[#2d3136]' : 'bg-gray-50'
                                )}
                            >
                                <p className={cn(
                                    "text-lg font-bold",
                                    stat.color === 'blue' ? 'text-blue-500' :
                                        stat.color === 'purple' ? 'text-purple-500' :
                                            stat.color === 'emerald' ? 'text-emerald-500' :
                                                'text-red-500'
                                )}>
                                    {stat.value}
                                </p>
                                <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    {stat.label}
                                </p>
                            </div>
                        ))}
                    </div>

                    {/* Recent Shipments */}
                    {summary.recentShipments && summary.recentShipments.length > 0 && (
                        <div className="space-y-2">
                            <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                Recent Shipments
                            </p>
                            {summary.recentShipments.slice(0, 3).map(shipment => {
                                const StatusIcon = getStatusIcon(shipment.status);
                                return (
                                    <div
                                        key={shipment.id}
                                        onClick={() => router.push(`/logistics/${shipment.id}`)}
                                        className={cn(
                                            "flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors",
                                            isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50'
                                        )}
                                    >
                                        <div className="flex items-center gap-2">
                                            <StatusIcon className={cn("w-4 h-4", getStatusColor(shipment.status, isDark))} />
                                            <div>
                                                <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {shipment.shipmentNumber}
                                                </p>
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    {shipment.destCity || 'No destination'}
                                                </p>
                                            </div>
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className={cn(
                                                "text-[10px]",
                                                getStatusColor(shipment.status, isDark),
                                                isDark ? 'border-[#3d4148]' : ''
                                            )}
                                        >
                                            {shipment.status.replace(/([A-Z])/g, ' $1').trim()}
                                        </Badge>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
