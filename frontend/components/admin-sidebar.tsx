"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Building2,
    Users,
    UserCheck,
    CreditCard,
    Crown,
    Sparkles,
    LogOut,
    ChevronLeft,
    ChevronRight,
    MessageSquare,
    Star,
    Settings,
    Shield,
} from "lucide-react";
import { useAdmin } from "@/contexts/admin-context";
import { useTheme } from "@/contexts/theme-context";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";

interface AdminSidebarProps {
    activeTab?: string;
    onTabChange?: (tab: string) => void;
}

export function AdminSidebar({ activeTab = 'overview', onTabChange }: AdminSidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { admin, logout } = useAdmin();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const [collapsed, setCollapsed] = useState(false);

    // Get current tab from URL or prop
    const currentTab = searchParams.get('tab') || activeTab;

    // Navigation items with tab values
    const navItems = [
        { type: 'link', href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Overview" },
        { type: 'tab', tab: "overview", label: "Companies", icon: Building2, group: "Management" },
        { type: 'tab', tab: "users", label: "Users", icon: Users, group: "Management" },
        { type: 'tab', tab: "employees", label: "Employees", icon: UserCheck, group: "Management" },
        { type: 'tab', tab: "teams", label: "Teams", icon: Shield, group: "Management" },
        { type: 'tab', tab: "subscriptions", label: "Subscriptions", icon: CreditCard, group: "Subscriptions" },
        { type: 'tab', tab: "plans", label: "Plans", icon: Crown, group: "Subscriptions" },
        { type: 'tab', tab: "trial", label: "Trial", icon: Sparkles, group: "Subscriptions" },
        { type: 'tab', tab: "paid", label: "Paid", icon: Crown, group: "Subscriptions" },
        { type: 'link', href: "/admin/enquiries", label: "Enquiries", icon: MessageSquare, group: "Engagement" },
        { type: 'link', href: "/admin/reviews", label: "Reviews", icon: Star, group: "Engagement" },
    ];

    // Group items by their group
    const groups = ['Overview', 'Management', 'Subscriptions', 'Engagement'];

    const handleLogout = async () => {
        await logout();
        router.push("/admin");
    };

    const handleNavClick = (item: typeof navItems[0]) => {
        if (item.type === 'tab' && item.tab) {
            if (onTabChange) {
                onTabChange(item.tab);
            }
            // Also update URL for bookmarking
            router.push(`/admin/dashboard?tab=${item.tab}`);
        }
    };

    const isActive = (item: typeof navItems[0]) => {
        if (item.type === 'link') {
            return pathname === item.href;
        }
        if (item.type === 'tab') {
            return pathname === '/admin/dashboard' && currentTab === item.tab;
        }
        return false;
    };

    return (
        <motion.div
            animate={{ width: collapsed ? 72 : 240 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className={cn(
                "h-screen flex flex-col border-r",
                isDark
                    ? "bg-[#1e2124] border-[#2d3136]"
                    : "bg-white border-gray-200"
            )}
        >
            {/* Logo Section */}
            <div className={cn(
                "h-14 px-4 flex items-center justify-between border-b",
                isDark ? "border-[#2d3136]" : "border-gray-100"
            )}>
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Shield className="w-4 h-4 text-white" />
                    </div>
                    <AnimatePresence>
                        {!collapsed && (
                            <motion.span
                                initial={{ opacity: 0, width: 0 }}
                                animate={{ opacity: 1, width: "auto" }}
                                exit={{ opacity: 0, width: 0 }}
                                className={cn(
                                    "font-semibold text-base whitespace-nowrap overflow-hidden",
                                    isDark ? "text-white" : "text-gray-900"
                                )}
                            >
                                Admin Panel
                            </motion.span>
                        )}
                    </AnimatePresence>
                </div>

                <Button
                    size="icon"
                    variant="ghost"
                    className={cn(
                        "h-7 w-7 rounded-md flex-shrink-0",
                        isDark ? "text-gray-400 hover:text-white hover:bg-[#2d3136]" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                    )}
                    onClick={() => setCollapsed(!collapsed)}
                >
                    {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </Button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto py-3 px-2">
                {groups.map((groupName, groupIndex) => (
                    <div key={groupName} className={cn(groupIndex > 0 && "mt-4")}>
                        {/* Section Label */}
                        <AnimatePresence>
                            {!collapsed && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className={cn(
                                        "px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider",
                                        isDark ? "text-gray-500" : "text-gray-400"
                                    )}
                                >
                                    {groupName}
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Nav Items */}
                        <div className="space-y-0.5">
                            {navItems.filter(item => item.group === groupName).map((item) => {
                                const itemActive = isActive(item);
                                const Icon = item.icon;

                                if (item.type === 'link' && item.href) {
                                    return (
                                        <Link
                                            key={item.label}
                                            href={item.href}
                                            className={cn(
                                                "group flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all duration-150 relative",
                                                collapsed && "justify-center px-0",
                                                itemActive
                                                    ? isDark
                                                        ? "bg-blue-600/15 text-blue-400"
                                                        : "bg-blue-600/10 text-blue-600"
                                                    : isDark
                                                        ? "text-gray-400 hover:text-white hover:bg-[#2d3136]"
                                                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                                            )}
                                        >
                                            {itemActive && (
                                                <motion.div
                                                    layoutId="adminActiveIndicator"
                                                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-blue-600"
                                                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                                                />
                                            )}
                                            <Icon className={cn("w-[18px] h-[18px] flex-shrink-0", itemActive && "text-blue-600")} />
                                            <AnimatePresence>
                                                {!collapsed && (
                                                    <motion.span
                                                        initial={{ opacity: 0, width: 0 }}
                                                        animate={{ opacity: 1, width: "auto" }}
                                                        exit={{ opacity: 0, width: 0 }}
                                                        className="text-sm font-medium whitespace-nowrap overflow-hidden flex-1"
                                                    >
                                                        {item.label}
                                                    </motion.span>
                                                )}
                                            </AnimatePresence>
                                        </Link>
                                    );
                                }

                                // Tab item - use button/div with onClick
                                return (
                                    <div
                                        key={item.label}
                                        onClick={() => handleNavClick(item)}
                                        className={cn(
                                            "group flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all duration-150 relative cursor-pointer",
                                            collapsed && "justify-center px-0",
                                            itemActive
                                                ? isDark
                                                    ? "bg-blue-600/15 text-blue-400"
                                                    : "bg-blue-600/10 text-blue-600"
                                                : isDark
                                                    ? "text-gray-400 hover:text-white hover:bg-[#2d3136]"
                                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                                        )}
                                    >
                                        {itemActive && (
                                            <motion.div
                                                layoutId="adminActiveIndicator"
                                                className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-blue-600"
                                                transition={{ type: "spring", stiffness: 350, damping: 30 }}
                                            />
                                        )}
                                        <Icon className={cn("w-[18px] h-[18px] flex-shrink-0", itemActive && "text-blue-600")} />
                                        <AnimatePresence>
                                            {!collapsed && (
                                                <motion.span
                                                    initial={{ opacity: 0, width: 0 }}
                                                    animate={{ opacity: 1, width: "auto" }}
                                                    exit={{ opacity: 0, width: 0 }}
                                                    className="text-sm font-medium whitespace-nowrap overflow-hidden flex-1"
                                                >
                                                    {item.label}
                                                </motion.span>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </nav>

            {/* Admin Info Section */}
            <div className={cn(
                "border-t p-2",
                isDark ? "border-[#2d3136]" : "border-gray-100"
            )}>
                {/* Admin Info */}
                {admin && !collapsed && (
                    <div className={cn(
                        "flex items-center gap-2.5 px-3 py-2 mb-1 rounded-lg",
                        isDark ? "bg-[#2d3136]/50" : "bg-gray-50"
                    )}>
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white text-sm font-medium">
                            {admin.name?.charAt(0).toUpperCase() || 'A'}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className={cn(
                                "text-sm font-medium truncate",
                                isDark ? "text-white" : "text-gray-900"
                            )}>
                                {admin.name || 'Admin'}
                            </p>
                            <p className={cn(
                                "text-xs truncate",
                                isDark ? "text-gray-500" : "text-gray-400"
                            )}>
                                {admin.role || 'SuperAdmin'}
                            </p>
                        </div>
                    </div>
                )}

                {/* Logout Button */}
                <Button
                    variant="ghost"
                    onClick={handleLogout}
                    className={cn(
                        "w-full flex items-center gap-2.5 justify-start py-2 px-3 rounded-lg text-red-500",
                        collapsed && "justify-center px-0",
                        isDark
                            ? "hover:bg-red-500/10 hover:text-red-400"
                            : "hover:bg-red-50 hover:text-red-600"
                    )}
                >
                    <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
                    <AnimatePresence>
                        {!collapsed && (
                            <motion.span
                                initial={{ opacity: 0, width: 0 }}
                                animate={{ opacity: 1, width: "auto" }}
                                exit={{ opacity: 0, width: 0 }}
                                className="text-sm font-medium whitespace-nowrap overflow-hidden"
                            >
                                Logout
                            </motion.span>
                        )}
                    </AnimatePresence>
                </Button>
            </div>
        </motion.div>
    );
}
