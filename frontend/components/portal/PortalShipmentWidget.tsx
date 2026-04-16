'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Truck, Package, CheckCircle2, AlertCircle, ChevronRight, Clock, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface PortalShipmentWidgetProps {
    isDark: boolean;
    portalType: 'customer' | 'vendor';
    fetchShipmentsSummary: () => Promise<any>;
    navigateTo: string;
}

interface ShipmentSummary {
    total: number;
    inTransit: number;
    pending: number;
    delivered: number;
    issues: number;
    recentShipments?: Array<{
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

export function PortalShipmentWidget({ isDark, portalType, fetchShipmentsSummary, navigateTo }: PortalShipmentWidgetProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [summary, setSummary] = useState<ShipmentSummary | null>(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const res = await fetchShipmentsSummary();
            if (res.data?.success && res.data?.data) {
                setSummary(res.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch shipment summary:', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={cn(
            "rounded-xl border overflow-hidden",
            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
        )}>
            <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                <div className="flex items-center gap-2">
                    <div className={cn(
                        "p-2 rounded-lg",
                        isDark ? 'bg-purple-500/20' : 'bg-purple-100'
                    )}>
                        <Truck className="w-4 h-4 text-purple-500" />
                    </div>
                    <div>
                        <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {portalType === 'customer' ? 'My Shipments' : 'Outbound Shipments'}
                        </h2>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            Track your {portalType === 'customer' ? 'orders' : 'dispatches'}
                        </p>
                    </div>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push(navigateTo)}
                    className={`gap-1 ${isDark ? 'text-purple-400 hover:text-purple-300' : 'text-purple-600 hover:text-purple-700'}`}
                >
                    View All <ChevronRight className="w-4 h-4" />
                </Button>
            </div>

            <div className="p-4">
                {loading ? (
                    <div className="space-y-3">
                        <div className="grid grid-cols-4 gap-2">
                            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-14" />)}
                        </div>
                        <Skeleton className="h-12 w-full" />
                    </div>
                ) : !summary || summary.total === 0 ? (
                    <div className={`text-center py-6 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                        <Package className="w-10 h-10 mx-auto mb-2 opacity-50" />
                        <p className="text-sm font-medium">No shipments yet</p>
                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                            Shipments will appear here once created
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Stats Row */}
                        <div className="grid grid-cols-4 gap-2 mb-4">
                            {[
                                { label: 'Total', value: summary.total, color: 'blue' },
                                { label: 'In Transit', value: summary.inTransit, color: 'purple' },
                                { label: 'Delivered', value: summary.delivered, color: 'emerald' },
                                { label: 'Issues', value: summary.issues, color: 'red' },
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
                                {summary.recentShipments.slice(0, 3).map(shipment => {
                                    const StatusIcon = getStatusIcon(shipment.status);
                                    return (
                                        <div
                                            key={shipment.id}
                                            onClick={() => router.push(`${navigateTo}/${shipment.id}`)}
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
                                                    {shipment.destCity && (
                                                        <p className={`text-xs flex items-center gap-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                            <MapPin className="w-3 h-3" />
                                                            {shipment.destCity}
                                                        </p>
                                                    )}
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
        </div>
    );
}
