'use client';

import { ThemeProvider } from '@/contexts/theme-context';
import { PortalAuthProvider } from '@/contexts/portal-auth-context';
import { Toaster } from '@/components/ui/toaster';
import ChatWidget from '@/components/ai-chat/ChatWidget';

/**
 * Portal Layout - Separate from main app layout
 * 
 * This layout does NOT include the main app's AuthProvider to prevent
 * portal pages from triggering main app authentication checks.
 * 
 * Only ThemeProvider and PortalAuthProvider are included.
 */
export default function PortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ThemeProvider>
            <PortalAuthProvider>
                {children}
                <Toaster />
                <ChatWidget />
            </PortalAuthProvider>
        </ThemeProvider>
    );
}
