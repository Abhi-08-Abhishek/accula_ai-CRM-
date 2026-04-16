'use client';

import React, { useState, useRef, useCallback } from 'react';
import { Camera, Upload, X, Loader2, User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ImageUploadProps {
    currentImage?: string | null;
    onUpload: (file: File) => Promise<void>;
    onRemove?: () => Promise<void>;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    shape?: 'circle' | 'square' | 'rounded';
    label?: string;
    disabled?: boolean;
    className?: string;
    showPlaceholder?: boolean;
    placeholderIcon?: React.ReactNode;
}

const sizeClasses = {
    sm: 'w-16 h-16',
    md: 'w-24 h-24',
    lg: 'w-32 h-32',
    xl: 'w-40 h-40',
};

const shapeClasses = {
    circle: 'rounded-full',
    square: 'rounded-none',
    rounded: 'rounded-xl',
};

export function ImageUpload({
    currentImage,
    onUpload,
    onRemove,
    size = 'lg',
    shape = 'circle',
    label,
    disabled = false,
    className,
    showPlaceholder = true,
    placeholderIcon,
}: ImageUploadProps) {
    const [isUploading, setIsUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = useCallback(async (file: File) => {
        setError(null);

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!allowedTypes.includes(file.type)) {
            setError('Please upload a JPEG, PNG, WebP, or GIF image');
            return;
        }

        // Validate file size (5MB)
        if (file.size > 5 * 1024 * 1024) {
            setError('Image must be less than 5MB');
            return;
        }

        setIsUploading(true);
        try {
            await onUpload(file);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
        } finally {
            setIsUploading(false);
        }
    }, [onUpload]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    }, [handleFileSelect]);

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleRemove = async () => {
        if (onRemove) {
            setIsUploading(true);
            try {
                await onRemove();
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Remove failed');
            } finally {
                setIsUploading(false);
            }
        }
    };

    return (
        <div className={cn("flex flex-col items-center gap-2", className)}>
            {label && (
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {label}
                </label>
            )}

            <div
                className={cn(
                    "relative group cursor-pointer transition-all duration-200",
                    sizeClasses[size],
                    shapeClasses[shape],
                    isDragging && "ring-2 ring-blue-500 ring-offset-2",
                    disabled && "opacity-50 cursor-not-allowed"
                )}
                onClick={() => !disabled && !isUploading && fileInputRef.current?.click()}
                onDrop={!disabled ? handleDrop : undefined}
                onDragOver={!disabled ? handleDragOver : undefined}
                onDragLeave={!disabled ? handleDragLeave : undefined}
            >
                {/* Image or Placeholder */}
                <div
                    className={cn(
                        "w-full h-full overflow-hidden bg-gray-100 dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600",
                        shapeClasses[shape],
                        "flex items-center justify-center",
                        "group-hover:border-blue-400 dark:group-hover:border-blue-500 transition-colors"
                    )}
                >
                    {currentImage ? (
                        <img
                            src={currentImage}
                            alt="Profile"
                            className={cn(
                                "w-full h-full object-cover",
                                shapeClasses[shape]
                            )}
                        />
                    ) : showPlaceholder ? (
                        placeholderIcon || (
                            <User className="w-1/2 h-1/2 text-gray-400 dark:text-gray-500" />
                        )
                    ) : null}
                </div>

                {/* Overlay */}
                <div
                    className={cn(
                        "absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10",
                        shapeClasses[shape],
                        isUploading && "opacity-100"
                    )}
                >
                    {isUploading ? (
                        <Loader2 className="w-8 h-8 text-white animate-spin" />
                    ) : (
                        <div className="flex flex-col items-center gap-1 p-2 text-center">
                            <Camera className="w-6 h-6 text-white mb-1" />
                            <span className="text-xs text-white font-medium whitespace-nowrap px-2">
                                {currentImage ? 'Change Photo' : 'Upload Photo'}
                            </span>
                        </div>
                    )}
                </div>

                {/* Remove Button */}
                {currentImage && onRemove && !isUploading && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            handleRemove();
                        }}
                        className={cn(
                            "absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full",
                            "opacity-0 group-hover:opacity-100 transition-opacity",
                            "hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500"
                        )}
                    >
                        <X className="w-3 h-3" />
                    </button>
                )}
            </div>

            {/* Hidden File Input */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleInputChange}
                className="hidden"
                disabled={disabled || isUploading}
            />

            {/* Error Message */}
            {error && (
                <p className="text-xs text-red-500 text-center max-w-[200px]">
                    {error}
                </p>
            )}

            {/* Drag Hint */}
            {!currentImage && (
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                    Click or drag to upload
                </p>
            )}
        </div>
    );
}

// Compact version for inline use
export function CompactImageUpload({
    currentImage,
    onUpload,
    size = 'sm',
    disabled = false,
    className,
}: Omit<ImageUploadProps, 'onRemove' | 'label' | 'showPlaceholder' | 'placeholderIcon'>) {
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = async (file: File) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
            return;
        }

        setIsUploading(true);
        try {
            await onUpload(file);
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div
            className={cn(
                "relative cursor-pointer",
                sizeClasses[size],
                disabled && "opacity-50 cursor-not-allowed",
                className
            )}
            onClick={() => !disabled && !isUploading && fileInputRef.current?.click()}
        >
            <div className={cn(
                "w-full h-full rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800",
                "border-2 border-gray-300 dark:border-gray-600"
            )}>
                {currentImage ? (
                    <img src={currentImage} alt="" className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full flex items-center justify-center">
                        <User className="w-1/2 h-1/2 text-gray-400" />
                    </div>
                )}
            </div>

            {isUploading && (
                <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center">
                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                </div>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                className="hidden"
                disabled={disabled || isUploading}
            />
        </div>
    );
}

export default ImageUpload;
