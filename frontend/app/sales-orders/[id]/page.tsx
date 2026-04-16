'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { salesOrderApi } from '@/lib/api-client';
import { useToast } from '@/components/ui/use-toast';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
    Loader2, ArrowLeft, Edit, Building2, User2, FileText,
    CheckCircle, ArrowRight, Clock, XCircle, Pause, Package, Truck, Sparkles, Printer
} from 'lucide-react';
import { AIAnalysisPanel } from '@/components/reports/AIAnalysisPanel';
import { format } from 'date-fns';

const statusConfig: Record<string, { color: string; bg: string; icon: any; borderColor: string }> = {
    Draft: { color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText, borderColor: 'border-gray-300' },
    Confirmed: { color: 'text-blue-600', bg: 'bg-blue-100', icon: CheckCircle, borderColor: 'border-blue-300' },
    Processing: { color: 'text-yellow-600', bg: 'bg-yellow-100', icon: Clock, borderColor: 'border-yellow-300' },
    Completed: { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle, borderColor: 'border-green-300' },
    Cancelled: { color: 'text-red-600', bg: 'bg-red-100', icon: XCircle, borderColor: 'border-red-300' },
    OnHold: { color: 'text-orange-600', bg: 'bg-orange-100', icon: Pause, borderColor: 'border-orange-300' },
};

export default function ViewSalesOrderPage() {
    const { id } = useParams();
    const { user, activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [order, setOrder] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [aiAnalysis, setAiAnalysis] = useState<any>(null);
    const [aiLoading, setAiLoading] = useState(false);

    const formatCurrency = (v: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(v || 0);

    useEffect(() => {
        if (user && activeCompany && id) fetchOrder();
    }, [user, activeCompany, id]);

    const fetchOrder = async () => {
        try {
            setLoading(true);
            const res = await salesOrderApi.getById(id as string);
            setOrder(res.data.data || res.data.salesOrder);
        } catch (err: any) {
            console.error('Failed to load sales order:', err);
            toast({ title: 'Error', description: 'Failed to load sales order', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleConfirm = async () => {
        try {
            setActionLoading(true);
            await salesOrderApi.confirm(id as string);
            toast({ title: 'Success', description: 'Sales order confirmed' });
            fetchOrder();
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to confirm order', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleConvertToInvoice = async () => {
        try {
            setActionLoading(true);
            await salesOrderApi.convertToInvoice(id as string);
            toast({ title: 'Success', description: 'Converted to invoice successfully' });
            router.push('/invoices');
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to convert to invoice', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handlePrint = async () => {
        try {
            const token = localStorage.getItem('accula_auth_token');
            if (!token) {
                toast({ title: 'Error', description: 'Authentication token missing', variant: 'destructive' });
                return;
            }
            const printUrl = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/v1/sales-orders/${id}/pdf?token=${token}`;
            window.open(printUrl, '_blank');
        } catch (err: any) {
            console.error('Print failed:', err);
            toast({ title: 'Error', description: 'Failed to generate print preview', variant: 'destructive' });
        }
    };

    const handleAIAnalysis = async () => {
        try {
            setAiLoading(true);
            const res = await salesOrderApi.getById(id as string + '?aiAnalysis=true');
            const data = res.data.data || res.data.salesOrder;
            if (data.aiAnalysis) {
                setAiAnalysis(data.aiAnalysis);
                toast({ title: 'AI Analysis Complete', description: 'Deep order analysis generated successfully' });
            }
        } catch (err: any) {
            console.error('AI Analysis failed:', err);
            toast({ title: 'AI Analysis Failed', description: 'Could not generate strategic insights', variant: 'destructive' });
        } finally {
            setAiLoading(false);
        }
    };

    if (loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <Loader2 className="animate-spin h-10 w-10 text-blue-600 mx-auto" />
                    <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading sales order...</p>
                </div>
            </div>
        );
    }

    if (!order) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <Package className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                    <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Sales order not found</p>
                    <Button variant="outline" className="mt-4" onClick={() => router.push('/sales-orders')}>
                        Back to Sales Orders
                    </Button>
                </div>
            </div>
        );
    }

    const config = statusConfig[order.status] || statusConfig.Draft;
    const StatusIcon = config.icon;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => router.push('/sales-orders')}
                            className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}
                        >
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Sales Order {order.orderNumber}
                        </h1>
                        <Badge
                            variant="outline"
                            className={cn("inline-flex items-center gap-1.5", config.bg, config.color, config.borderColor)}
                        >
                            <StatusIcon size={12} />{order.status}
                        </Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto space-y-6">
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                            <div className={`rounded-xl border p-8 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                {/* Header Section */}
                                <div className="flex justify-between flex-wrap gap-6 border-b pb-6 mb-6" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                    <div>
                                        <div className="flex items-center gap-2 mb-2">
                                            <Building2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                            <span className={`text-xs uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>From</span>
                                        </div>
                                        <h3 className={`font-semibold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{activeCompany?.name}</h3>
                                        <div className={`text-sm mt-1 space-y-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                            <p>{activeCompany?.addressLine1}</p>
                                            <p>{activeCompany?.city}, {activeCompany?.state}</p>
                                            <p>GSTIN: {activeCompany?.gstin || '-'}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Order Date</div>
                                        <div className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {order.orderDate ? format(new Date(order.orderDate), 'dd MMM yyyy') : '-'}
                                        </div>
                                        {order.expectedDate && (
                                            <>
                                                <div className={`text-xs mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Expected Delivery</div>
                                                <div className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {format(new Date(order.expectedDate), 'dd MMM yyyy')}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Customer */}
                                <div className="border-b pb-6 mb-6" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <User2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                        <span className={`text-xs uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Customer</span>
                                    </div>
                                    <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{order.customer?.name}</h4>
                                    <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                        {order.customer?.email} {order.customer?.phone && `• ${order.customer.phone}`}
                                    </div>
                                </div>

                                {/* Items Table */}
                                <div className={`rounded-lg border overflow-hidden ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Item</TableHead>
                                                <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Qty</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                                                <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Tax</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Total</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {order.items?.map((item: any, i: number) => (
                                                <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                    <TableCell>
                                                        <div className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                            {item.description || item.item?.title || 'Item'}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : ''}`}>{item.quantity}</TableCell>
                                                    <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{formatCurrency(item.unitPrice || item.rate)}</TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : ''}`}>{item.taxRate || 0}%</TableCell>
                                                    <TableCell className={`text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {formatCurrency(item.amount || (item.quantity * (item.unitPrice || item.rate)))}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>

                                {/* Totals */}
                                <div className="flex justify-end mt-6">
                                    <div className="w-72 space-y-2">
                                        <div className="flex justify-between">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Subtotal</span>
                                            <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {formatCurrency(order.subtotal || order.subTotal || 0)}
                                            </span>
                                        </div>
                                        {(order.discountAmount > 0 || order.discount > 0) && (
                                            <div className="flex justify-between">
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Discount</span>
                                                <span className={`font-medium text-red-500`}>
                                                    -{formatCurrency(order.discountAmount || order.discount || 0)}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Tax</span>
                                            <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {formatCurrency(order.taxAmount || order.tax || 0)}
                                            </span>
                                        </div>
                                        <div className={`border-t pt-2 flex justify-between text-lg font-bold ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                            <span className={isDark ? 'text-white' : 'text-gray-900'}>Total</span>
                                            <span className="text-blue-600">{formatCurrency(order.totalAmount || 0)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Notes */}
                                {order.notes && (
                                    <div className="mt-6 pt-6 border-t" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                        <div className={`text-xs uppercase tracking-wide mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Notes</div>
                                        <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{order.notes}</p>
                                    </div>
                                )}
                            </div>

                            {/* AI Analysis Panel */}
                            <div className="mt-6">
                                <AIAnalysisPanel
                                    type="order"
                                    data={order}
                                    isDark={isDark}
                                    onAnalyze={handleAIAnalysis}
                                    loading={aiLoading}
                                    aiData={aiAnalysis || order.aiAnalysis}
                                />
                            </div>
                        </motion.div>

                        {/* Actions */}
                        <div className="flex justify-end gap-3 font-medium">
                            <Button
                                variant="outline"
                                onClick={handlePrint}
                                className={cn(
                                    "border shadow-sm",
                                    isDark ? "bg-[#2d3136] border-[#3d4148] hover:bg-[#3d4148] text-white" : "bg-white border-gray-300 hover:bg-gray-50 text-gray-700"
                                )}
                            >
                                <Printer size={16} className="mr-2" />
                                Print
                            </Button>
                            {order.status === 'Draft' && (
                                <>
                                    <Button
                                        variant="outline"
                                        onClick={() => router.push(`/sales-orders/edit/${order.id}`)}
                                        className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}
                                    >
                                        <Edit className="w-4 h-4 mr-2" />Edit
                                    </Button>
                                    <Button
                                        onClick={handleConfirm}
                                        disabled={actionLoading}
                                        className="bg-blue-600 hover:bg-blue-700"
                                    >
                                        {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                                        Confirm Order
                                    </Button>
                                </>
                            )}
                            {order.status === 'Confirmed' && (
                                <>
                                    {/* <Button
                                        variant="outline"
                                        onClick={() => router.push(`/logistics/new?salesOrderId=${order.id}`)}
                                        className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}
                                    >
                                        <Truck className="w-4 h-4 mr-2" />Create Shipment
                                    </Button> */}
                                    <Button
                                        onClick={handleConvertToInvoice}
                                        disabled={actionLoading}
                                        className="bg-green-600 hover:bg-green-700"
                                    >
                                        {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ArrowRight className="w-4 h-4 mr-2" />}
                                        Convert to Invoice
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
