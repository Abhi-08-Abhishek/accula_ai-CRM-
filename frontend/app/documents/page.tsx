'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { documentApi, vendorDocumentApi } from '@/lib/api-client';
import { formatDate } from '@/lib/utils';
import { DocumentPreviewModal } from '@/components/document-preview-modal';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search, RefreshCw, FileText, FolderOpen, CheckCircle, XCircle, Clock,
    Building2, Download, User, Eye, Briefcase
} from 'lucide-react';

interface Document {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    documentType: string;
    status: string;
    notes?: string;
    createdAt: string;
    customer?: { id: string; name: string; email: string };
    vendor?: { id: string; name: string; email: string };
}

interface Stats {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
}

const statusColors: Record<string, string> = {
    'Pending': 'border-amber-500 text-amber-500',
    'Approved': 'border-green-500 text-green-500',
    'Rejected': 'border-red-500 text-red-500',
};

export default function DocumentsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [activeTab, setActiveTab] = useState<'customer' | 'vendor'>('customer');
    const [loading, setLoading] = useState(true);
    const [documents, setDocuments] = useState<Document[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [processing, setProcessing] = useState(false);

    // Preview state
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [authLoading, user, employee, router]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchData();
        }
    }, [user, employee, activeCompany, statusFilter, activeTab]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const params: any = {};
            if (statusFilter !== 'all') params.status = statusFilter;

            if (activeTab === 'customer') {
                const [docsRes, statsRes] = await Promise.all([
                    documentApi.getAll(params),
                    documentApi.getStats()
                ]);
                setDocuments(docsRes.data.documents || []);
                setStats(statsRes.data.stats);
            } else {
                const [docsRes, statsRes] = await Promise.all([
                    vendorDocumentApi.getAll(params),
                    vendorDocumentApi.getStats()
                ]);
                setDocuments(docsRes.data.documents || []);
                // Convert vendor stats format if needed
                const vStats = statsRes.data.stats || {};
                setStats({
                    total: Object.values(vStats).reduce((a: any, b: any) => a + b, 0) as number,
                    pending: (vStats.Pending || 0) as number,
                    approved: (vStats.Approved || 0) as number,
                    rejected: (vStats.Rejected || 0) as number,
                });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load data', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (doc: Document) => {
        setProcessing(true);
        try {
            if (activeTab === 'customer') {
                await documentApi.approve(doc.id);
            } else {
                await vendorDocumentApi.approve(doc.id);
            }
            toast({ title: 'Document approved' });
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setProcessing(false);
        }
    };

    const openRejectDialog = (doc: Document) => {
        setSelectedDoc(doc);
        setRejectReason('');
        setRejectDialogOpen(true);
    };

    const handleReject = async () => {
        if (!selectedDoc) return;
        setProcessing(true);
        try {
            if (activeTab === 'customer') {
                await documentApi.reject(selectedDoc.id, rejectReason);
            } else {
                await vendorDocumentApi.reject(selectedDoc.id, rejectReason);
            }
            toast({ title: 'Document rejected' });
            setRejectDialogOpen(false);
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setProcessing(false);
        }
    };

    const handleDownload = async (doc: Document) => {
        try {
            let downloadUrl = '';
            if (activeTab === 'customer') {
                const res = await documentApi.getDownloadUrl(doc.id);
                downloadUrl = res.data.downloadUrl;
            } else {
                const res = await vendorDocumentApi.getDownloadUrl(doc.id);
                downloadUrl = res.data.downloadUrl;
            }

            if (downloadUrl) {
                const link = document.createElement('a');
                link.href = downloadUrl;
                // Force download behavior
                link.setAttribute('target', '_blank');
                link.setAttribute('download', doc.fileName);
                document.body.appendChild(link);
                link.click();
                link.remove();
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to generate download link', variant: 'destructive' });
        }
    };

    const handleView = async (doc: Document) => {
        try {
            let viewUrl = '';
            if (activeTab === 'customer') {
                const res = await documentApi.getById(doc.id);
                // Admin backend for customer docs returns downloadUrl in document object for preview
                viewUrl = res.data.document.downloadUrl;
            } else {
                const res = await vendorDocumentApi.getById(doc.id);
                // Vendor doc controller uses secureUrl field
                viewUrl = res.data.document.secureUrl;
            }

            if (viewUrl) {
                setPreviewData({
                    url: viewUrl,
                    title: doc.fileName,
                    id: doc.id
                });
                setPreviewOpen(true);
            } else {
                toast({ title: 'Information', description: 'No file associated with this document' });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to open document', variant: 'destructive' });
        }
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const filteredDocs = documents.filter(d =>
        d.fileName.toLowerCase().includes(search.toLowerCase()) ||
        (activeTab === 'customer' ? d.customer?.name : d.vendor?.name)?.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-purple-600 border-t-transparent"></div>
            </div>
        );
    }
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <FolderOpen className={`w-5 h-5 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Documents Management</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchData} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <RefreshCw className="w-4 h-4 mr-1.5" />Refresh
                        </Button>
                        <ThemeToggle /><CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex flex-col items-center justify-center h-full">
                            <Building2 className={`w-12 h-12 mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p>
                        </div>
                    ) : (
                        <div className="max-w-7xl mx-auto space-y-6">
                            {/* Tab Switcher */}
                            <div className={`flex p-1 rounded-xl w-fit ${isDark ? 'bg-[#232629]' : 'bg-white border border-gray-200 shadow-sm'}`}>
                                <button
                                    onClick={() => setActiveTab('customer')}
                                    className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'customer'
                                        ? isDark ? 'bg-purple-600 text-white shadow-lg' : 'bg-purple-100 text-purple-700 shadow-sm'
                                        : isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    <User className="w-4 h-4" />
                                    Customer Documents
                                </button>
                                <button
                                    onClick={() => setActiveTab('vendor')}
                                    className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'vendor'
                                        ? isDark ? 'bg-purple-600 text-white shadow-lg' : 'bg-purple-100 text-purple-700 shadow-sm'
                                        : isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    <Briefcase className="w-4 h-4" />
                                    Vendor Documents
                                </button>
                            </div>

                            {/* Stats */}
                            {stats && (
                                <div className="grid grid-cols-4 gap-4">
                                    {[
                                        { label: 'Total', value: stats.total, color: 'purple', icon: FolderOpen },
                                        { label: 'Pending', value: stats.pending, color: 'amber', icon: Clock },
                                        { label: 'Approved', value: stats.approved, color: 'green', icon: CheckCircle },
                                        { label: 'Rejected', value: stats.rejected, color: 'red', icon: XCircle },
                                    ].map((stat, i) => (
                                        <motion.div key={`${activeTab}-${stat.label}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                                            className={`p-4 rounded-lg border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200 focus-within:ring-2 ring-purple-500/50 transition-all'}`}>
                                            <div className="flex items-center justify-between">
                                                <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</span>
                                                <stat.icon className={`w-5 h-5 text-${stat.color}-500`} />
                                            </div>
                                            <p className={`text-2xl font-bold mt-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                                        </motion.div>
                                    ))}
                                </div>
                            )}

                            {/* Filters */}
                            <div className={`flex items-center gap-4 p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="relative flex-1">
                                    <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                    <Input placeholder={`Search ${activeTab} documents...`} value={search} onChange={e => setSearch(e.target.value)}
                                        className={`pl-10 ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`} />
                                </div>
                                <Select value={statusFilter} onValueChange={setStatusFilter}>
                                    <SelectTrigger className={`w-40 ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`}>
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                        <SelectItem value="all">All Status</SelectItem>
                                        <SelectItem value="Pending">Pending</SelectItem>
                                        <SelectItem value="Approved">Approved</SelectItem>
                                        <SelectItem value="Rejected">Rejected</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Documents Table */}
                            <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                {loading ? (
                                    <div className="p-8 text-center">
                                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-600 border-t-transparent mx-auto"></div>
                                    </div>
                                ) : filteredDocs.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>File Name</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>{activeTab === 'customer' ? 'Customer' : 'Vendor'}</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Type</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Size</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Uploaded</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            <AnimatePresence mode="popLayout">
                                                {filteredDocs.map(doc => (
                                                    <TableRow key={doc.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                        <TableCell>
                                                            <div className="flex items-center gap-2">
                                                                <FileText className="w-4 h-4 text-blue-500" />
                                                                <span className={`font-medium ${isDark ? 'text-white' : ''}`}>{doc.fileName}</span>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center gap-2">
                                                                {activeTab === 'customer' ? <User className="w-4 h-4 text-gray-400" /> : <Briefcase className="w-4 h-4 text-gray-400" />}
                                                                <span className={isDark ? 'text-gray-300' : ''}>
                                                                    {activeTab === 'customer' ? doc.customer?.name : doc.vendor?.name}
                                                                </span>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell><Badge variant="outline" className={isDark ? 'border-gray-600' : ''}>{doc.documentType || 'Other'}</Badge></TableCell>
                                                        <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{formatFileSize(doc.fileSize || 0)}</TableCell>
                                                        <TableCell><Badge variant="outline" className={statusColors[doc.status] || ''}>{doc.status}</Badge></TableCell>
                                                        <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{formatDate(doc.createdAt)}</TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex items-center justify-end gap-2">
                                                                <Button variant="ghost" size="sm" onClick={() => handleDownload(doc)} title="Download">
                                                                    <Download className="w-4 h-4" />
                                                                </Button>
                                                                <Button variant="ghost" size="sm" onClick={() => handleView(doc)} title="View Details">
                                                                    <Eye className="w-4 h-4" />
                                                                </Button>
                                                                {doc.status === 'Pending' && (
                                                                    <>
                                                                        <Button size="sm" variant="outline" onClick={() => handleApprove(doc)} disabled={processing}
                                                                            className={`border-green-500 text-green-500 hover:bg-green-500/10 ${isDark ? '' : ''}`}>
                                                                            <CheckCircle className="w-4 h-4 mr-1" />Approve
                                                                        </Button>
                                                                        <Button size="sm" variant="outline" onClick={() => openRejectDialog(doc)} disabled={processing}
                                                                            className={`border-red-500 text-red-500 hover:bg-red-500/10`}>
                                                                            <XCircle className="w-4 h-4 mr-1" />Reject
                                                                        </Button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </AnimatePresence>
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-8 text-center">
                                        <FolderOpen className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No {activeTab} documents found</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />

            {/* Reject Dialog */}
            <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Reject Document</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                            Are you sure you want to reject <strong>{selectedDoc?.fileName}</strong>?
                        </p>
                        <Textarea placeholder="Reason for rejection (required)" value={rejectReason} onChange={e => setRejectReason(e.target.value)}
                            className={isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''} rows={3} />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleReject} disabled={processing || !rejectReason.trim()} className="bg-red-600 hover:bg-red-700">
                            {processing ? 'Rejecting...' : 'Reject Document'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Document Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? () => handleDownload(documents.find(d => d.id === previewData.id) as Document) : undefined}
            />
        </div>
    );
}


