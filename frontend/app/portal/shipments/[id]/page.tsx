'use client';

// PHASE 2: Re-enable logistics
// Set this to true to show the actual shipment detail page
const SHIPMENTS_ENABLED = false;

import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { UnderConstruction } from '@/components/under-construction';
import { ArrowLeft, Package, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

// ============================================================================
// PHASE 2 RESTORATION: When re-enabling, set SHIPMENTS_ENABLED = true above
// Add the original shipment detail fetching and display logic
// ============================================================================

export default function PortalShipmentDetailPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { isAuthenticated, loading: authLoading } = usePortalAuth();

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!isAuthenticated) {
        router.push('/portal/login');
        return null;
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-400' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-1" />
                            Back
                        </Button>
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                            <Package className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                        </div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Shipment Details</h1>
                    </div>
                    <ThemeToggle />
                </header>

                {/* PHASE 2: Change SHIPMENTS_ENABLED to true to show actual content */}
                {!SHIPMENTS_ENABLED ? (
                    <UnderConstruction
                        title="Shipment Details"
                        description="Shipment tracking details are coming soon!"
                        icon={<Package className={`w-10 h-10 ${isDark ? 'text-yellow-400' : 'text-yellow-600'}`} />}
                        dashboardPath="/portal/dashboard"
                        showBackButton={false}
                    />
                ) : (
                    <main className="flex-1 overflow-y-auto p-6">
                        {/* 
                         * PHASE 2: CUSTOMER SHIPMENT DETAIL UI
                         * When enabled, fetch shipment by ID and display:
                         * - Shipment header with status badge
                         * - Timeline/progress tracker
                         * - Origin/destination info
                         * - Package details
                         * - Tracking history
                         * - Carrier information
                         */}
                        <div className="max-w-4xl mx-auto">
                            <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                                Shipment detail UI renders here when backend is enabled.
                            </p>
                        </div>
                    </main>
                )}
            </div>
        </div>
    );
}
