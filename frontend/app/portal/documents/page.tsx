'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import {
    Upload, File, FileText, Image, Trash2, Download, Loader2, CheckCircle,
    Clock, AlertCircle, FolderOpen, X, Eye
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';
import { DocumentPreviewModal } from '@/components/document-preview-modal';

interface Document {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    documentType: string;
    status: string;
    notes?: string;
    downloadUrl?: string;
    createdAt: string;
}

const documentTypes = [
    { value: 'PaymentReceipt', label: 'Payment Receipt' },
    { value: 'BankStatement', label: 'Bank Statement' },
    { value: 'TaxDocument', label: 'Tax Document' },
    { value: 'Contract', label: 'Contract' },
    { value: 'Other', label: 'Other' },
];

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status) {
        case 'Approved':
            return { icon: CheckCircle, color: isDark ? 'text-green-400 bg-green-500/20' : 'text-green-600 bg-green-100' };
        case 'Rejected':
            return { icon: AlertCircle, color: isDark ? 'text-red-400 bg-red-500/20' : 'text-red-600 bg-red-100' };
        case 'Reviewed':
            return { icon: CheckCircle, color: isDark ? 'text-blue-400 bg-blue-500/20' : 'text-blue-600 bg-blue-100' };
        default:
            return { icon: Clock, color: isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-600 bg-amber-100' };
    }
};

const getFileIcon = (fileType: string) => {
    if (fileType.includes('pdf')) return FileText;
    if (fileType.includes('image')) return Image;
    return File;
};

export default function PortalDocumentsPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [documents, setDocuments] = useState<Document[]>([]);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [documentType, setDocumentType] = useState('Other');
    const [dragActive, setDragActive] = useState(false);

    // Preview state
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchDocuments();
    }, [isAuthenticated]);

    const fetchDocuments = async () => {
        try {
            const res = await portalDataApi.getDocuments();
            setDocuments(res.data.documents || []);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load documents', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (doc: Document) => {
        try {
            toast({ title: 'Preparing download...', description: 'Please wait' });
            const res = await portalDataApi.getDocumentDownloadUrl(doc.id);
            if (res.data.downloadUrl) {
                const link = document.createElement('a');
                link.href = res.data.downloadUrl;
                link.setAttribute('download', doc.fileName);
                document.body.appendChild(link);
                link.click();
                link.remove();
            } else {
                throw new Error('No download URL returned');
            }
        } catch (error) {
            console.error('Download error:', error);
            toast({ title: 'Error', description: 'Failed to download document', variant: 'destructive' });
        }
    };

    const handleView = (doc: Document) => {
        setPreviewData({
            url: doc.downloadUrl || '', // This is the inline one from getAll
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
            const file = e.dataTransfer.files[0];
            validateAndSetFile(file);
        }
    }, []);

    const validateAndSetFile = (file: File) => {
        const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (!allowedTypes.includes(file.type)) {
            toast({ title: 'Error', description: 'Only PDF, JPG, and PNG files are allowed', variant: 'destructive' });
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            toast({ title: 'Error', description: 'File size must be less than 5MB', variant: 'destructive' });
            return;
        }
        setSelectedFile(file);
        setShowUploadModal(true);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            validateAndSetFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!selectedFile) return;
        setUploading(true);

        try {
            // Use backend proxy upload instead of direct S3 (avoids CORS)
            const formData = new FormData();
            formData.append('file', selectedFile);
            formData.append('documentType', documentType);

            await portalDataApi.uploadDocument(formData);

            toast({ title: 'Success', description: 'Document uploaded successfully' });
            setShowUploadModal(false);
            setSelectedFile(null);
            setDocumentType('Other');
            fetchDocuments();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to upload document', variant: 'destructive' });
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await portalDataApi.deleteDocument(id);
            setDocuments(prev => prev.filter(d => d.id !== id));
            toast({ title: 'Success', description: 'Document deleted' });
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to delete document', variant: 'destructive' });
        }
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
    });

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }
    if (!isAuthenticated) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Documents</h1>
                    <div className="flex items-center gap-3">
                        <label>
                            <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={handleFileSelect}
                                className="hidden"
                            />
                            <Button asChild className="bg-blue-600 hover:bg-blue-700 cursor-pointer">
                                <span>
                                    <Upload className="w-4 h-4 mr-2" />
                                    Upload Document
                                </span>
                            </Button>
                        </label>
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto">
                        {/* Drop Zone */}
                        <div
                            onDragEnter={handleDrag}
                            onDragLeave={handleDrag}
                            onDragOver={handleDrag}
                            onDrop={handleDrop}
                            className={cn(
                                "p-8 rounded-xl border-2 border-dashed mb-6 text-center transition-all",
                                dragActive
                                    ? isDark ? 'border-blue-500 bg-blue-500/10' : 'border-blue-500 bg-blue-50'
                                    : isDark ? 'border-[#3d4148] bg-[#232629]' : 'border-gray-300 bg-white'
                            )}
                        >
                            <Upload className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                            <p className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                Drag and drop files here
                            </p>
                            <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                PDF, JPG, PNG up to 5MB
                            </p>
                        </div>

                        {/* Documents List */}
                        {loading ? (
                            <div className="flex justify-center py-12">
                                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                            </div>
                        ) : documents.length === 0 ? (
                            <div className={cn(
                                "p-12 rounded-xl border text-center",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <FolderOpen className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No documents uploaded</p>
                                <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    Upload payment receipts, bank statements, or other documents.
                                </p>
                            </div>
                        ) : (
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                {documents.map((doc, idx) => {
                                    const FileIcon = getFileIcon(doc.fileType);
                                    const status = getStatusBadge(doc.status, isDark);
                                    const StatusIcon = status.icon;
                                    return (
                                        <div
                                            key={doc.id}
                                            className={cn(
                                                "p-4 flex items-center gap-4",
                                                idx !== documents.length - 1 && (isDark ? 'border-b border-[#2d3136]' : 'border-b border-gray-200')
                                            )}
                                        >
                                            <div className={cn(
                                                "p-2 rounded-lg",
                                                isDark ? 'bg-[#3d4148]' : 'bg-gray-100'
                                            )}>
                                                <FileIcon className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className={`font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {doc.fileName}
                                                </p>
                                                <div className="flex items-center gap-3 text-xs mt-1">
                                                    <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>
                                                        {documentTypes.find(t => t.value === doc.documentType)?.label || doc.documentType}
                                                    </span>
                                                    <span className={isDark ? 'text-gray-600' : 'text-gray-300'}>•</span>
                                                    <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>
                                                        {formatFileSize(doc.fileSize)}
                                                    </span>
                                                    <span className={isDark ? 'text-gray-600' : 'text-gray-300'}>•</span>
                                                    <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>
                                                        {formatDate(doc.createdAt)}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className={cn("flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium", status.color)}>
                                                <StatusIcon className="w-3 h-3" />
                                                {doc.status}
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleView(doc)}
                                                    className={isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}
                                                    title="View Document"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleDownload(doc)}
                                                    className={isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}
                                                    title="Download Document"
                                                >
                                                    <Download className="w-4 h-4" />
                                                </Button>
                                                {doc.status === 'Pending' && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleDelete(doc.id)}
                                                        className={isDark ? 'text-red-400 hover:text-red-300' : 'text-red-500 hover:text-red-600'}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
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
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className={cn(
                        "w-full max-w-md p-6 rounded-xl",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Upload Document
                            </h2>
                            <button onClick={() => { setShowUploadModal(false); setSelectedFile(null); }}>
                                <X className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                            </button>
                        </div>

                        {selectedFile && (
                            <div className={cn(
                                "p-4 rounded-lg mb-4 flex items-center gap-3",
                                isDark ? 'bg-[#2d3136]' : 'bg-gray-100'
                            )}>
                                <FileText className={`w-8 h-8 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                <div className="flex-1 min-w-0">
                                    <p className={`font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {selectedFile.name}
                                    </p>
                                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        {formatFileSize(selectedFile.size)}
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="mb-4">
                            <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                Document Type
                            </label>
                            <Select value={documentType} onValueChange={setDocumentType}>
                                <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {documentTypes.map(type => (
                                        <SelectItem key={type.value} value={type.value}>
                                            {type.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex gap-3">
                            <Button
                                variant="outline"
                                onClick={() => { setShowUploadModal(false); setSelectedFile(null); }}
                                className={cn("flex-1", isDark && 'border-[#3d4148] hover:bg-[#3d4148]')}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleUpload}
                                disabled={uploading}
                                className="flex-1 bg-blue-600 hover:bg-blue-700"
                            >
                                {uploading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                        Uploading...
                                    </>
                                ) : (
                                    <>
                                        <Upload className="w-4 h-4 mr-2" />
                                        Upload
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
