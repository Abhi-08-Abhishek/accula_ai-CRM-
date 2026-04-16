"use client";

import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/theme-context";
import { BookOpen } from "lucide-react";

export default function Loading() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <div className={cn(
            "flex items-center justify-center min-h-screen",
            isDark ? "bg-[#1a1d21]" : "bg-[#f4f5f7]"
        )}>
            <div className="text-center">
                {/* Animated Logo */}
                <div className="relative mb-6">
                    {/* Outer pulse ring */}
                    <div className={cn(
                        "absolute inset-0 w-16 h-16 mx-auto rounded-2xl animate-ping opacity-20",
                        "bg-gradient-to-br from-blue-500 to-blue-600"
                    )} />

                    {/* Logo container with subtle bounce */}
                    <div className={cn(
                        "relative w-16 h-16 mx-auto rounded-2xl flex items-center justify-center shadow-lg",
                        "bg-gradient-to-br from-blue-600 to-blue-700",
                        "animate-pulse"
                    )}>
                        <BookOpen className="w-8 h-8 text-white" />
                    </div>
                </div>

                {/* Brand name */}
                <h2 className={cn(
                    "text-xl font-bold mb-2 tracking-tight",
                    isDark ? "text-white" : "text-gray-900"
                )}>
                    Accula
                </h2>

                {/* Loading dots animation */}
                <div className="flex items-center justify-center gap-1.5 mt-4">
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className={cn(
                                "w-2 h-2 rounded-full",
                                isDark ? "bg-blue-400" : "bg-blue-600"
                            )}
                            style={{
                                animation: `bounce 1.4s ease-in-out ${i * 0.16}s infinite both`,
                            }}
                        />
                    ))}
                </div>

                {/* Loading text */}
                <p className={cn(
                    "text-sm mt-4",
                    isDark ? "text-gray-500" : "text-gray-400"
                )}>
                    Loading your workspace...
                </p>
            </div>

            {/* CSS for bounce animation */}
            <style jsx>{`
                @keyframes bounce {
                    0%, 80%, 100% {
                        transform: scale(0);
                        opacity: 0.5;
                    }
                    40% {
                        transform: scale(1);
                        opacity: 1;
                    }
                }
            `}</style>
        </div>
    );
}
