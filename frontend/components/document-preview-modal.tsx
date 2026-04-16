'use client';

import { X, Download, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface DocumentPreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    url: string;
    fileType?: string;
    onDownload?: () => void;
}

export function DocumentPreviewModal({
    isOpen,
    onClose,
    title,
    url,
    fileType,
    onDownload
}: DocumentPreviewModalProps) {
    const [loading, setLoading] = useState(true);

    if (!isOpen) return null;

    const isImage = fileType?.includes('image') || /\.(jpg|jpeg|png|webp)$/i.test(url);
    const isPdf = fileType?.includes('pdf') || /\.pdf$/i.test(url);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 md:p-8">
            <div className="relative w-full max-w-5xl h-full flex flex-col bg-[#1a1d21] rounded-2xl border border-white/10 overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#232629]">
                    <div className="flex flex-col min-w-0">
                        <h3 className="text-white font-semibold truncate leading-tight">
                            {title}
                        </h3>
                        <p className="text-gray-500 text-xs mt-0.5">
                            Secure Document Preview
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        {onDownload && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={onDownload}
                                className="text-gray-400 hover:text-white hover:bg-white/10 h-8 px-2"
                            >
                                <Download className="w-4 h-4 mr-2" />
                                <span className="hidden sm:inline">Download</span>
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => window.open(url, '_blank')}
                            className="text-gray-400 hover:text-white hover:bg-white/10 h-8 px-2"
                        >
                            <ExternalLink className="w-4 h-4 mr-2" />
                            <span className="hidden sm:inline">New Tab</span>
                        </Button>
                        <div className="w-px h-4 bg-white/10 mx-1" />
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={onClose}
                            className="text-gray-400 hover:text-white hover:bg-white/10 h-8 w-8"
                        >
                            <X className="w-5 h-5" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 bg-[#0f1113] relative overflow-hidden flex items-center justify-center">
                    {loading && (
                        <div className="absolute inset-0 flex items-center justify-center z-10 bg-[#0f1113]">
                            <div className="flex flex-col items-center gap-3">
                                <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
                                <p className="text-gray-400 text-sm animate-pulse">Loading document...</p>
                            </div>
                        </div>
                    )}

                    {isImage ? (
                        <img
                            src={url}
                            alt={title}
                            className="max-w-full max-h-full object-contain"
                            onLoad={() => setLoading(false)}
                        />
                    ) : (
                        <iframe
                            src={url}
                            className="w-full h-full border-none"
                            onLoad={() => setLoading(false)}
                            title={title}
                        />
                    )}
                </div>

                {/* Footer (Mobile info) */}
                <div className="px-6 py-3 border-t border-white/10 bg-[#232629] text-[10px] text-gray-500 flex justify-between items-center sm:hidden">
                    <span>{title}</span>
                    <Button variant="link" size="sm" className="h-auto p-0 text-blue-400" onClick={onDownload}>
                        Download
                    </Button>
                </div>
            </div>
        </div>
    );
}
