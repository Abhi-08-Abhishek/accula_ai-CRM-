"use client";

import React from "react";
import { X, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { formatShortcutKey, groupShortcuts } from "@/hooks/useKeyboardShortcuts";

interface ShortcutConfig {
    key: string;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    description: string;
    action: () => void;
    category: "navigation" | "actions" | "dashboard";
}

interface KeyboardShortcutsHelpProps {
    isOpen: boolean;
    onClose: () => void;
    shortcuts: ShortcutConfig[];
    isDark?: boolean;
}

const categoryLabels: Record<string, { label: string; color: string }> = {
    navigation: { label: "Navigation", color: "blue" },
    actions: { label: "Quick Actions", color: "emerald" },
    dashboard: { label: "Dashboard", color: "purple" },
};

export function KeyboardShortcutsHelp({ isOpen, onClose, shortcuts, isDark = false }: KeyboardShortcutsHelpProps) {
    const grouped = groupShortcuts(shortcuts);

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
                        onClick={onClose}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-lg rounded-xl shadow-2xl ${isDark ? "bg-[#232629] border border-[#2d3136]" : "bg-white"
                            }`}
                    >
                        {/* Header */}
                        <div className={`flex items-center justify-between px-5 py-4 border-b ${isDark ? "border-[#2d3136]" : "border-gray-200"}`}>
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg ${isDark ? "bg-purple-500/20" : "bg-purple-100"}`}>
                                    <Keyboard className="w-5 h-5 text-purple-500" />
                                </div>
                                <div>
                                    <h2 className={`font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>Keyboard Shortcuts</h2>
                                    <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Press / to open this help</p>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={onClose} className={isDark ? "text-gray-400 hover:text-white" : ""}>
                                <X className="w-4 h-4" />
                            </Button>
                        </div>

                        {/* Content */}
                        <div className="p-5 max-h-[60vh] overflow-y-auto">
                            {Object.entries(grouped).map(([category, categoryShortcuts]) => {
                                const { label, color } = categoryLabels[category] || { label: category, color: "gray" };

                                return (
                                    <div key={category} className="mb-6 last:mb-0">
                                        <h3 className={`text-xs font-semibold uppercase tracking-wider mb-3 text-${color}-500`}>
                                            {label}
                                        </h3>
                                        <div className="space-y-2">
                                            {categoryShortcuts.map((shortcut, index) => (
                                                <div
                                                    key={index}
                                                    className={`flex items-center justify-between py-2 px-3 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-50"
                                                        }`}
                                                >
                                                    <span className={`text-sm ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                                                        {shortcut.description}
                                                    </span>
                                                    <kbd
                                                        className={`px-2 py-1 text-xs font-mono rounded ${isDark
                                                                ? "bg-[#1a1d21] text-gray-400 border border-[#3d4148]"
                                                                : "bg-white text-gray-600 border border-gray-300 shadow-sm"
                                                            }`}
                                                    >
                                                        {formatShortcutKey(shortcut)}
                                                    </kbd>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Footer */}
                        <div className={`px-5 py-3 border-t ${isDark ? "border-[#2d3136]" : "border-gray-200"}`}>
                            <p className={`text-xs text-center ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                Press <kbd className={`px-1.5 py-0.5 rounded ${isDark ? "bg-[#2d3136]" : "bg-gray-100"}`}>Esc</kbd> to close
                            </p>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
