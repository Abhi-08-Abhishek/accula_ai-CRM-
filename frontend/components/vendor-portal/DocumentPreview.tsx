'use client';

import { useState } from 'react';
import { useTheme } from '@/contexts/theme-context';
import { cn } from '@/lib/utils';
import { X, Download, ZoomIn, ZoomOut, RotateCw, FileText, Image as ImageIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DocumentPreviewProps {
    isOpen: boolean;
    onClose: () => void;
    fileUrl: string;
    fileName: string;
    fileType?: string;
}

export function DocumentPreview({ isOpen, onClose, fileUrl, fileName, fileType }: DocumentPreviewProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const [zoom, setZoom] = useState(100);
    const [rotation, setRotation] = useState(0);
    const [loading, setLoading] = useState(true);

    if (!isOpen) return null;

    const isPdf = fileType?.includes('pdf') || fileName.toLowerCase().endsWith('.pdf');
    const isImage = fileType?.includes('image') || /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName);

    const handleZoomIn = () => setZoom(prev => Math.min(prev + 25, 200));
    const handleZoomOut = () => setZoom(prev => Math.max(prev - 25, 50));
    const handleRotate = () => setRotation(prev => (prev + 90) % 360);

    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = fileUrl;
        link.download = fileName;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const API_BASE = process.env.NEXT_PUBLIC_API_URL;
    const fullUrl = fileUrl.startsWith('http') ? fileUrl : `${API_BASE}${fileUrl}`;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
            {/* Header */}
            <div className={cn(
                "absolute top-0 left-0 right-0 h-14 px-4 flex items-center justify-between z-10",
                isDark ? 'bg-[#1a1d21]/90' : 'bg-white/90'
            )}>
                <div className="flex items-center gap-3">
                    {isPdf ? (
                        <FileText className="w-5 h-5 text-red-500" />
                    ) : isImage ? (
                        <ImageIcon className="w-5 h-5 text-blue-500" />
                    ) : (
                        <FileText className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                    )}
                    <span className={`font-medium truncate max-w-[300px] ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        {fileName}
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    {isImage && (
                        <>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleZoomOut}
                                disabled={zoom <= 50}
                                className={isDark ? 'text-gray-400 hover:text-white' : ''}
                            >
                                <ZoomOut className="w-4 h-4" />
                            </Button>
                            <span className={`text-sm min-w-[50px] text-center ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                {zoom}%
                            </span>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleZoomIn}
                                disabled={zoom >= 200}
                                className={isDark ? 'text-gray-400 hover:text-white' : ''}
                            >
                                <ZoomIn className="w-4 h-4" />
                            </Button>
                            <div className={`w-px h-6 mx-2 ${isDark ? 'bg-gray-700' : 'bg-gray-300'}`} />
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleRotate}
                                className={isDark ? 'text-gray-400 hover:text-white' : ''}
                            >
                                <RotateCw className="w-4 h-4" />
                            </Button>
                        </>
                    )}
                    <div className={`w-px h-6 mx-2 ${isDark ? 'bg-gray-700' : 'bg-gray-300'}`} />
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleDownload}
                        className={isDark ? 'text-gray-400 hover:text-white' : ''}
                    >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onClose}
                        className={isDark ? 'text-gray-400 hover:text-white' : ''}
                    >
                        <X className="w-5 h-5" />
                    </Button>
                </div>
            </div>

            {/* Content */}
            <div className="w-full h-full pt-14 overflow-auto flex items-center justify-center p-4">
                {loading && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                    </div>
                )}

                {isPdf ? (
                    <iframe
                        src={`${fullUrl}#toolbar=0`}
                        className="w-full h-full max-w-4xl rounded-lg"
                        style={{ minHeight: 'calc(100vh - 120px)' }}
                        onLoad={() => setLoading(false)}
                        title={fileName}
                    />
                ) : isImage ? (
                    <img
                        src={fullUrl}
                        alt={fileName}
                        onLoad={() => setLoading(false)}
                        onError={() => setLoading(false)}
                        style={{
                            transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                            transition: 'transform 0.2s ease',
                            maxHeight: 'calc(100vh - 120px)',
                            maxWidth: '100%',
                            objectFit: 'contain'
                        }}
                        className="rounded-lg shadow-2xl"
                    />
                ) : (
                    <div className={cn(
                        "p-8 rounded-xl text-center",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <FileText className={`w-16 h-16 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={`font-medium mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Preview not available
                        </p>
                        <p className={`text-sm mb-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            This file type cannot be previewed. Please download to view.
                        </p>
                        <Button onClick={handleDownload} className="bg-emerald-600 hover:bg-emerald-700">
                            <Download className="w-4 h-4 mr-2" />
                            Download File
                        </Button>
                    </div>
                )}
            </div>

            {/* Click outside to close */}
            <div
                className="absolute inset-0 -z-10"
                onClick={onClose}
            />
        </div>
    );
}
