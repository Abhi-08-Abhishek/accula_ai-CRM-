'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import {
    Upload, File, FileText, Image, Loader2, Trash2, Eye,
    CheckCircle, XCircle, Clock, Plus, Download
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { DocumentPreviewModal } from '@/components/document-preview-modal';

interface Document {
    id: string;
    fileName: string;
    fileUrl: string;
    downloadUrl?: string;
    fileType: string;
    fileSize?: number;
    description?: string;
    status: 'Pending' | 'Approved' | 'Rejected' | 'ConvertedToBill';
    uploadedAt: string;
    reviewedAt?: string;
    reviewNotes?: string;
    purchaseOrder?: { id: string; poNumber: string };
}

export default function VendorPortalDocumentsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [documents, setDocuments] = useState<Document[]>([]);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [uploadLoading, setUploadLoading] = useState(false);
    const [dragActive, setDragActive] = useState(false);

    // Upload form state
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [fileType, setFileType] = useState('invoice');
    const [description, setDescription] = useState('');

    // Preview state
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchDocuments();
        }
    }, [isAuthenticated]);

    const fetchDocuments = async (showLoading = true) => {
        if (showLoading) setLoading(true);
        try {
            const res = await vendorPortalDataApi.getDocuments();
            setDocuments(res.data.documents || []);
        } catch (error) {
            console.error('Error fetching documents:', error);
            toast({
                title: 'Error',
                description: 'Failed to load documents',
                variant: 'destructive'
            });
        } finally {
            if (showLoading) setLoading(false);
        }
    };

    const handleDownload = async (doc: Document) => {
        try {
            toast({ title: 'Preparing download...', description: 'Please wait' });
            const res = await vendorPortalDataApi.getDocumentDownloadUrl(doc.id);
            if (res.data.downloadUrl) {
                // Using a direct window.location.href or a hidden anchor for forced download
                const link = document.createElement('a');
                link.href = res.data.downloadUrl;
                link.setAttribute('download', doc.fileName);
                document.body.appendChild(link);
                link.click();
                link.remove();
                toast({ title: 'Success', description: 'Download started' });
            } else {
                throw new Error('No download URL returned');
            }
        } catch (error) {
            console.error('Download error:', error);
            toast({
                title: 'Error',
                description: 'Failed to download document',
                variant: 'destructive'
            });
        }
    };

    const handleView = (doc: Document) => {
        setPreviewData({
            url: doc.downloadUrl || doc.fileUrl,
            title: doc.fileName,
            id: doc.id
        });
        setPreviewOpen(true);
    };

    const handleDrag = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setSelectedFile(e.dataTransfer.files[0]);
        }
    }, []);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!selectedFile) return;

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('fileType', fileType);
        formData.append('description', description);

        setUploadLoading(true);
        try {
            await vendorPortalDataApi.uploadDocument(formData);
            toast({
                title: 'Document Uploaded',
                description: 'Your document has been uploaded and is pending review.',
            });
            setShowUploadModal(false);
            setSelectedFile(null);
            setDescription('');
            fetchDocuments();
        } catch (err: any) {
            toast({
                title: 'Upload Failed',
                description: err.response?.data?.message || 'Failed to upload document',
                variant: 'destructive'
            });
        } finally {
            setUploadLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this document?')) return;

        try {
            await vendorPortalDataApi.deleteDocument(id);
            toast({
                title: 'Document Deleted',
                description: 'The document has been deleted.',
            });
            fetchDocuments();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to delete document',
                variant: 'destructive'
            });
        }
    };

    const formatFileSize = (bytes?: number) => {
        if (!bytes) return '-';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', {
        year: 'numeric', month: 'short', day: 'numeric'
    });

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'Approved':
            case 'ConvertedToBill':
                return <CheckCircle className="w-4 h-4 text-green-500" />;
            case 'Rejected':
                return <XCircle className="w-4 h-4 text-red-500" />;
            default:
                return <Clock className="w-4 h-4 text-amber-500" />;
        }
    };

    const getStatusStyle = (status: string) => {
        switch (status) {
            case 'Approved':
            case 'ConvertedToBill':
                return isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700';
            case 'Rejected':
                return isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700';
            default:
                return isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700';
        }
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
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Documents</h1>
                    <div className="flex items-center gap-3">
                        <Button
                            onClick={() => setShowUploadModal(true)}
                            className="bg-emerald-600 hover:bg-emerald-700"
                        >
                            <Plus className="w-4 h-4 mr-2" />
                            Upload Document
                        </Button>
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : documents.length > 0 ? (
                        <div className="max-w-5xl mx-auto">
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <table className="w-full">
                                    <thead>
                                        <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                            <th className="px-4 py-3 font-medium">Document</th>
                                            <th className="px-4 py-3 font-medium">Type</th>
                                            <th className="px-4 py-3 font-medium">Size</th>
                                            <th className="px-4 py-3 font-medium">Uploaded</th>
                                            <th className="px-4 py-3 font-medium">Status</th>
                                            <th className="px-4 py-3 font-medium">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {documents.map((doc) => (
                                            <tr key={doc.id} className={`border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-50'}`}>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        {doc.fileName.endsWith('.pdf') ? (
                                                            <FileText className={`w-5 h-5 ${isDark ? 'text-red-400' : 'text-red-500'}`} />
                                                        ) : (
                                                            <Image className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-500'}`} />
                                                        )}
                                                        <div>
                                                            <p className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                                {doc.fileName}
                                                            </p>
                                                            {doc.description && (
                                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                    {doc.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className={`px-4 py-3 text-sm capitalize ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                    {doc.fileType.replace('_', ' ')}
                                                </td>
                                                <td className={`px-4 py-3 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                    {formatFileSize(doc.fileSize)}
                                                </td>
                                                <td className={`px-4 py-3 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                    {formatDate(doc.uploadedAt)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={cn(
                                                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                                                        getStatusStyle(doc.status)
                                                    )}>
                                                        {getStatusIcon(doc.status)}
                                                        {doc.status === 'ConvertedToBill' ? 'Converted' : doc.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleView(doc)}
                                                            className="text-gray-400 hover:text-blue-500 hover:bg-blue-500/10 h-8 w-8"
                                                            title="View Document"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleDownload(doc)}
                                                            className="text-gray-400 hover:text-green-500 hover:bg-green-500/10 h-8 w-8"
                                                            title="Download Document"
                                                        >
                                                            <Download className="w-4 h-4" />
                                                        </Button>
                                                        {doc.status === 'Pending' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleDelete(doc.id)}
                                                                title="Delete Document"
                                                                className={cn(
                                                                    "p-1.5 rounded-lg transition-colors",
                                                                    isDark ? 'hover:bg-red-500/20' : 'hover:bg-red-100'
                                                                )}
                                                            >
                                                                <Trash2 className="w-4 h-4 text-red-500" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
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
                                <Upload className={`w-10 h-10 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            </div>
                            <p className={`font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                No documents uploaded
                            </p>
                            <p className={`text-sm mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                Upload invoices, receipts, or delivery notes
                            </p>
                            <Button
                                onClick={() => setShowUploadModal(true)}
                                className="bg-emerald-600 hover:bg-emerald-700"
                            >
                                <Upload className="w-4 h-4 mr-2" />
                                Upload Your First Document
                            </Button>
                        </div>
                    )}
                </main>
            </div>

            {/* Document Preview Modal */}
            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Document Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? () => handleDownload(documents.find(d => d.id === previewData.id) as Document) : undefined}
            />

            {/* Upload Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className={cn(
                        "w-full max-w-lg p-6 rounded-xl",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Upload Document
                        </h3>

                        {/* Drag & Drop Zone */}
                        <div
                            onDragEnter={handleDrag}
                            onDragLeave={handleDrag}
                            onDragOver={handleDrag}
                            onDrop={handleDrop}
                            className={cn(
                                "border-2 border-dashed rounded-xl p-8 text-center transition-colors mb-4",
                                dragActive
                                    ? (isDark ? 'border-emerald-500 bg-emerald-500/10' : 'border-emerald-500 bg-emerald-50')
                                    : (isDark ? 'border-[#3d4148]' : 'border-gray-300')
                            )}
                        >
                            {selectedFile ? (
                                <div className="flex items-center justify-center gap-3">
                                    <File className={`w-8 h-8 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                                    <div className="text-left">
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {selectedFile.name}
                                        </p>
                                        <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            {formatFileSize(selectedFile.size)}
                                        </p>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setSelectedFile(null)}
                                    >
                                        <XCircle className="w-4 h-4" />
                                    </Button>
                                </div>
                            ) : (
                                <>
                                    <Upload className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                    <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        Drag & drop your file here
                                    </p>
                                    <p className={`text-sm mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        or click to browse (PDF, JPG, PNG - max 5MB)
                                    </p>
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={handleFileSelect}
                                        className="hidden"
                                        id="file-upload"
                                    />
                                    <label htmlFor="file-upload">
                                        <Button variant="outline" asChild>
                                            <span>Browse Files</span>
                                        </Button>
                                    </label>
                                </>
                            )}
                        </div>

                        {/* Document Type */}
                        <div className="mb-4">
                            <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                Document Type
                            </label>
                            <select
                                value={fileType}
                                onChange={(e) => setFileType(e.target.value)}
                                className={cn(
                                    "w-full px-3 py-2 rounded-lg border",
                                    isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-white border-gray-300 text-gray-900'
                                )}
                            >
                                <option value="invoice">Invoice</option>
                                <option value="receipt">Receipt</option>
                                <option value="delivery_note">Delivery Note</option>
                                <option value="other">Other</option>
                            </select>
                        </div>

                        {/* Description */}
                        <div className="mb-4">
                            <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                Description (Optional)
                            </label>
                            <Textarea
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Add a description..."
                                className={cn(
                                    "min-h-[60px]",
                                    isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''
                                )}
                            />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 justify-end">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setShowUploadModal(false);
                                    setSelectedFile(null);
                                    setDescription('');
                                }}
                                disabled={uploadLoading}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleUpload}
                                disabled={!selectedFile || uploadLoading}
                                className="bg-emerald-600 hover:bg-emerald-700"
                            >
                                {uploadLoading ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                ) : (
                                    <Upload className="w-4 h-4 mr-2" />
                                )}
                                Upload
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
