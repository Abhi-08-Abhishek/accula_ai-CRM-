'use client';

import { useEffect, useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useTheme } from '@/contexts/theme-context';
import {
    Command, X, FileText, Users, ShoppingBag, Receipt,
    Settings, Search, Plus, Home, BarChart3, Keyboard
} from 'lucide-react';

interface ShortcutItem {
    key: string;
    description: string;
    action: () => void;
    icon?: any;
    category?: string;
}

export function KeyboardShortcuts({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const [showPalette, setShowPalette] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const shortcuts: ShortcutItem[] = [
        // Navigation
        { key: 'g+d', description: 'Go to Dashboard', action: () => router.push('/dashboard'), icon: Home, category: 'Navigation' },
        { key: 'g+i', description: 'Go to Invoices', action: () => router.push('/invoices'), icon: Receipt, category: 'Navigation' },
        { key: 'g+c', description: 'Go to Customers', action: () => router.push('/customers'), icon: Users, category: 'Navigation' },
        { key: 'g+s', description: 'Go to Sales Orders', action: () => router.push('/sales-orders'), icon: ShoppingBag, category: 'Navigation' },
        { key: 'g+r', description: 'Go to Reports', action: () => router.push('/reports'), icon: BarChart3, category: 'Navigation' },
        // Create
        { key: 'n+i', description: 'New Invoice', action: () => router.push('/invoices/new'), icon: Plus, category: 'Create' },
        { key: 'n+c', description: 'New Customer', action: () => router.push('/customers'), icon: Plus, category: 'Create' },
        { key: 'n+s', description: 'New Sales Order', action: () => router.push('/sales-orders/new'), icon: Plus, category: 'Create' },
        // General
        { key: 'Ctrl+k', description: 'Open Command Palette', action: () => setShowPalette(true), icon: Command, category: 'General' },
        { key: '?', description: 'Show Shortcuts Help', action: () => setShowHelp(true), icon: Keyboard, category: 'General' },
    ];

    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        // Ignore when typing in input fields
        const target = event.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
            return;
        }

        // Command Palette: Ctrl+K or Cmd+K
        if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
            event.preventDefault();
            setShowPalette(prev => !prev);
            return;
        }

        // Help: ?
        if (event.key === '?' && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            setShowHelp(prev => !prev);
            return;
        }

        // Escape: Close modals
        if (event.key === 'Escape') {
            setShowPalette(false);
            setShowHelp(false);
            return;
        }
    }, []);

    useEffect(() => {
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    const filteredShortcuts = shortcuts.filter(s =>
        s.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.key.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const groupedShortcuts = filteredShortcuts.reduce((acc, shortcut) => {
        const category = shortcut.category || 'Other';
        if (!acc[category]) acc[category] = [];
        acc[category].push(shortcut);
        return acc;
    }, {} as Record<string, ShortcutItem[]>);

    return (
        <>
            {children}

            {/* Command Palette */}
            <AnimatePresence>
                {showPalette && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh] bg-black/50 backdrop-blur-sm"
                        onClick={() => setShowPalette(false)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -20 }}
                            onClick={(e) => e.stopPropagation()}
                            className={cn(
                                "w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden",
                                isDark ? "bg-[#232629] border border-[#2d3136]" : "bg-white border border-gray-200"
                            )}
                        >
                            {/* Search Input */}
                            <div className={cn("flex items-center gap-3 px-4 py-3 border-b", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                                <Search size={18} className="text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Type a command or search..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    autoFocus
                                    className={cn(
                                        "flex-1 text-base bg-transparent outline-none",
                                        isDark ? "text-white placeholder-gray-500" : "text-gray-900 placeholder-gray-400"
                                    )}
                                />
                                <kbd className={cn("px-2 py-1 rounded text-xs font-mono", isDark ? "bg-[#2d3136] text-gray-400" : "bg-gray-100 text-gray-500")}>
                                    ESC
                                </kbd>
                            </div>

                            {/* Results */}
                            <div className="max-h-80 overflow-y-auto py-2">
                                {Object.entries(groupedShortcuts).map(([category, items]) => (
                                    <div key={category}>
                                        <p className={cn("px-4 py-1 text-xs font-medium uppercase tracking-wider", isDark ? "text-gray-500" : "text-gray-400")}>
                                            {category}
                                        </p>
                                        {items.map((item) => {
                                            const Icon = item.icon || FileText;
                                            return (
                                                <button
                                                    key={item.key}
                                                    onClick={() => { item.action(); setShowPalette(false); setSearchQuery(''); }}
                                                    className={cn(
                                                        "w-full flex items-center gap-3 px-4 py-2 transition-colors",
                                                        isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50"
                                                    )}
                                                >
                                                    <Icon size={16} className="text-blue-500" />
                                                    <span className={cn("flex-1 text-left text-sm", isDark ? "text-gray-200" : "text-gray-700")}>
                                                        {item.description}
                                                    </span>
                                                    <kbd className={cn("px-2 py-0.5 rounded text-xs font-mono", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-100 text-gray-500")}>
                                                        {item.key}
                                                    </kbd>
                                                </button>
                                            );
                                        })}
                                    </div>
                                ))}

                                {filteredShortcuts.length === 0 && (
                                    <p className={cn("px-4 py-8 text-center text-sm", isDark ? "text-gray-500" : "text-gray-400")}>
                                        No commands found
                                    </p>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Shortcuts Help Modal */}
            <AnimatePresence>
                {showHelp && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm"
                        onClick={() => setShowHelp(false)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            onClick={(e) => e.stopPropagation()}
                            className={cn(
                                "w-full max-w-md rounded-2xl shadow-2xl overflow-hidden",
                                isDark ? "bg-[#232629] border border-[#2d3136]" : "bg-white border border-gray-200"
                            )}
                        >
                            <div className={cn("flex items-center justify-between px-5 py-4 border-b", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                                <div className="flex items-center gap-2">
                                    <Keyboard size={20} className="text-blue-500" />
                                    <h2 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Keyboard Shortcuts</h2>
                                </div>
                                <button onClick={() => setShowHelp(false)} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-[#2d3136]">
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="max-h-96 overflow-y-auto p-4 space-y-4">
                                {Object.entries(groupedShortcuts).map(([category, items]) => (
                                    <div key={category}>
                                        <p className={cn("text-xs font-medium uppercase tracking-wider mb-2", isDark ? "text-gray-400" : "text-gray-500")}>
                                            {category}
                                        </p>
                                        <div className="space-y-1">
                                            {items.map((item) => (
                                                <div key={item.key} className={cn("flex items-center justify-between py-1.5 px-2 rounded", isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")}>
                                                    <span className={cn("text-sm", isDark ? "text-gray-300" : "text-gray-700")}>
                                                        {item.description}
                                                    </span>
                                                    <kbd className={cn("px-2 py-0.5 rounded text-xs font-mono", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-100 text-gray-500")}>
                                                        {item.key}
                                                    </kbd>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className={cn("px-5 py-3 border-t text-center", isDark ? "border-[#2d3136] text-gray-500" : "border-gray-200 text-gray-400")}>
                                <p className="text-xs">Press <kbd className="px-1 py-0.5 rounded bg-gray-200 dark:bg-[#2d3136]">?</kbd> anytime to show this help</p>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}

export default KeyboardShortcuts;
