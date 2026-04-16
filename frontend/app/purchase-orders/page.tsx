'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { purchaseOrderApi } from '@/lib/api-client';
import { formatINR } from '@/lib/currency';
import { Plus, Search, FileText, Building2, Trash2, Eye, FileSignature, Send, Package, Loader2, Import, RefreshCw, Printer } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export default function PurchaseOrdersPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
    const [search, setSearch] = useState('');

    // Send to Vendor state
    const [sendDialogOpen, setSendDialogOpen] = useState(false);
    const [sendingPoId, setSendingPoId] = useState<string | null>(null);
    const [sendLoading, setSendLoading] = useState(false);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchPurchaseOrders();
    }, [user, employee, activeCompany]);

    const fetchPurchaseOrders = async () => {
        setLoading(true);
        try {
            const res = await purchaseOrderApi.getAll();
            setPurchaseOrders(res.data?.purchaseOrders || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this purchase order?')) return;
        try {
            await purchaseOrderApi.delete(id);
            toast({ title: 'Success', description: 'Purchase order deleted' });
            fetchPurchaseOrders();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };



    // Enterprise P2P: Send PO to Vendor - Open confirmation dialog
    const openSendDialog = (id: string) => {
        setSendingPoId(id);
        setSendDialogOpen(true);
    };

    // Execute send after confirmation
    const executeSendToVendor = async () => {
        if (!sendingPoId) return;
        setSendLoading(true);
        try {
            const response = await purchaseOrderApi.send(sendingPoId);
            const emailSent = response.data?.emailSent !== false;
            toast({
                title: emailSent ? 'Success' : 'Info',
                description: response.data?.message || 'PO sent to vendor!',
                variant: emailSent ? 'default' : 'default'
            });
            fetchPurchaseOrders();
            setSendDialogOpen(false);
            setSendingPoId(null);
        } catch (err: any) {
            console.error('[PO Send Error]:', err);
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to send PO', variant: 'destructive' });
        } finally {
            setSendLoading(false);
        }
    };

    const handlePrint = async (id: string) => {
        try {
            const res = await purchaseOrderApi.download(id);
            if (res.data?.success && res.data?.downloadUrl) {
                window.open(res.data.downloadUrl, '_blank');
            } else {
                toast({
                    title: 'Error',
                    description: 'Failed to generate download URL',
                    variant: 'destructive',
                });
            }
        } catch (err) {
            console.error('Print error:', err);
            toast({
                title: 'Error',
                description: 'Failed to process print request',
                variant: 'destructive',
            });
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const getStatusColor = (status: string) => {
        // Enterprise P2P Workflow Status Colors
        const colors: Record<string, string> = {
            Draft: 'bg-gray-500',
            PendingApproval: 'bg-amber-500',
            Approved: 'bg-blue-600',
            Sent: 'bg-blue-500',
            Acknowledged: 'bg-indigo-500',     // Vendor accepted
            PartialReceived: 'bg-purple-500',  // Some goods received
            Received: 'bg-green-500',          // All goods received
            ReadyForBilling: 'bg-cyan-500',    // GRN approved
            Billed: 'bg-teal-500',             // Invoice matched
            PartialPaid: 'bg-lime-600',        // Partial payment
            Closed: 'bg-emerald-600',          // Fully paid
            Cancelled: 'bg-red-500',
            Disputed: 'bg-rose-600',
            Converted: 'bg-teal-500'           // Legacy
        };
        return colors[status] || 'bg-gray-500';
    };

    const filteredPOs = purchaseOrders.filter(po =>
        po.poNumber?.toLowerCase().includes(search.toLowerCase()) ||
        po.vendor?.name?.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Purchase Orders</h1>
                        <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{purchaseOrders.length} orders</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchPurchaseOrders} disabled={loading} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <Button variant="ghost" size="sm" onClick={() => router.push('/import?type=purchase_orders')} className={cn("h-8 gap-2", isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : '')}>
                            <Import className="w-4 h-4" /> Import
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" onClick={() => router.push('/purchase-orders/new')} className="bg-orange-600 hover:bg-orange-700"><Plus className="w-4 h-4 mr-1.5" />New PO</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex items-center gap-4">
                                    <div className="relative flex-1 max-w-md">
                                        <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                        <Input placeholder="Search POs..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-600 border-t-transparent mx-auto"></div></div>
                                ) : filteredPOs.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>PO #</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Vendor</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Expected</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredPOs.map((po) => (
                                                <TableRow key={po.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{po.poNumber}</TableCell>
                                                    <TableCell className={isDark ? 'text-white' : ''}>{po.vendor?.name}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(po.date)}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : ''}>{po.expectedDate ? formatDate(po.expectedDate) : '-'}</TableCell>
                                                    <TableCell><Badge className={getStatusColor(po.status)}>{po.status}</Badge></TableCell>
                                                    <TableCell className={`text-right font-medium ${isDark ? 'text-white' : ''}`}>{formatINR(po.totalAmount)}</TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); router.push(`/purchase-orders/${po.id}`); }} className={`h-8 px-2 ${isDark ? 'hover:bg-[#3d4148]' : ''}`} title="View"><Eye className="w-4 h-4" /></Button>
                                                            {po.status === 'Draft' && <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); router.push(`/purchase-orders/edit/${po.id}`); }} className={`h-8 px-2 ${isDark ? 'hover:bg-[#3d4148]' : ''}`} title="Edit"><FileSignature className="w-4 h-4" /></Button>}
                                                            {/* Enterprise P2P: Send to Vendor */}
                                                            {(po.status === 'Draft' || po.status === 'Approved') && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={(e) => { e.stopPropagation(); openSendDialog(po.id); }}
                                                                    disabled={sendLoading && sendingPoId === po.id}
                                                                    className="h-8 px-2 text-blue-500 hover:bg-blue-500/10"
                                                                    title="Send to Vendor"
                                                                >
                                                                    {sendLoading && sendingPoId === po.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                                                </Button>
                                                            )}
                                                            {/* Create GRN - for acknowledged POs. Billed means done/financials active. */}
                                                            {['Acknowledged', 'PartialReceived'].includes(po.status) && <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); router.push(`/inventory/goods-receipt/new?poId=${po.id}`); }} className="h-8 px-2 text-purple-500 hover:bg-purple-500/10" title="Create GRN"><Package className="w-4 h-4" /></Button>}

                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={(e) => { e.stopPropagation(); handlePrint(po.id); }}
                                                                className={`h-8 px-2 ${isDark ? 'hover:bg-[#3d4148]' : 'hover:bg-gray-100'}`}
                                                                title="Print PO"
                                                            >
                                                                <Printer className="w-4 h-4" />
                                                            </Button>

                                                            {po.status === 'Draft' && <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleDelete(po.id); }} className="h-8 px-2 text-red-500 hover:bg-red-500/10" title="Delete"><Trash2 className="w-4 h-4" /></Button>}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-12 text-center">
                                        <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No purchase orders found</p>
                                        <Button onClick={() => router.push('/purchase-orders/new')} size="sm" className="mt-3 bg-orange-600 hover:bg-orange-700"><Plus className="w-4 h-4 mr-1.5" />Create PO</Button>
                                    </div>
                                )}
                            </motion.div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />

            {/* Send to Vendor Confirmation Dialog */}
            <AlertDialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
                <AlertDialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <AlertDialogHeader>
                        <AlertDialogTitle className={isDark ? 'text-white' : ''}>Send PO to Vendor?</AlertDialogTitle>
                        <AlertDialogDescription className={isDark ? 'text-gray-400' : ''}>
                            This will send the Purchase Order to the vendor's portal and change the status to "Sent".
                            The vendor will receive an email notification.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={sendLoading} className={isDark ? 'bg-[#2d3136] border-[#3d4148] hover:bg-[#3d4148]' : ''}>
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={executeSendToVendor}
                            disabled={sendLoading}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            {sendLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending...</> : <><Send className="w-4 h-4 mr-2" />Send to Vendor</>}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}


