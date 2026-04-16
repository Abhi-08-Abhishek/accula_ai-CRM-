"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Bell, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { notificationApi } from "@/lib/api-client";

interface Notification {
    id: string;
    type: string;
    category?: string;
    title: string;
    message: string;
    createdAt: string;
    read?: boolean;
    isRead?: boolean;
    href?: string;
    whatsappDelivered?: boolean;
}

interface NotificationBellProps {
    isDark?: boolean;
}

const typeStyles: Record<string, { bg: string; text: string; icon: string }> = {
    success: { bg: "bg-emerald-500/20", text: "text-emerald-500", icon: "✓" },
    warning: { bg: "bg-amber-500/20", text: "text-amber-500", icon: "⚠" },
    info: { bg: "bg-blue-500/20", text: "text-blue-500", icon: "ℹ" },
    reminder: { bg: "bg-purple-500/20", text: "text-purple-500", icon: "⏰" },
    BILLING: { bg: "bg-amber-500/20", text: "text-amber-500", icon: "💰" },
    INVOICE: { bg: "bg-blue-500/20", text: "text-blue-500", icon: "📄" },
    PAYMENT: { bg: "bg-emerald-500/20", text: "text-emerald-500", icon: "💳" },
    SYSTEM: { bg: "bg-gray-500/20", text: "text-gray-500", icon: "🔔" },
    CUSTOM: { bg: "bg-blue-500/20", text: "text-blue-500", icon: "📌" },
    SYSTEM_ALERT: { bg: "bg-red-500/20", text: "text-red-500", icon: "🚨" },
};

function formatTimeAgo(dateStr: string): string {
    const date = new Date(dateStr);
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return "Just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}

export function NotificationBell({ isDark = false }: NotificationBellProps) {
    const router = useRouter();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);

    const fetchNotifications = useCallback(async () => {
        try {
            setLoading(true);
            const [notifRes, countRes] = await Promise.all([
                notificationApi.getAll({ limit: 10 }),
                notificationApi.getUnreadCount()
            ]);

            if (notifRes.data?.success && notifRes.data?.data) {
                setNotifications(notifRes.data.data.notifications || notifRes.data.data || []);
            }
            if (countRes.data?.success) {
                setUnreadCount(countRes.data.data?.count || countRes.data.data || 0);
            }
        } catch (error) {
            console.error("Failed to fetch notifications:", error);
        } finally {
            setLoading(false);
        }
    }, []);

    // Request browser notification permission on mount
    useEffect(() => {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    // Track previous unread count for new notification detection
    const prevUnreadRef = React.useRef(0);

    useEffect(() => {
        fetchNotifications();
        // Poll for new notifications every 30 seconds
        const interval = setInterval(fetchNotifications, 30000);
        return () => clearInterval(interval);
    }, [fetchNotifications]);

    // Play sound and show browser notification when new notifications arrive
    useEffect(() => {
        if (unreadCount > prevUnreadRef.current && prevUnreadRef.current !== 0) {
            // Play notification sound
            const audio = new Audio('/sounds/notification.mp3');
            audio.volume = 0.3;
            audio.play().catch(() => { /* User hasn't interacted with page yet */ });

            // Show browser notification
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('New Notification', {
                    body: 'You have a new notification',
                    icon: '/favicon.ico',
                    silent: true
                });
            }
        }
        prevUnreadRef.current = unreadCount;
    }, [unreadCount]);

    const markAsRead = async (id: string) => {
        try {
            await notificationApi.markAsRead(id);
            setNotifications(prev =>
                prev.map(n => (n.id === id ? { ...n, read: true } : n))
            );
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Failed to mark notification as read:", error);
        }
    };

    const markAllAsRead = async () => {
        try {
            await notificationApi.markAllAsRead();
            setNotifications(prev => prev.map(n => ({ ...n, read: true })));
            setUnreadCount(0);
        } catch (error) {
            console.error("Failed to mark all as read:", error);
        }
    };

    const handleNotificationClick = (notification: Notification) => {
        if (!notification.read) {
            markAsRead(notification.id);
        }
        if (notification.href) {
            router.push(notification.href);
            setIsOpen(false);
        }
    };

    const getTypeStyles = (type: string, category?: string) => {
        return typeStyles[category || type] || typeStyles.info;
    };

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className={`relative h-9 w-9 p-0 ${isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-100"}`}
                >
                    <Bell className={`w-5 h-5 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
                    <AnimatePresence>
                        {unreadCount > 0 && (
                            <motion.span
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                exit={{ scale: 0 }}
                                className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-5 h-5 text-[10px] font-bold text-white bg-red-500 rounded-full"
                            >
                                {unreadCount > 9 ? "9+" : unreadCount}
                            </motion.span>
                        )}
                    </AnimatePresence>
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className={`w-80 p-0 ${isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"}`}
                align="end"
                sideOffset={8}
            >
                {/* Header */}
                <div className={`flex items-center justify-between px-4 py-3 border-b ${isDark ? "border-[#2d3136]" : "border-gray-100"}`}>
                    <h3 className={`font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>Notifications</h3>
                    {unreadCount > 0 && (
                        <Button variant="ghost" size="sm" onClick={markAllAsRead} className={`text-xs h-7 ${isDark ? "text-blue-400" : "text-blue-600"}`}>
                            Mark all read
                        </Button>
                    )}
                </div>

                {/* Notifications List */}
                <div className="max-h-80 overflow-y-auto">
                    {loading ? (
                        <div className={`flex items-center justify-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                            <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-500 border-t-transparent"></div>
                        </div>
                    ) : notifications.length === 0 ? (
                        <div className={`flex flex-col items-center justify-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                            <Bell className="w-8 h-8 mb-2 opacity-50" />
                            <p className="text-sm">No notifications</p>
                        </div>
                    ) : (
                        notifications.map((notification) => {
                            const styles = getTypeStyles(notification.type, notification.category);
                            return (
                                <motion.div
                                    key={notification.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${isDark
                                        ? `hover:bg-[#2d3136] ${!notification.read ? "bg-[#2d3136]/50" : ""}`
                                        : `hover:bg-gray-50 ${!notification.read ? "bg-blue-50/50" : ""}`
                                        }`}
                                    onClick={() => handleNotificationClick(notification)}
                                >
                                    <div className={`p-2 rounded-lg ${styles.bg} flex items-center justify-center text-lg`}>
                                        {styles.icon}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <p className={`text-sm font-medium truncate ${isDark ? "text-white" : "text-gray-900"}`}>
                                                {notification.title}
                                            </p>
                                            {!notification.read && (
                                                <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 ml-2" />
                                            )}
                                        </div>
                                        <p className={`text-xs mt-0.5 line-clamp-2 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                            {notification.message}
                                        </p>
                                        <p className={`text-[10px] mt-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                            {formatTimeAgo(notification.createdAt)}
                                        </p>
                                    </div>
                                    {notification.href && (
                                        <ChevronRight className={`w-4 h-4 flex-shrink-0 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                                    )}
                                </motion.div>
                            );
                        })
                    )}
                </div>

                {/* Footer */}
                <div className={`px-4 py-2 border-t ${isDark ? "border-[#2d3136]" : "border-gray-100"}`}>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={`w-full text-xs ${isDark ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}
                        onClick={() => {
                            router.push("/notifications");
                            setIsOpen(false);
                        }}
                    >
                        View all notifications
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
