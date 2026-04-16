"use client";

import { useEffect, useCallback, useState } from "react";
import { useRouter } from "next/navigation";

interface ShortcutConfig {
    key: string;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    description: string;
    action: () => void;
    category: "navigation" | "actions" | "dashboard";
}

export function useKeyboardShortcuts(enabled: boolean = true) {
    const router = useRouter();
    const [showHelp, setShowHelp] = useState(false);

    const shortcuts: ShortcutConfig[] = [
        // Navigation shortcuts
        { key: "d", ctrlKey: true, description: "Go to Dashboard", action: () => router.push("/dashboard"), category: "navigation" },
        { key: "i", ctrlKey: true, description: "Go to Invoices", action: () => router.push("/invoices"), category: "navigation" },
        { key: "b", ctrlKey: true, description: "Go to Bills", action: () => router.push("/bills"), category: "navigation" },
        { key: "c", ctrlKey: true, description: "Go to Customers", action: () => router.push("/customers"), category: "navigation" },
        { key: "v", ctrlKey: true, shiftKey: true, description: "Go to Vendors", action: () => router.push("/vendors"), category: "navigation" },
        { key: "p", ctrlKey: true, description: "Go to Products", action: () => router.push("/products"), category: "navigation" },
        { key: "r", ctrlKey: true, description: "Go to Reports", action: () => router.push("/reports"), category: "navigation" },

        // Quick actions
        { key: "n", ctrlKey: true, shiftKey: true, description: "New Invoice", action: () => router.push("/invoices/new"), category: "actions" },
        { key: "b", ctrlKey: true, shiftKey: true, description: "New Bill", action: () => router.push("/bills/new"), category: "actions" },
        { key: "e", ctrlKey: true, shiftKey: true, description: "New Estimate", action: () => router.push("/estimates/new"), category: "actions" },

        // Dashboard actions
        { key: "/", description: "Show keyboard shortcuts", action: () => setShowHelp(true), category: "dashboard" },
        { key: "Escape", description: "Close modals/dialogs", action: () => setShowHelp(false), category: "dashboard" },
    ];

    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        if (!enabled) return;

        // Don't trigger shortcuts when typing in inputs
        const target = event.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
            // Allow Escape to work even in inputs
            if (event.key !== "Escape") return;
        }

        for (const shortcut of shortcuts) {
            const ctrlMatch = shortcut.ctrlKey ? (event.ctrlKey || event.metaKey) : !event.ctrlKey && !event.metaKey;
            const shiftMatch = shortcut.shiftKey ? event.shiftKey : !event.shiftKey;
            const altMatch = shortcut.altKey ? event.altKey : !event.altKey;

            if (event.key.toLowerCase() === shortcut.key.toLowerCase() && ctrlMatch && shiftMatch && altMatch) {
                event.preventDefault();
                shortcut.action();
                return;
            }
        }
    }, [enabled, shortcuts]);

    useEffect(() => {
        if (enabled) {
            document.addEventListener("keydown", handleKeyDown);
            return () => document.removeEventListener("keydown", handleKeyDown);
        }
    }, [enabled, handleKeyDown]);

    return {
        shortcuts,
        showHelp,
        setShowHelp,
    };
}

// Group shortcuts by category for display
export function groupShortcuts(shortcuts: ShortcutConfig[]) {
    return shortcuts.reduce((acc, shortcut) => {
        if (!acc[shortcut.category]) {
            acc[shortcut.category] = [];
        }
        acc[shortcut.category].push(shortcut);
        return acc;
    }, {} as Record<string, ShortcutConfig[]>);
}

// Format shortcut key for display
export function formatShortcutKey(shortcut: ShortcutConfig): string {
    const parts: string[] = [];
    if (shortcut.ctrlKey) parts.push("Ctrl");
    if (shortcut.shiftKey) parts.push("Shift");
    if (shortcut.altKey) parts.push("Alt");
    parts.push(shortcut.key.toUpperCase());
    return parts.join(" + ");
}
