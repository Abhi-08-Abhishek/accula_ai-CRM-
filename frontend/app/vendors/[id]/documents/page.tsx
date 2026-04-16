'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
    FileText, Eye, Loader2, CheckCircle, Clock, XCircle, Download,
    ArrowLeft, Check, X, User, Building2
} from 'lucide-react';
import api from '@/lib/api';
const dataApi = api;
import { cn } from '@/lib/utils';

interface Document {
    id: string;
    fileName: string;
    fileUrl: string;
    fileType: string;
    fileMimeType?: string;
    fileSize?: number;
    description?: string;
    notes?: string;
    status: string;
    reviewedBy?: string;
    reviewedAt?: string;
    reviewNotes?: string;
    uploadedAt: string;
    documentRef?: string;
    vendor?: { id: string; name: string; email: string };
    purchaseOrder?: { id: string; poNumber: string };
    secureUrl?: string;
}

interface Vendor {
    id: string;
    name: string;
    email: string;
    phone?: string;
}

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status) {
        case 'Approved':
            return { icon: CheckCircle, label: 'Approved', color: isDark ? 'text-green-400 bg-green-500/20' : 'text-green-600 bg-green-100' };
        case 'Pending':
            return { icon: Clock, label: 'Pending Review', color: isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-600 bg-amber-100' };
        case 'Rejected':
            return { icon: XCircle, label: 'Rejected', color: isDark ? 'text-red-400 bg-red-500/20' : 'text-red-600 bg-red-100' };
        case 'ConvertedToBill':
            return { icon: FileText, label: 'Converted', color: isDark ? 'text-blue-400 bg-blue-500/20' : 'text-blue-600 bg-blue-100' };
        default:
            return { icon: FileText, label: status, color: isDark ? 'text-gray-400 bg-gray-500/20' : 'text-gray-500 bg-gray-100' };
    }
};

const formatFileSize = (bytes?: number) => {
    if (!bytes) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function VendorDocumentsPage() {
    const params = useParams();
    const vendorId = params.id as string;
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [documents, setDocuments] = useState<Document[]>([]);
    const [vendor, setVendor] = useState<Vendor | null>(null);
    const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
    const [actionDialog, setActionDialog] = useState<'approve' | 'reject' | null>(null);
    const [reviewNotes, setReviewNotes] = useState('');
    const [processing, setProcessing] = useState(false);
    const [activeTab, setActiveTab] = useState('all');

    const fetchDocuments = useCallback(async () => {
        try {
            const res = await dataApi.get(`/vendors/vendor/${vendorId}/documents`);
            setDocuments(res.data.documents || []);
            setVendor(res.data.vendor);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load documents', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    }, [vendorId, toast]);

    useEffect(() => {
        fetchDocuments();
    }, [fetchDocuments]);

    const handleApprove = async () => {
        if (!selectedDoc) return;
        setProcessing(true);
        try {
            await dataApi.post(`/vendors/vendor-documents/${selectedDoc.id}/approve`, { reviewNotes });
            toast({ title: 'Success', description: 'Document approved' });
            setActionDialog(null);
            setSelectedDoc(null);
            setReviewNotes('');
            fetchDocuments();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to approve',
                variant: 'destructive'
            });
        } finally {
            setProcessing(false);
        }
    };

    const handleReject = async () => {
        if (!selectedDoc || !reviewNotes.trim()) {
            toast({ title: 'Error', description: 'Please provide rejection reason', variant: 'destructive' });
            return;
        }
        setProcessing(true);
        try {
            await dataApi.post(`/vendors/vendor-documents/${selectedDoc.id}/reject`, { reviewNotes });
            toast({ title: 'Success', description: 'Document rejected' });
            setActionDialog(null);
            setSelectedDoc(null);
            setReviewNotes('');
            fetchDocuments();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to reject',
                variant: 'destructive'
            });
        } finally {
            setProcessing(false);
        }
    };

    const handleDownload = async (docId: string) => {
        try {
            const res = await dataApi.get(`/vendors/vendor-documents/${docId}/download`);
            window.open(res.data.downloadUrl, '_blank');
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to download', variant: 'destructive' });
        }
    };

    const fetchDocDetails = async (docId: string) => {
        try {
            const res = await dataApi.get(`/vendors/vendor-documents/${docId}`);
            setSelectedDoc(res.data.document);
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load document', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const filteredDocs = activeTab === 'all'
        ? documents
        : documents.filter(d => d.status === activeTab);

    const pendingCount = documents.filter(d => d.status === 'Pending').length;

    return (
        <div className="min-h-screen p-6">
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push(`/vendors/${vendorId}`)}
                        className={isDark ? 'text-gray-400 hover:text-white' : ''}
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Vendor
                    </Button>
                </div>

                <div className="flex items-center justify-between">
                    <div>
                        <h1 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Vendor Documents
                        </h1>
                        {vendor && (
                            <p className={`mt-1 flex items-center gap-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                <Building2 className="w-4 h-4" />
                                {vendor.name}
                                {vendor.email && <span>• {vendor.email}</span>}
                            </p>
                        )}
                    </div>
                    {pendingCount > 0 && (
                        <div className={`px-4 py-2 rounded-lg ${isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700'}`}>
                            <span className="font-semibold">{pendingCount}</span> pending review
                        </div>
                    )}
                </div>

                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList className={isDark ? 'bg-[#2d3136]' : ''}>
                        <TabsTrigger value="all">All ({documents.length})</TabsTrigger>
                        <TabsTrigger value="Pending">Pending ({documents.filter(d => d.status === 'Pending').length})</TabsTrigger>
                        <TabsTrigger value="Approved">Approved ({documents.filter(d => d.status === 'Approved').length})</TabsTrigger>
                        <TabsTrigger value="Rejected">Rejected ({documents.filter(d => d.status === 'Rejected').length})</TabsTrigger>
                    </TabsList>
                </Tabs>

                {/* Documents Table */}
                <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    {loading ? (
                        <div className="p-12 text-center">
                            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                        </div>
                    ) : filteredDocs.length > 0 ? (
                        <Table>
                            <TableHeader>
                                <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                    <TableHead className={isDark ? 'text-gray-400' : ''}>File Name</TableHead>
                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Type</TableHead>
                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Size</TableHead>
                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Uploaded</TableHead>
                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredDocs.map(doc => {
                                    const status = getStatusBadge(doc.status, isDark);
                                    const StatusIcon = status.icon;
                                    return (
                                        <TableRow key={doc.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <FileText className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                    <div>
                                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{doc.fileName}</p>
                                                        {doc.documentRef && (
                                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{doc.documentRef}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                {doc.fileType}
                                            </TableCell>
                                            <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                {formatFileSize(doc.fileSize)}
                                            </TableCell>
                                            <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                {formatDate(doc.uploadedAt)}
                                            </TableCell>
                                            <TableCell>
                                                <div className={cn("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium", status.color)}>
                                                    <StatusIcon className="w-3 h-3" />
                                                    {status.label}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleDownload(doc.id)}
                                                        className={isDark ? 'text-gray-400 hover:text-white' : ''}
                                                    >
                                                        <Download className="w-4 h-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => fetchDocDetails(doc.id)}
                                                        className={isDark ? 'text-gray-400 hover:text-white' : ''}
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </Button>
                                                    {doc.status === 'Pending' && (
                                                        <>
                                                            <Button
                                                                size="sm"
                                                                onClick={() => { setSelectedDoc(doc); setActionDialog('approve'); }}
                                                                className="bg-green-600 hover:bg-green-700 text-white h-8 px-2"
                                                            >
                                                                <Check className="w-4 h-4" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                onClick={() => { setSelectedDoc(doc); setActionDialog('reject'); }}
                                                                className="bg-red-600 hover:bg-red-700 text-white h-8 px-2"
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    ) : (
                        <div className="p-12 text-center">
                            <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No documents</p>
                            <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                Vendor uploaded documents will appear here.
                            </p>
                        </div>
                    )}
                </div>

                {/* Document Detail Modal */}
                {selectedDoc && !actionDialog && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setSelectedDoc(null)}>
                        <div className={cn("w-full max-w-lg p-6 rounded-xl", isDark ? 'bg-[#232629]' : 'bg-white')} onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-between mb-4">
                                <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    Document Details
                                </h2>
                                <Button variant="ghost" size="sm" onClick={() => setSelectedDoc(null)}>×</Button>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>File Name</p>
                                    <p className={isDark ? 'text-white' : 'text-gray-900'}>{selectedDoc.fileName}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Type</p>
                                        <p className={isDark ? 'text-white' : 'text-gray-900'}>{selectedDoc.fileType}</p>
                                    </div>
                                    <div>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Size</p>
                                        <p className={isDark ? 'text-white' : 'text-gray-900'}>{formatFileSize(selectedDoc.fileSize)}</p>
                                    </div>
                                </div>
                                {selectedDoc.description && (
                                    <div>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Description</p>
                                        <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{selectedDoc.description}</p>
                                    </div>
                                )}
                                {selectedDoc.reviewNotes && (
                                    <div>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Review Notes</p>
                                        <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{selectedDoc.reviewNotes}</p>
                                    </div>
                                )}
                            </div>
                            <div className="flex gap-2 mt-4">
                                <Button onClick={() => handleDownload(selectedDoc.id)} variant="outline">
                                    <Download className="w-4 h-4 mr-2" />
                                    Download
                                </Button>
                                {selectedDoc.status === 'Pending' && (
                                    <>
                                        <Button onClick={() => setActionDialog('approve')} className="bg-green-600 hover:bg-green-700">
                                            <Check className="w-4 h-4 mr-2" />
                                            Approve
                                        </Button>
                                        <Button onClick={() => setActionDialog('reject')} className="bg-red-600 hover:bg-red-700">
                                            <X className="w-4 h-4 mr-2" />
                                            Reject
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Approve/Reject Dialog */}
                <Dialog open={!!actionDialog} onOpenChange={() => { setActionDialog(null); setReviewNotes(''); }}>
                    <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                        <DialogHeader>
                            <DialogTitle className={isDark ? 'text-white' : ''}>
                                {actionDialog === 'approve' ? 'Approve Document' : 'Reject Document'}
                            </DialogTitle>
                            <DialogDescription className={isDark ? 'text-gray-400' : ''}>
                                {actionDialog === 'approve'
                                    ? 'Add optional notes for approval.'
                                    : 'Please provide a reason for rejection.'}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>
                                    {actionDialog === 'reject' ? 'Rejection Reason *' : 'Notes (Optional)'}
                                </Label>
                                <Textarea
                                    value={reviewNotes}
                                    onChange={(e) => setReviewNotes(e.target.value)}
                                    placeholder={actionDialog === 'reject' ? 'Enter rejection reason...' : 'Add notes...'}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : ''}
                                    rows={3}
                                />
                            </div>
                            {selectedDoc && (
                                <div className={`p-3 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                        File: <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedDoc.fileName}</span>
                                    </p>
                                </div>
                            )}
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => { setActionDialog(null); setReviewNotes(''); }} disabled={processing}>
                                Cancel
                            </Button>
                            <Button
                                onClick={actionDialog === 'approve' ? handleApprove : handleReject}
                                disabled={processing || (actionDialog === 'reject' && !reviewNotes.trim())}
                                className={actionDialog === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}
                            >
                                {processing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                {actionDialog === 'approve' ? 'Approve' : 'Reject'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
