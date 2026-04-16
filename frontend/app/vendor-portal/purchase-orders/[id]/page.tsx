'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import {
    FileText, ArrowLeft, Calendar, Package, CheckCircle, XCircle,
    MessageSquare, Loader2, Send, Clock
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface PurchaseOrderDetail {
    id: string;
    poNumber: string;
    date: string;
    expectedDate?: string;
    totalAmount: number;
    status: string;
    notes?: string;
    terms?: string;
    deliveryAddress?: string;
    vendorAcceptedAt?: string;
    vendorDeclinedAt?: string;
    vendorDeclineReason?: string;
    vendorNotes?: string;
    items: Array<{
        id: string;
        description: string;
        quantity: number;
        rate: number;
        amount: number;
    }>;
    vendor: {
        id: string;
        name: string;
        vendorCode: string;
    };
    billedAmount?: number;
    balanceRemaining?: number;
}

interface Comment {
    id: string;
    authorType: string;
    authorName: string;
    message: string;
    createdAt: string;
}

export default function VendorPortalPurchaseOrderDetailPage() {
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [purchaseOrder, setPurchaseOrder] = useState<PurchaseOrderDetail | null>(null);
    const [showDeclineModal, setShowDeclineModal] = useState(false);
    const [declineReason, setDeclineReason] = useState('');
    const [acceptNotes, setAcceptNotes] = useState('');
    const [actionLoading, setActionLoading] = useState<'accept' | 'decline' | 'shipment' | 'bill' | null>(null);
    const [comments, setComments] = useState<Comment[]>([]);
    const [showShipmentModal, setShowShipmentModal] = useState(false);
    const [showBillModal, setShowBillModal] = useState(false);
    const [shipmentData, setShipmentData] = useState({
        trackingNumber: '',
        carrier: 'Surface',
        priority: 'Standard',
        boxes: '1',
        weight: '',
        notes: ''
    });
    const [billData, setBillData] = useState({
        billNumber: '',
        billDate: new Date().toISOString().split('T')[0],
        totalAmount: '',
        notes: ''
    });
    const [billFile, setBillFile] = useState<File | null>(null);
    const [newComment, setNewComment] = useState('');
    const [commentLoading, setCommentLoading] = useState(false);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated && params.id) {
            fetchPurchaseOrder();
            fetchComments();
        }
    }, [isAuthenticated, params.id]);

    const fetchPurchaseOrder = async () => {
        try {
            const response = await vendorPortalDataApi.getPurchaseOrder(params.id as string);
            setPurchaseOrder(response.data.purchaseOrder);
        } catch (err: any) {
            toast({
                title: 'Error',
                description: 'Failed to load purchase order',
                variant: 'destructive'
            });
        } finally {
            setLoading(false);
        }
    };

    const fetchComments = async () => {
        try {
            const response = await vendorPortalDataApi.getPOComments(params.id as string);
            setComments(response.data.comments || []);
        } catch (err) {
            console.error('Failed to fetch comments');
        }
    };

    const handleAccept = async () => {
        setActionLoading('accept');
        try {
            await vendorPortalDataApi.acceptPurchaseOrder(params.id as string, acceptNotes);
            toast({
                title: 'Purchase Order Accepted',
                description: 'You have successfully accepted this purchase order.',
            });
            fetchPurchaseOrder();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to accept purchase order',
                variant: 'destructive'
            });
        } finally {
            setActionLoading(null);
        }
    };

    const handleDecline = async () => {
        if (!declineReason.trim()) {
            toast({
                title: 'Error',
                description: 'Please provide a reason for declining',
                variant: 'destructive'
            });
            return;
        }
        setActionLoading('decline');
        try {
            await vendorPortalDataApi.declinePurchaseOrder(params.id as string, declineReason);
            toast({
                title: 'Purchase Order Declined',
                description: 'You have declined this purchase order.',
            });
            setShowDeclineModal(false);
            fetchPurchaseOrder();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to decline purchase order',
                variant: 'destructive'
            });
        } finally {
            setActionLoading(null);
        }
    };

    const handleAddComment = async () => {
        if (!newComment.trim()) return;
        setCommentLoading(true);
        try {
            await vendorPortalDataApi.addPOComment(params.id as string, newComment);
            setNewComment('');
            fetchComments();
            toast({
                title: 'Comment Added',
                description: 'Your comment has been posted.',
            });
        } catch (err: any) {
            toast({
                title: 'Error',
                description: 'Failed to add comment',
                variant: 'destructive'
            });
        } finally {
            setCommentLoading(false);
        }
    };

    const handleCreateShipment = async () => {
        setActionLoading('shipment');
        try {
            // Ensure numeric values have proper defaults
            const weight = parseFloat(shipmentData.weight) || 0;
            const boxes = parseInt(shipmentData.boxes) || 1;

            await vendorPortalDataApi.createInboundShipment({
                purchaseOrderId: params.id as string,
                trackingNumber: shipmentData.trackingNumber || undefined,
                mode: shipmentData.carrier as any,
                priority: shipmentData.priority as any,
                totalBoxes: boxes,
                declaredWeight: weight,
                notes: shipmentData.notes || undefined
            });
            toast({
                title: 'Shipment Created',
                description: 'Inbound shipment has been created successfully.',
            });
            setShowShipmentModal(false);
            setShipmentData({ trackingNumber: '', carrier: 'Surface', priority: 'Standard', boxes: '1', weight: '', notes: '' });
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to create shipment',
                variant: 'destructive'
            });
        } finally {
            setActionLoading(null);
        }
    };

    const handleSubmitBill = async () => {
        if (!billData.totalAmount || !billData.billDate) {
            toast({ title: 'Error', description: 'Please fill required fields (Date, Amount)', variant: 'destructive' });
            return;
        }

        const amount = parseFloat(billData.totalAmount);
        if (purchaseOrder?.balanceRemaining !== undefined && amount > purchaseOrder.balanceRemaining + 1) {
            toast({
                title: 'Error',
                description: `Bill amount cannot exceed remaining balance of ${formatCurrency(purchaseOrder.balanceRemaining)}`,
                variant: 'destructive'
            });
            return;
        }

        setActionLoading('bill');
        try {
            const fd = new FormData();
            fd.append('purchaseOrderId', params.id as string);
            fd.append('billNumber', billData.billNumber);
            fd.append('billDate', billData.billDate);
            fd.append('totalAmount', billData.totalAmount);
            if (billData.notes) fd.append('notes', billData.notes);
            if (billFile) fd.append('attachments', billFile);

            await vendorPortalDataApi.submitBill(fd);
            toast({
                title: 'Bill Submitted',
                description: 'Your bill has been submitted for approval.',
            });
            setShowBillModal(false);
            setBillData({ billNumber: '', billDate: new Date().toISOString().split('T')[0], totalAmount: '', notes: '' });
            setBillFile(null);
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to submit bill',
                variant: 'destructive'
            });
        } finally {
            setActionLoading(null);
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', {
        year: 'numeric', month: 'short', day: 'numeric'
    });

    const canRespond = purchaseOrder && !purchaseOrder.vendorAcceptedAt && !purchaseOrder.vendorDeclinedAt &&
        ['Draft', 'Sent', 'Converted'].includes(purchaseOrder.status);

    // Show actions if accepted and not fully completed/cancelled
    const canTakeAction = purchaseOrder && purchaseOrder.vendorAcceptedAt && !['Completed', 'Cancelled'].includes(purchaseOrder.status);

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
                    <div className="flex items-center gap-4">
                        <Link href="/vendor-portal/purchase-orders">
                            <Button variant="ghost" size="sm">
                                <ArrowLeft className="w-4 h-4 mr-2" /> Back
                            </Button>
                        </Link>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {purchaseOrder?.poNumber || 'Purchase Order'}
                        </h1>
                    </div>
                    <ThemeToggle />
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : purchaseOrder ? (
                        <div className="max-w-4xl mx-auto space-y-6">

                            {purchaseOrder.vendorDeclinedAt && (
                                <div className={cn(
                                    "p-4 rounded-xl flex items-center gap-3",
                                    isDark ? 'bg-red-500/20' : 'bg-red-100'
                                )}>
                                    <XCircle className="w-5 h-5 text-red-500" />
                                    <div>
                                        <p className={`font-medium ${isDark ? 'text-red-400' : 'text-red-700'}`}>
                                            You declined this purchase order
                                        </p>
                                        <p className={`text-sm ${isDark ? 'text-red-500' : 'text-red-600'}`}>
                                            Reason: {purchaseOrder.vendorDeclineReason}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Action Buttons */}
                            {canRespond && (
                                <div className={cn(
                                    "p-4 rounded-xl border",
                                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                )}>
                                    <h3 className={`font-semibold mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        Respond to Purchase Order
                                    </h3>
                                    <div className="mb-3">
                                        <Textarea
                                            placeholder="Optional: Add notes for acceptance..."
                                            value={acceptNotes}
                                            onChange={(e) => setAcceptNotes(e.target.value)}
                                            className={cn(
                                                "min-h-[60px]",
                                                isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''
                                            )}
                                        />
                                    </div>
                                    <div className="flex gap-3">
                                        <Button
                                            onClick={handleAccept}
                                            disabled={actionLoading !== null}
                                            className="bg-green-600 hover:bg-green-700"
                                        >
                                            {actionLoading === 'accept' ? (
                                                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                            ) : (
                                                <CheckCircle className="w-4 h-4 mr-2" />
                                            )}
                                            Accept Order
                                        </Button>
                                        <Button
                                            onClick={() => setShowDeclineModal(true)}
                                            disabled={actionLoading !== null}
                                            variant="destructive"
                                        >
                                            <XCircle className="w-4 h-4 mr-2" />
                                            Decline
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {/* PO Details Card */}
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        Order Details
                                    </h2>
                                </div>
                                <div className="p-4 grid grid-cols-2 gap-4">
                                    <div>
                                        <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Order Date</p>
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {formatDate(purchaseOrder.date)}
                                        </p>
                                    </div>
                                    <div>
                                        <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Expected Date</p>
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {purchaseOrder.expectedDate ? formatDate(purchaseOrder.expectedDate) : '-'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Status</p>
                                        <span className={cn(
                                            "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                                            purchaseOrder.status === 'Sent' ? (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700') :
                                                purchaseOrder.status === 'Received' ? (isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700') :
                                                    (isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-700')
                                        )}>
                                            {purchaseOrder.status}
                                        </span>
                                    </div>
                                    <div>
                                        <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Amount</p>
                                        <p className={`text-lg font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                            {formatCurrency(purchaseOrder.totalAmount)}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Line Items */}
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        Items ({purchaseOrder.items.length})
                                    </h2>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead>
                                            <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                                <th className="px-4 py-3 font-medium">Item</th>
                                                <th className="px-4 py-3 font-medium text-right">Qty</th>
                                                <th className="px-4 py-3 font-medium text-right">Rate</th>
                                                <th className="px-4 py-3 font-medium text-right">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {purchaseOrder.items.map((item) => (
                                                <tr key={item.id} className={`border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-50'}`}>
                                                    <td className={`px-4 py-3 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        {item.description}
                                                    </td>
                                                    <td className={`px-4 py-3 text-right ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        {item.quantity}
                                                    </td>
                                                    <td className={`px-4 py-3 text-right ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        {formatCurrency(item.rate)}
                                                    </td>
                                                    <td className={`px-4 py-3 text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {formatCurrency(item.amount)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Comments Section */}
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <h2 className={`font-semibold flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        <MessageSquare className="w-4 h-4" />
                                        Comments ({comments.length})
                                    </h2>
                                </div>
                                <div className="p-4 space-y-4">
                                    {comments.map((comment) => (
                                        <div key={comment.id} className={cn(
                                            "p-3 rounded-lg",
                                            isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'
                                        )}>
                                            <div className="flex items-center justify-between mb-2">
                                                <span className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {comment.authorName}
                                                </span>
                                                <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    {new Date(comment.createdAt).toLocaleString()}
                                                </span>
                                            </div>
                                            <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                {comment.message}
                                            </p>
                                        </div>
                                    ))}

                                    {/* Add Comment */}
                                    <div className="flex gap-2">
                                        <Textarea
                                            placeholder="Add a comment..."
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                            className={cn(
                                                "min-h-[60px]",
                                                isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''
                                            )}
                                        />
                                        <Button
                                            onClick={handleAddComment}
                                            disabled={commentLoading || !newComment.trim()}
                                            size="icon"
                                            className="h-auto"
                                        >
                                            {commentLoading ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Send className="w-4 h-4" />
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center py-20">
                            <p className={`${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Purchase order not found</p>
                        </div>
                    )}
                </main>
            </div>

            {/* Decline Modal */}
            {/* Create Shipment Modal */}
            {showShipmentModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
                    <div className={cn(
                        "w-full max-w-md p-6 rounded-xl shadow-xl",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <h3 className={`text-lg font-semibold mb-6 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Create Inbound Shipment
                        </h3>

                        <div className="space-y-4">
                            {/* Mode & Priority Row */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`text-sm font-medium mb-1 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Shipping Mode *
                                    </label>
                                    <select
                                        className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : '')}
                                        value={shipmentData.carrier}
                                        onChange={(e) => setShipmentData(prev => ({ ...prev, carrier: e.target.value }))}
                                    >
                                        <option value="Surface">🚚 Surface (Max 500kg)</option>
                                        <option value="Air">✈️ Air (Max 100kg)</option>
                                        <option value="Express">⚡ Express (Max 50kg)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={`text-sm font-medium mb-1 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Priority
                                    </label>
                                    <select
                                        className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : '')}
                                        value={shipmentData.priority || 'Standard'}
                                        onChange={(e) => setShipmentData(prev => ({ ...prev, priority: e.target.value }))}
                                    >
                                        <option value="Economy">Economy (5-7 days)</option>
                                        <option value="Standard">Standard (3-5 days)</option>
                                        <option value="Express">Express (1-2 days)</option>
                                        <option value="Critical">Critical (Same day)</option>
                                    </select>
                                </div>
                            </div>

                            {/* Tracking Number */}
                            <div>
                                <label className={`text-sm font-medium mb-1 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    AWB / Tracking Number
                                </label>
                                <input
                                    className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : '')}
                                    value={shipmentData.trackingNumber}
                                    onChange={(e) => setShipmentData(prev => ({ ...prev, trackingNumber: e.target.value.toUpperCase() }))}
                                    placeholder="e.g., AWB123456789"
                                    maxLength={30}
                                />
                                <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    Leave empty if not yet picked up
                                </p>
                            </div>

                            {/* Boxes & Weight Row */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`text-sm font-medium mb-1 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Total Boxes *
                                    </label>
                                    <input
                                        type="number"
                                        step="any"
                                        min="1"
                                        max="100"
                                        className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : '')}
                                        value={shipmentData.boxes}
                                        onChange={(e) => {
                                            const val = Math.min(100, Math.max(1, parseInt(e.target.value) || 1));
                                            setShipmentData(prev => ({ ...prev, boxes: val.toString() }));
                                        }}
                                    />
                                </div>
                                <div>
                                    <label className={`text-sm font-medium mb-1 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Total Weight (kg) *
                                    </label>
                                    <input
                                        type="number"
                                        min="0.01"
                                        step="any"
                                        max={shipmentData.carrier === 'Air' ? 100 : shipmentData.carrier === 'Express' ? 50 : 500}
                                        className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : '')}
                                        value={shipmentData.weight}
                                        onChange={(e) => setShipmentData(prev => ({ ...prev, weight: e.target.value }))}
                                        placeholder="e.g., 10.5"
                                    />
                                </div>
                            </div>

                            {/* Notes */}
                            <div>
                                <label className={`text-sm font-medium mb-1 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Special Instructions
                                </label>
                                <textarea
                                    className={cn("w-full p-2 rounded-md border h-20", isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : '')}
                                    value={shipmentData.notes}
                                    onChange={(e) => setShipmentData(prev => ({ ...prev, notes: e.target.value }))}
                                    placeholder="Fragile items, stacking instructions, etc."
                                    maxLength={500}
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 justify-end mt-6">
                            <Button variant="outline" onClick={() => setShowShipmentModal(false)}>Cancel</Button>
                            <Button
                                onClick={handleCreateShipment}
                                disabled={actionLoading !== null}
                                className="bg-green-600 hover:bg-green-700"
                            >
                                {actionLoading === 'shipment' && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                                Create Shipment
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Submit Bill Modal */}
            {showBillModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
                    <div className={cn(
                        "w-full max-w-md p-6 rounded-xl shadow-xl",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <h3 className={`text-lg font-semibold mb-6 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Submit Bill for Payment
                        </h3>

                        <div className="space-y-4">
                            {/* Billing Summary */}
                            <div className={cn(
                                "p-3 rounded-lg text-sm",
                                isDark ? 'bg-blue-500/10 text-blue-300' : 'bg-blue-50 text-blue-700'
                            )}>
                                <div className="flex justify-between mb-1">
                                    <span>PO Total:</span>
                                    <span className="font-medium">{formatCurrency(purchaseOrder?.totalAmount || 0)}</span>
                                </div>
                                <div className="flex justify-between mb-1">
                                    <span>Already Billed:</span>
                                    <span className="font-medium">{formatCurrency(purchaseOrder?.billedAmount || 0)}</span>
                                </div>
                                <div className="flex justify-between border-t border-blue-200/20 pt-1 mt-1">
                                    <span className="font-semibold">Balance Remaining:</span>
                                    <span className="font-bold">{formatCurrency(purchaseOrder?.balanceRemaining || 0)}</span>
                                </div>
                            </div>

                            <div>
                                <label className="text-sm font-medium mb-1 block">Bill Number *</label>
                                <input
                                    className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                                    value={billData.billNumber}
                                    onChange={(e) => setBillData(prev => ({ ...prev, billNumber: e.target.value }))}
                                    placeholder="Leave empty to auto-generate"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Bill Date *</label>
                                    <input
                                        type="date"
                                        className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                                        value={billData.billDate}
                                        onChange={(e) => setBillData(prev => ({ ...prev, billDate: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Total Amount *</label>
                                    <input
                                        type="number"
                                        step="any"
                                        min="0.01"
                                        className={cn("w-full p-2 rounded-md border", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                                        value={billData.totalAmount}
                                        onChange={(e) => setBillData(prev => ({ ...prev, totalAmount: e.target.value }))}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-sm font-medium mb-1 block">Attach Bill (PDF/Image)</label>
                                <input
                                    type="file"
                                    className={cn("w-full p-2 rounded-md border text-sm", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                                    onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium mb-1 block">Notes</label>
                                <textarea
                                    className={cn("w-full p-2 rounded-md border h-20", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                                    value={billData.notes}
                                    onChange={(e) => setBillData(prev => ({ ...prev, notes: e.target.value }))}
                                    placeholder="Any payment instructions..."
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 justify-end mt-6">
                            <Button variant="outline" onClick={() => setShowBillModal(false)}>Cancel</Button>
                            <Button
                                onClick={handleSubmitBill}
                                disabled={actionLoading !== null}
                                className="bg-emerald-600 hover:bg-emerald-700"
                            >
                                {actionLoading === 'bill' && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                                Submit Bill
                            </Button>
                        </div>
                    </div>
                </div>
            )}
            {showDeclineModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className={cn(
                        "w-full max-w-md p-6 rounded-xl",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Decline Purchase Order
                        </h3>
                        <Textarea
                            placeholder="Please provide a reason for declining..."
                            value={declineReason}
                            onChange={(e) => setDeclineReason(e.target.value)}
                            className={cn(
                                "min-h-[100px] mb-4",
                                isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''
                            )}
                        />
                        <div className="flex gap-3 justify-end">
                            <Button
                                variant="outline"
                                onClick={() => setShowDeclineModal(false)}
                                disabled={actionLoading !== null}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={handleDecline}
                                disabled={actionLoading !== null}
                            >
                                {actionLoading === 'decline' ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                ) : null}
                                Decline Order
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
