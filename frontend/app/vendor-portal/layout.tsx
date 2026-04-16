'use client';

import { ThemeProvider } from '@/contexts/theme-context';
import { VendorPortalAuthProvider } from '@/contexts/vendor-portal-auth-context';
import { Toaster } from '@/components/ui/toaster';
import ChatWidget from '@/components/ai-chat/ChatWidget';

/**
 * Vendor Portal Layout - Separate from main app layout
 * 
 * This layout does NOT include the main app's AuthProvider to prevent
 * vendor portal pages from triggering main app authentication checks.
 * 
 * Only ThemeProvider and VendorPortalAuthProvider are included.
 */
export default function VendorPortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ThemeProvider>
            <VendorPortalAuthProvider>
                {children}
                <Toaster />
                <ChatWidget />
            </VendorPortalAuthProvider>
        </ThemeProvider>
    );
}
