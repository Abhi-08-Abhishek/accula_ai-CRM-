'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { VendorNotificationBell } from '@/components/vendor-portal/VendorNotificationBell';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Label } from '@/components/ui/label';
import {
    Truck, Loader2, Plus, X, Package, Calendar,
    CheckCircle, Clock, AlertTriangle, Eye, Trash2
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface DeliveryNote {
    id: string;
    deliveryNumber: string;
    deliveryDate: string;
    status: string;
    notes?: string;
    purchaseOrder: {
        id: string;
        poNumber: string;
    };
    deliveredItems: Array<{
        description: string;
        quantityOrdered: number;
        quantityDelivered: number;
    }>;
    createdAt: string;
}

interface PurchaseOrder {
    id: string;
    poNumber: string;
    items: Array<{
        id: string;
        description: string;
        quantity: number;
    }>;
}

export default function VendorPortalDeliveryNotesPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [deliveryNotes, setDeliveryNotes] = useState<DeliveryNote[]>([]);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
    const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
    const [submitting, setSubmitting] = useState(false);

    // Form state
    const [formData, setFormData] = useState({
        deliveryNumber: '',
        deliveryDate: new Date().toISOString().split('T')[0],
        notes: ''
    });
    const [deliveredItems, setDeliveredItems] = useState<Array<{
        description: string;
        quantityOrdered: number;
        quantityDelivered: number;
    }>>([]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchDeliveryNotes();
            fetchPurchaseOrders();
        }
    }, [isAuthenticated]);

    const fetchDeliveryNotes = async () => {
        try {
            const response = await vendorPortalDataApi.getDeliveryNotes({ limit: 50 });
            setDeliveryNotes(response.data.deliveryNotes || []);
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load delivery notes', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const fetchPurchaseOrders = async () => {
        try {
            const response = await vendorPortalDataApi.getPurchaseOrders({ limit: 100 });
            setPurchaseOrders(response.data.purchaseOrders || []);
        } catch (err) {
            // Silently fail
        }
    };

    const handleSelectPO = (poId: string) => {
        const po = purchaseOrders.find(p => p.id === poId);
        setSelectedPO(po || null);
        if (po && po.items) {
            setDeliveredItems(po.items.map(item => ({
                description: item.description,
                quantityOrdered: item.quantity,
                quantityDelivered: item.quantity // Default to full delivery
            })));
        } else {
            setDeliveredItems([]);
        }
    };

    const handleCreateDeliveryNote = async () => {
        if (!formData.deliveryNumber || !formData.deliveryDate || !selectedPO) {
            toast({ title: 'Error', description: 'Please fill in required fields', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            await vendorPortalDataApi.createDeliveryNote({
                deliveryNumber: formData.deliveryNumber,
                deliveryDate: formData.deliveryDate,
                purchaseOrderId: selectedPO.id,
                deliveredItems: deliveredItems,
                notes: formData.notes || undefined
            });
            toast({ title: 'Success', description: 'Delivery note created' });
            setShowCreateModal(false);
            setFormData({
                deliveryNumber: '',
                deliveryDate: new Date().toISOString().split('T')[0],
                notes: ''
            });
            setSelectedPO(null);
            setDeliveredItems([]);
            fetchDeliveryNotes();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to create delivery note',
                variant: 'destructive'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteDeliveryNote = async (id: string) => {
        if (!confirm('Are you sure you want to delete this delivery note?')) return;
        try {
            await vendorPortalDataApi.deleteDeliveryNote(id);
            toast({ title: 'Success', description: 'Delivery note deleted' });
            fetchDeliveryNotes();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to delete delivery note', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    const getStatusBadge = (status: string) => {
        const styles = {
            Pending: { bg: isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700', icon: Clock },
            PartialReceived: { bg: isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700', icon: Package },
            Received: { bg: isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700', icon: CheckCircle },
            Disputed: { bg: isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700', icon: AlertTriangle },
        };
        return styles[status as keyof typeof styles] || styles.Pending;
    };

    if (authLoading || !isAuthenticated) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Delivery Notes</h1>
                    <div className="flex items-center gap-3">
                        <Button onClick={() => setShowCreateModal(true)} className="bg-emerald-600 hover:bg-emerald-700">
                            <Plus className="w-4 h-4 mr-2" />
                            New Delivery
                        </Button>
                        <VendorNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : deliveryNotes.length > 0 ? (
                        <div className="max-w-5xl mx-auto">
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <table className="w-full">
                                    <thead>
                                        <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                            <th className="px-6 py-3 font-medium">Delivery #</th>
                                            <th className="px-6 py-3 font-medium">Date</th>
                                            <th className="px-6 py-3 font-medium">PO Reference</th>
                                            <th className="px-6 py-3 font-medium">Items</th>
                                            <th className="px-6 py-3 font-medium">Status</th>
                                            <th className="px-6 py-3 font-medium"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {deliveryNotes.map((dn) => {
                                            const statusStyle = getStatusBadge(dn.status);
                                            const StatusIcon = statusStyle.icon;
                                            return (
                                                <tr
                                                    key={dn.id}
                                                    className={cn(
                                                        "border-b transition-colors",
                                                        isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'
                                                    )}
                                                >
                                                    <td className={`px-6 py-4 text-sm font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                                        {dn.deliveryNumber}
                                                    </td>
                                                    <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                        {formatDate(dn.deliveryDate)}
                                                    </td>
                                                    <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                        {dn.purchaseOrder?.poNumber || '-'}
                                                    </td>
                                                    <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                        {dn.deliveredItems?.length || 0} items
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={cn(
                                                            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium",
                                                            statusStyle.bg
                                                        )}>
                                                            <StatusIcon className="w-3 h-3" />
                                                            {dn.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                onClick={() => router.push(`/vendor-portal/delivery-notes/${dn.id}`)}
                                                                className={cn(
                                                                    "p-1.5 rounded-lg transition-colors",
                                                                    isDark ? 'hover:bg-[#3d4148]' : 'hover:bg-gray-100'
                                                                )}
                                                            >
                                                                <Eye className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                            </button>
                                                            {dn.status === 'Pending' && (
                                                                <button
                                                                    onClick={() => handleDeleteDeliveryNote(dn.id)}
                                                                    className={cn(
                                                                        "p-1.5 rounded-lg transition-colors",
                                                                        isDark ? 'hover:bg-red-500/20' : 'hover:bg-red-100'
                                                                    )}
                                                                >
                                                                    <Trash2 className="w-4 h-4 text-red-500" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className={cn(
                                "w-20 h-20 rounded-2xl flex items-center justify-center mb-4",
                                isDark ? 'bg-[#232629]' : 'bg-gray-100'
                            )}>
                                <Truck className={`w-10 h-10 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            </div>
                            <p className={`font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                No delivery notes yet
                            </p>
                            <p className={`text-sm mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                Create delivery notes to track shipments against purchase orders
                            </p>
                            <Button onClick={() => setShowCreateModal(true)} className="bg-emerald-600 hover:bg-emerald-700">
                                <Plus className="w-4 h-4 mr-2" />
                                Create First Delivery Note
                            </Button>
                        </div>
                    )}
                </main>
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className={cn(
                        "w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl p-6 shadow-xl",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <div className="flex items-center justify-between mb-6">
                            <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Create Delivery Note
                            </h2>
                            <button onClick={() => setShowCreateModal(false)}>
                                <X className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Delivery Number *
                                    </label>
                                    <Input
                                        value={formData.deliveryNumber}
                                        onChange={(e) => setFormData({ ...formData, deliveryNumber: e.target.value })}
                                        placeholder="DN-001"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Delivery Date *
                                    </label>
                                    <Input
                                        type="date"
                                        value={formData.deliveryDate}
                                        onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Select Purchase Order *
                                </label>
                                <select
                                    value={selectedPO?.id || ''}
                                    onChange={(e) => handleSelectPO(e.target.value)}
                                    className={cn(
                                        "w-full px-3 py-2 rounded-lg border text-sm",
                                        isDark
                                            ? 'bg-[#1a1d21] border-[#2d3136] text-white'
                                            : 'bg-white border-gray-200 text-gray-900'
                                    )}
                                >
                                    <option value="">Select a PO...</option>
                                    {purchaseOrders.map(po => (
                                        <option key={po.id} value={po.id}>
                                            {po.poNumber}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {selectedPO && deliveredItems.length > 0 && (
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Items Being Delivered
                                    </label>
                                    <div className="space-y-4">
                                        {deliveredItems.map((item, index) => (
                                            <div
                                                key={index}
                                                className={cn(
                                                    "p-4 rounded-xl border shadow-sm space-y-4",
                                                    isDark ? "bg-[#1a1d21] border-[#2d3239]" : "bg-gray-50 border-gray-200"
                                                )}
                                            >
                                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                                    <div className="col-span-1 md:col-span-8">
                                                        <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Description</Label>
                                                        <div className={`p-2 rounded-lg border text-sm font-medium ${isDark ? 'bg-[#23262d] border-[#2d3239] text-white' : 'bg-white border-gray-200 text-gray-900'}`}>
                                                            {item.description}
                                                        </div>
                                                    </div>
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Ordered</Label>
                                                        <div className={`p-2 rounded-lg border text-sm text-center font-medium ${isDark ? 'bg-[#23262d] border-[#2d3239] text-gray-300' : 'bg-white border-gray-200 text-gray-700'}`}>
                                                            {item.quantityOrdered}
                                                        </div>
                                                    </div>
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Delivering *</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            max={item.quantityOrdered}
                                                            value={item.quantityDelivered}
                                                            onChange={(e) => {
                                                                const newItems = [...deliveredItems];
                                                                newItems[index].quantityDelivered = parseFloat(e.target.value) || 0;
                                                                setDeliveredItems(newItems);
                                                            }}
                                                            className={cn(isDark && "bg-[#23262d] border-[#2d3239]")}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Notes
                                </label>
                                <textarea
                                    value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    rows={3}
                                    placeholder="Any delivery notes..."
                                    className={cn(
                                        "w-full px-3 py-2 rounded-lg border text-sm resize-none",
                                        isDark
                                            ? 'bg-[#1a1d21] border-[#2d3136] text-white placeholder:text-gray-600'
                                            : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-400'
                                    )}
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <Button
                                variant="outline"
                                onClick={() => setShowCreateModal(false)}
                                className="flex-1"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleCreateDeliveryNote}
                                disabled={submitting || !selectedPO}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                            >
                                {submitting ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                ) : (
                                    <Truck className="w-4 h-4 mr-2" />
                                )}
                                Create Delivery Note
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
