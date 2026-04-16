'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface CompanyLogoProps {
    logoUrl?: string | null;
    companyName: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    className?: string;
    showFallback?: boolean;
    rounded?: 'sm' | 'md' | 'lg' | 'full';
}

const sizeClasses = {
    xs: 'w-5 h-5 text-[10px]',
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-10 h-10 text-base',
    xl: 'w-12 h-12 text-lg',
};

const roundedClasses = {
    sm: 'rounded',
    md: 'rounded-md',
    lg: 'rounded-lg',
    full: 'rounded-full',
};

/**
 * CompanyLogo Component
 * Displays company logo with fallback to gradient initials
 * Handles image loading errors gracefully
 */
export function CompanyLogo({
    logoUrl,
    companyName,
    size = 'md',
    className,
    showFallback = true,
    rounded = 'md'
}: CompanyLogoProps) {
    const [imageError, setImageError] = useState(false);

    // Generate initials from company name
    const initials = companyName
        ?.split(' ')
        .map(word => word[0])
        .join('')
        .substring(0, 2)
        .toUpperCase() || 'CO';

    // Show image if URL exists and no error
    if (logoUrl && !imageError) {
        return (
            <img
                src={logoUrl}
                alt={companyName}
                className={cn(
                    sizeClasses[size],
                    roundedClasses[rounded],
                    'object-cover flex-shrink-0',
                    className
                )}
                onError={() => setImageError(true)}
            />
        );
    }

    // Show fallback gradient initials
    if (!showFallback) return null;

    return (
        <div
            className={cn(
                sizeClasses[size],
                roundedClasses[rounded],
                'bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold flex-shrink-0',
                className
            )}
        >
            {initials}
        </div>
    );
}
