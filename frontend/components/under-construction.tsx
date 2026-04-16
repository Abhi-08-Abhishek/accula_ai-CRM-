'use client';

import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { Construction, ArrowLeft, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface UnderConstructionProps {
    /** Title to display, defaults to "Under Construction" */
    title?: string;
    /** Description text */
    description?: string;
    /** Custom icon to display instead of Construction icon */
    icon?: React.ReactNode;
    /** Path to navigate when clicking "Go to Dashboard" */
    dashboardPath?: string;
    /** Whether to show the back button */
    showBackButton?: boolean;
    /** Custom button text for dashboard button */
    dashboardButtonText?: string;
    /** Custom primary color for the button (tailwind class) */
    primaryColor?: string;
}

/**
 * Reusable Under Construction component for disabled features.
 * 
 * PHASE 2: When re-enabling features, remove this component usage and
 * uncomment the original page content.
 * 
 * @example
 * // In a page that needs to show under construction:
 * import { UnderConstruction } from '@/components/under-construction';
 * 
 * export default function SomePage() {
 *     return <UnderConstruction description="This feature is coming soon!" />;
 * }
 */
export function UnderConstruction({
    title = "Under Construction",
    description = "This feature is currently being developed and will be available soon!",
    icon,
    dashboardPath = "/dashboard",
    showBackButton = true,
    dashboardButtonText = "Go to Dashboard",
    primaryColor = "bg-blue-600 hover:bg-blue-700"
}: UnderConstructionProps) {
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <div className="flex-1 flex items-center justify-center p-8">
            <div className={cn(
                "text-center max-w-md p-8 rounded-2xl border",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                {/* Icon */}
                <div className={cn(
                    "w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center",
                    isDark ? 'bg-yellow-500/20' : 'bg-yellow-100'
                )}>
                    {icon || <Construction className={cn("w-10 h-10", isDark ? 'text-yellow-400' : 'text-yellow-600')} />}
                </div>

                {/* Title */}
                <h1 className={cn(
                    "text-2xl font-bold mb-3",
                    isDark ? 'text-white' : 'text-gray-900'
                )}>
                    {title}
                </h1>

                {/* Description */}
                <p className={cn(
                    "mb-6",
                    isDark ? 'text-gray-400' : 'text-gray-600'
                )}>
                    {description}
                </p>

                {/* Action Buttons */}
                <div className="flex gap-3 justify-center">
                    {showBackButton && (
                        <Button
                            variant="outline"
                            onClick={() => router.back()}
                            className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}
                        >
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Go Back
                        </Button>
                    )}
                    <Button
                        onClick={() => router.push(dashboardPath)}
                        className={primaryColor}
                    >
                        <Home className="w-4 h-4 mr-2" />
                        {dashboardButtonText}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default UnderConstruction;
