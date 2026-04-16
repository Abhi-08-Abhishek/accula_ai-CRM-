'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useRouter } from 'next/navigation';
import {
    Package, AlertTriangle, ChevronRight, RefreshCw, TrendingDown
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { itemApi } from '@/lib/api-client';

interface LowStockWidgetProps {
    isDark?: boolean;
}

interface LowStockItem {
    id: string;
    title: string;
    sku?: string;
    currentStock: number;
    minStock: number;
    stockDeficit: number;
}

export default function LowStockWidget({ isDark }: LowStockWidgetProps) {
    const { toast } = useToast();
    const router = useRouter();
    const [items, setItems] = useState<LowStockItem[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadLowStockItems();
    }, []);

    const loadLowStockItems = async () => {
        setLoading(true);
        try {
            console.log('📦 [LowStockWidget] Loading low stock items...');
            const res = await itemApi.getLowStock();
            console.log('📦 [LowStockWidget] Data received:', res.data);

            // Backend returns { items, lowStock, outOfStock, summary }
            const lowStockItems = res.data.lowStock || [];
            const outOfStockItems = res.data.outOfStock || [];

            // Combine both arrays (out of stock is more critical)
            const allLowItems = [...outOfStockItems, ...lowStockItems];

            const mappedItems = allLowItems.map((item: any) => {
                const minStock = item.reorderPoint !== null ? item.reorderPoint : 10;
                return {
                    id: item.id,
                    title: item.title,
                    sku: item.sku,
                    currentStock: item.quantity,
                    minStock: minStock,
                    stockDeficit: Math.max(0, minStock - (item.quantity || 0))
                };
            }).slice(0, 5);

            setItems(mappedItems);
        } catch (err: any) {
            console.error('Failed to load low stock items:', err?.message);
        } finally {
            setLoading(false);
        }
    };

    const getUrgencyColor = (deficit: number, minStock: number) => {
        const ratio = deficit / minStock;
        if (ratio >= 1) return 'text-red-500 bg-red-500/10';
        if (ratio >= 0.5) return 'text-amber-500 bg-amber-500/10';
        return 'text-yellow-500 bg-yellow-500/10';
    };

    return (
        <div className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Package className={cn("w-4 h-4", items.length > 0 ? "text-amber-500" : "text-emerald-500")} />
                    <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Low Stock Alerts</h3>
                </div>
                <div className="flex items-center gap-2">
                    {items.length > 0 && (
                        <Badge variant="outline" className={cn("text-xs", isDark ? "border-amber-500/30 text-amber-500" : "border-amber-500 text-amber-500")}>
                            {items.length} Low
                        </Badge>
                    )}
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={loadLowStockItems}
                        disabled={loading}
                    >
                        <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
                    </Button>
                </div>
            </div>

            {loading ? (
                <div className="animate-pulse space-y-3">
                    {[1, 2, 3].map(i => (
                        <div key={i} className={cn("h-12 rounded-lg", isDark ? "bg-[#2d3136]" : "bg-gray-100")} />
                    ))}
                </div>
            ) : items.length > 0 ? (
                <>
                    <div className="space-y-2">
                        {items.map((item) => (
                            <div
                                key={item.id}
                                className={cn(
                                    "p-3 rounded-lg flex items-center justify-between",
                                    isDark ? "bg-[#2d3136] hover:bg-[#363b42]" : "bg-gray-50 hover:bg-gray-100",
                                    "cursor-pointer transition-colors"
                                )}
                                onClick={() => router.push(`/products`)}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className={cn("text-sm font-medium truncate", isDark ? "text-white" : "text-gray-900")}>
                                            {item.title}
                                        </span>
                                    </div>
                                    <span className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                        {item.sku ? `SKU: ${item.sku}` : 'No SKU'} • Min: {item.minStock}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 ml-2">
                                    <div className="text-right">
                                        <p className={cn("text-sm font-semibold", item.currentStock === 0 ? "text-red-500" : isDark ? "text-white" : "text-gray-900")}>
                                            {item.currentStock} left
                                        </p>
                                        <Badge variant="outline" className={cn("text-[10px]", getUrgencyColor(item.stockDeficit, item.minStock))}>
                                            <TrendingDown className="w-2.5 h-2.5 mr-0.5" />
                                            -{item.stockDeficit}
                                        </Badge>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <Button
                        variant="ghost"
                        size="sm"
                        className="w-full mt-3 text-xs"
                        onClick={() => router.push('/products')}
                    >
                        Manage Inventory <ChevronRight className="w-3 h-3 ml-1" />
                    </Button>
                </>
            ) : (
                <div className={cn("text-center py-6", isDark ? "text-gray-500" : "text-gray-400")}>
                    <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-emerald-500/10 flex items-center justify-center">
                        <Package className="w-5 h-5 text-emerald-500" />
                    </div>
                    <p className="text-sm font-medium text-emerald-500">Stock OK! ✓</p>
                    <p className="text-xs mt-1">All items above minimum levels</p>
                </div>
            )}
        </div>
    );
}
