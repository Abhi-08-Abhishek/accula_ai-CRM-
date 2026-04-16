'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { purchaseOrderApi } from '@/lib/api-client';
import { formatINR } from '@/lib/currency';
import { ArrowLeft, FileSignature, Trash2, MessageSquare, Send, Loader2, Package, Sparkles, Receipt, CheckCircle2, Circle, Clock, Printer } from 'lucide-react';
import { motion } from 'framer-motion';
import { AIAnalysisPanel } from '@/components/reports/AIAnalysisPanel';

interface Comment {
    id: string;
    authorType: string;
    authorName: string;
    message: string;
    createdAt: string;
}

export default function PurchaseOrderDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [po, setPo] = useState<any>(null);
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [commentLoading, setCommentLoading] = useState(false);
    const [aiAnalysis, setAiAnalysis] = useState<any>(null);
    const [aiLoading, setAiLoading] = useState(false);
    const [converting, setConverting] = useState(false);

    const poId = params.id as string;

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany && poId) {
            fetchPurchaseOrder();
            fetchComments();
        }
    }, [user, employee, activeCompany, poId]);

    const fetchPurchaseOrder = async () => {
        setLoading(true);
        try {
            const res = await purchaseOrderApi.getById(poId);
            setPo(res.data?.purchaseOrder || res.data);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load purchase order', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const fetchComments = async () => {
        try {
            const res = await purchaseOrderApi.getComments(poId);
            setComments(res.data?.comments || []);
        } catch (err) {
            console.error('Failed to fetch comments');
        }
    };

    const handleAddComment = async () => {
        if (!newComment.trim()) return;
        setCommentLoading(true);
        try {
            await purchaseOrderApi.addComment(poId, newComment);
            setNewComment('');
            fetchComments();
            toast({ title: 'Comment Added', description: 'Your comment has been posted.' });
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to add comment', variant: 'destructive' });
        } finally {
            setCommentLoading(false);
        }
    };

    const handlePrint = async () => {
        try {
            // Standardized direct PDF print route for Purchase Orders
            const printUrl = `${process.env.NEXT_PUBLIC_API_URL}/v1/companies/purchase-order/${poId}/pdf?token=${token}`;
            window.open(printUrl, '_blank');
        } catch (err: any) {
            console.error('Print failed:', err);
            toast({ title: 'Error', description: 'Failed to generate print preview', variant: 'destructive' });
        }
    };

    const handleAIAnalysis = async () => {
        try {
            setAiLoading(true);
            const res = await purchaseOrderApi.getById(poId + '?aiAnalysis=true');
            const data = res.data?.purchaseOrder || res.data;
            if (data.aiAnalysis) {
                setAiAnalysis(data.aiAnalysis);
                toast({ title: 'AI Analysis Complete', description: 'Deep purchase order analysis generated successfully' });
            }
        } catch (err: any) {
            console.error('AI Analysis failed:', err);
            toast({ title: 'AI Analysis Failed', description: 'Could not generate strategic insights', variant: 'destructive' });
        } finally {
            setAiLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('Delete this purchase order?')) return;
        try {
            await purchaseOrderApi.delete(poId);
            toast({ title: 'Success', description: 'Purchase order deleted' });
            router.push('/purchase-orders');
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleConvertToBill = async () => {
        if (!confirm('Convert this Purchase Order to a Bill? This will create a new vendor bill with the PO data.')) return;
        setConverting(true);
        try {
            const res = await purchaseOrderApi.convertToBill(poId);
            toast({
                title: 'Bill Created',
                description: res.data?.message || `Successfully converted to Bill ${res.data?.bill?.referenceNumber}`
            });
            router.push('/bills');
        } catch (err: any) {
            toast({
                title: 'Conversion Failed',
                description: err.response?.data?.message || 'Failed to convert PO to Bill',
                variant: 'destructive'
            });
        } finally {
            setConverting(false);
        }
    };



    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const getStatusColor = (status: string, poData?: any) => {
        if (poData?.vendorDeclinedAt) return 'bg-red-500';
        if (poData?.vendorAcceptedAt && status !== 'Completed' && status !== 'Received') return 'bg-emerald-500';

        const colors: Record<string, string> = {
            Draft: 'bg-gray-500', Sent: 'bg-blue-500', Partial: 'bg-yellow-500',
            Received: 'bg-green-500', Cancelled: 'bg-red-500', Converted: 'bg-teal-500'
        };
        return colors[status] || 'bg-gray-500';
    };

    const getStatusLabel = (poData: any) => {
        if (!poData) return '';
        if (poData.vendorDeclinedAt) return 'Declined';
        if (poData.vendorAcceptedAt && poData.status === 'Sent') return 'Accepted';
        return poData.status;
    };

    if (authLoading || loading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.push('/purchase-orders')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{po?.poNumber || 'Purchase Order'}</h1>
                        {po && <Badge className={getStatusColor(po.status, po)}>{getStatusLabel(po)}</Badge>}
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        {po?.status === 'Draft' && <Button variant="outline" size="sm" onClick={() => router.push(`/purchase-orders/edit/${poId}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}><FileSignature className="w-4 h-4 mr-1.5" />Edit</Button>}
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {po ? (
                        <div className="max-w-4xl mx-auto space-y-6">
                            {/* PO Info Card */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                    <div>
                                        <p className={`text-xs font-medium uppercase tracking-wider mb-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>PO Number</p>
                                        <p className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{po.poNumber}</p>
                                    </div>
                                    <div>
                                        <p className={`text-xs font-medium uppercase tracking-wider mb-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Vendor</p>
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{po.vendor?.name || '-'}</p>
                                    </div>
                                    <div>
                                        <p className={`text-xs font-medium uppercase tracking-wider mb-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Date</p>
                                        <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatDate(po.date || po.createdAt)}</p>
                                    </div>
                                    <div>
                                        <p className={`text-xs font-medium uppercase tracking-wider mb-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Expected Delivery</p>
                                        <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{po.expectedDate ? formatDate(po.expectedDate) : '-'}</p>
                                    </div>
                                </div>
                                {po.notes && (
                                    <div className="mt-4 pt-4 border-t border-dashed" style={{ borderColor: isDark ? '#3d4148' : '#e5e7eb' }}>
                                        <p className={`text-xs font-medium uppercase tracking-wider mb-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Notes</p>
                                        <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{po.notes}</p>
                                    </div>
                                )}
                            </motion.div>

                            {/* P2P Status Timeline */}
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.05 }}
                                className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}
                            >
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>P2P Workflow Progress</h3>
                                <div className="flex items-center justify-between relative">
                                    {/* Timeline connector line */}
                                    <div className={`absolute top-5 left-0 right-0 h-0.5 ${isDark ? 'bg-[#3d4148]' : 'bg-gray-200'}`} style={{ zIndex: 0 }} />
                                    <div
                                        className="absolute top-5 left-0 h-0.5 bg-emerald-500 transition-all duration-500"
                                        style={{
                                            width: po?.status === 'Draft' ? '0%' :
                                                po?.status === 'Sent' ? '25%' :
                                                    ['Acknowledged', 'PartialReceived', 'Received'].includes(po?.status) ? '50%' :
                                                        po?.status === 'Billed' ? '75%' :
                                                            po?.status === 'Paid' ? '100%' : '0%',
                                            zIndex: 1
                                        }}
                                    />

                                    {/* Timeline Steps */}
                                    {[
                                        { key: 'Draft', label: 'Created', date: po?.createdAt },
                                        { key: 'Sent', label: 'Sent to Vendor', date: null },
                                        { key: 'Acknowledged', label: 'Vendor Accepted', date: po?.vendorAcceptedAt },
                                        { key: 'Billed', label: 'Billed', date: null },
                                        { key: 'Paid', label: 'Paid', date: null }
                                    ].map((step, idx) => {
                                        const statusOrder = ['Draft', 'Sent', 'Acknowledged', 'Billed', 'Paid'];
                                        const currentIdx = statusOrder.indexOf(
                                            ['PartialReceived', 'Received'].includes(po?.status) ? 'Acknowledged' : po?.status
                                        );
                                        const stepIdx = statusOrder.indexOf(step.key);
                                        const isCompleted = stepIdx < currentIdx || (stepIdx === currentIdx && po?.status !== 'Draft');
                                        const isCurrent = stepIdx === currentIdx;
                                        const isDeclined = po?.vendorDeclinedAt && step.key === 'Acknowledged';

                                        return (
                                            <div key={step.key} className="flex flex-col items-center relative z-10" style={{ flex: 1 }}>
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${isDeclined ? 'bg-red-500 text-white' :
                                                    isCompleted ? 'bg-emerald-500 text-white' :
                                                        isCurrent ? `ring-2 ring-emerald-500 ${isDark ? 'bg-[#1a1d21] text-emerald-400' : 'bg-white text-emerald-600'}` :
                                                            isDark ? 'bg-[#3d4148] text-gray-500' : 'bg-gray-100 text-gray-400'
                                                    }`}>
                                                    {isDeclined ? <Trash2 className="w-5 h-5" /> :
                                                        isCompleted ? <CheckCircle2 className="w-5 h-5" /> :
                                                            isCurrent ? <Clock className="w-5 h-5" /> :
                                                                <Circle className="w-5 h-5" />}
                                                </div>
                                                <span className={`text-xs font-medium mt-2 text-center ${isDeclined ? 'text-red-500' :
                                                    isCompleted || isCurrent ? (isDark ? 'text-white' : 'text-gray-900') :
                                                        (isDark ? 'text-gray-500' : 'text-gray-400')
                                                    }`}>
                                                    {isDeclined ? 'Declined' : step.label}
                                                </span>
                                                {step.date && (
                                                    <span className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        {new Date(step.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </motion.div>

                            {/* Items Table */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className={`px-6 py-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Items</h3>
                                </div>
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Item</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Qty</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {(po.items || []).map((item: any, idx: number) => (
                                            <TableRow key={idx} className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{item.item?.name || item.title || item.name}</TableCell>
                                                <TableCell className={isDark ? 'text-gray-400' : ''}>{item.description || '-'}</TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{item.quantity}</TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{formatINR(item.rate || item.unitPrice)}</TableCell>
                                                <TableCell className={`text-right font-medium ${isDark ? 'text-white' : ''}`}>{formatINR(item.total || (item.quantity * (item.rate || item.unitPrice)))}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                                <div className={`px-6 py-4 border-t ${isDark ? 'border-[#2d3136] bg-[#2d3136]/30' : 'border-gray-200 bg-gray-50'}`}>
                                    <div className="flex justify-end">
                                        <div className="w-64 space-y-2">
                                            <div className="flex justify-between">
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span>
                                                <span className={isDark ? 'text-white' : ''}>{formatINR(po.subTotal || po.totalAmount)}</span>
                                            </div>
                                            {po.taxAmount > 0 && (
                                                <div className="flex justify-between">
                                                    <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Tax</span>
                                                    <span className={isDark ? 'text-white' : ''}>{formatINR(po.taxAmount)}</span>
                                                </div>
                                            )}
                                            <div className="flex justify-between pt-2 border-t border-dashed" style={{ borderColor: isDark ? '#3d4148' : '#e5e7eb' }}>
                                                <span className={`font-semibold ${isDark ? 'text-white' : ''}`}>Total</span>
                                                <span className={`font-bold text-lg ${isDark ? 'text-orange-400' : 'text-orange-600'}`}>{formatINR(po.totalAmount)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>

                            {/* Comments Section */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className={`px-6 py-4 border-b flex items-center gap-2 ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <MessageSquare className="w-4 h-4" />
                                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Comments ({comments.length})</h3>
                                </div>
                                <div className="p-4 space-y-4">
                                    {comments.length === 0 ? (
                                        <p className={`text-sm text-center py-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No comments yet. Start the conversation!</p>
                                    ) : (
                                        comments.map((comment) => (
                                            <div key={comment.id} className={`p-3 rounded-lg ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>{comment.authorName}</span>
                                                        <span className={`text-xs px-2 py-0.5 rounded ${comment.authorType === 'vendor' ? (isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-700') : (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700')}`}>
                                                            {comment.authorType === 'vendor' ? 'Vendor' : 'Company'}
                                                        </span>
                                                    </div>
                                                    <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        {new Date(comment.createdAt).toLocaleString()}
                                                    </span>
                                                </div>
                                                <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{comment.message}</p>
                                            </div>
                                        ))
                                    )}

                                    {/* Add Comment */}
                                    <div className="flex gap-2 pt-2">
                                        <Textarea
                                            placeholder="Add a comment..."
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                            className={`min-h-[60px] flex-1 ${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}`}
                                        />
                                        <Button
                                            onClick={handleAddComment}
                                            disabled={commentLoading || !newComment.trim()}
                                            size="icon"
                                            className="h-auto bg-orange-600 hover:bg-orange-700"
                                        >
                                            {commentLoading ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Send className="w-4 h-4" />
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </motion.div>

                            {/* AI Analysis Panel */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
                                <AIAnalysisPanel
                                    type="order"
                                    isDark={isDark}
                                    data={po}
                                    onAnalyze={handleAIAnalysis}
                                    loading={aiLoading}
                                    aiData={aiAnalysis || po.aiAnalysis}
                                />
                            </motion.div>

                            {/* Actions */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex justify-end gap-3 font-medium">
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

                                {/* Convert to Bill - show ONLY for Received/PartialReceived POs (Strict Flow) */}
                                {po && ['PartialReceived', 'Received'].includes(po.status) && !po.vendorDeclinedAt && (
                                    <Button
                                        onClick={handleConvertToBill}
                                        disabled={converting}
                                        className="bg-emerald-600 hover:bg-emerald-700"
                                    >
                                        {converting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Receipt className="w-4 h-4 mr-1.5" />}
                                        {converting ? 'Converting...' : 'Convert to Bill'}
                                    </Button>
                                )}
                                {/* Create GRN - show for acknowledged POs and beyond */}
                                {
                                    po && ['Acknowledged', 'PartialReceived'].includes(po.status) && (
                                        <Button
                                            onClick={() => router.push(`/inventory/goods-receipt/new?poId=${poId}`)}
                                            className="bg-purple-600 hover:bg-purple-700"
                                        >
                                            <Package className="w-4 h-4 mr-1.5" />Create Goods Receipt
                                        </Button>
                                    )}
                                <Button variant="outline" onClick={handleDelete} className={`text-red-600 border-red-200 hover:bg-red-50 ${isDark ? 'border-red-500/50 hover:bg-red-500/10' : ''}`}>
                                    <Trash2 className="w-4 h-4 mr-1.5" />Delete
                                </Button>
                            </motion.div>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center h-full">
                            <div className="text-center">
                                <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Purchase order not found</p>
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}
