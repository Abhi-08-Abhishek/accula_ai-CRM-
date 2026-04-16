"use client";

import React from "react";
import { Sidebar } from "@/components/sidebar";
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { useTheme } from "@/contexts/theme-context";
import { UnderConstruction } from "@/components/under-construction";
import { Truck } from "lucide-react";

// PHASE 2: Re-enable logistics
// Set this to false to show the Under Construction page
// Set to true to render the actual logistics pages
const LOGISTICS_ENABLED = true;

export default function LogisticsLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    return (
        <div className={`flex h-screen ${isDark ? "bg-[#1a1d21]" : "bg-[#f4f5f7]"}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* PHASE 2: Change LOGISTICS_ENABLED to true to show actual content */}
                {LOGISTICS_ENABLED ? (
                    children
                ) : (
                    <UnderConstruction
                        title="Logistics Module"
                        description="The Logistics & Shipment tracking module is currently being developed. This feature will be available soon!"
                        icon={<Truck className={`w-10 h-10 ${isDark ? 'text-yellow-400' : 'text-yellow-600'}`} />}
                        dashboardPath="/dashboard"
                    />
                )}
            </div>
            <ChatWidget />
        </div>
    );
}

