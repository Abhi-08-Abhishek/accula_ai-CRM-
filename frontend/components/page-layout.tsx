'use client';

import { useTheme } from '@/contexts/theme-context';
import { cn } from '@/lib/utils';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { DailyDigestButton } from '@/components/daily-digest-button';
import { ReactNode } from 'react';

interface PageLayoutProps {
    children: ReactNode;
    title: string;
    subtitle?: string;
    headerActions?: ReactNode;
    showCompanySwitcher?: boolean;
}

export function PageLayout({
    children,
    title,
    subtitle,
    headerActions,
    showCompanySwitcher = true,
}: PageLayoutProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <div className={cn(
            "flex h-screen transition-colors",
            isDark ? "bg-slate-950" : "bg-gray-50"
        )}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4">
                    <header className={cn(
                        "rounded-xl px-6 py-4 flex items-center justify-between transition-colors",
                        isDark
                            ? "bg-slate-900/80 backdrop-blur-sm border border-slate-800"
                            : "bg-white shadow-sm border border-gray-200"
                    )}>
                        <div>
                            <h1 className={cn(
                                "text-2xl font-semibold",
                                isDark ? "text-white" : "text-gray-900"
                            )}>
                                {title}
                            </h1>
                            {subtitle && (
                                <p className={cn(
                                    "text-sm mt-1",
                                    isDark ? "text-slate-400" : "text-gray-500"
                                )}>
                                    {subtitle}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-3">
                            <DailyDigestButton />
                            <ThemeToggle />
                            {showCompanySwitcher && <CompanySwitcher />}
                            {headerActions}
                        </div>
                    </header>
                </div>

                {/* Main Content */}
                <main className={cn(
                    "flex-1 overflow-y-auto p-6 transition-colors",
                    isDark ? "bg-slate-950" : "bg-gray-50"
                )}>
                    {children}
                </main>
            </div>

            <ChatWidget />
        </div>
    );
}

// Card components with theme support
export function ThemedCard({ children, className }: { children: ReactNode; className?: string }) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <div className={cn(
            "rounded-xl border p-6 transition-colors",
            isDark
                ? "bg-slate-900/80 border-slate-800"
                : "bg-white border-gray-200 shadow-sm",
            className
        )}>
            {children}
        </div>
    );
}

export function useThemedStyles() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    return {
        isDark,
        bg: isDark ? "bg-slate-950" : "bg-gray-50",
        card: isDark ? "bg-slate-900/80 border-slate-800" : "bg-white border-gray-200 shadow-sm",
        text: isDark ? "text-white" : "text-gray-900",
        textMuted: isDark ? "text-slate-400" : "text-gray-500",
        textSecondary: isDark ? "text-slate-300" : "text-gray-600",
        border: isDark ? "border-slate-700" : "border-gray-200",
        hover: isDark ? "hover:bg-slate-800" : "hover:bg-gray-50",
        input: isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-gray-300",
        tableHeader: isDark ? "bg-slate-800/50" : "bg-gray-50",
        tableRow: isDark ? "hover:bg-slate-800/50" : "hover:bg-gray-50",
    };
}
