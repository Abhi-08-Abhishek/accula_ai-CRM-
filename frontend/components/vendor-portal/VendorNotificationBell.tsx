'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { useTheme } from '@/contexts/theme-context';
import { Bell, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
    actionUrl?: string;
}

export function VendorNotificationBell() {
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [unreadCount, setUnreadCount] = useState(0);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const [loading, setLoading] = useState(false);
    const prevUnreadRef = useRef(0);

    // Request browser notification permission on mount
    useEffect(() => {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    useEffect(() => {
        fetchUnreadCount();
        // Poll for new notifications every 30 seconds
        const interval = setInterval(fetchUnreadCount, 30000);
        return () => clearInterval(interval);
    }, []);

    // Play sound and show browser notification when new notifications arrive
    useEffect(() => {
        if (unreadCount > prevUnreadRef.current && prevUnreadRef.current !== 0) {
            const audio = new Audio('/sounds/notification.mp3');
            audio.volume = 0.3;
            audio.play().catch(() => { });

            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('Vendor Portal', {
                    body: 'You have a new notification',
                    icon: '/favicon.ico',
                    silent: true
                });
            }
        }
        prevUnreadRef.current = unreadCount;
    }, [unreadCount]);

    const fetchUnreadCount = async () => {
        try {
            const response = await vendorPortalDataApi.getUnreadCount();
            setUnreadCount(response.data.count || 0);
        } catch (err) {
            // Silently fail
        }
    };

    const fetchNotifications = async () => {
        setLoading(true);
        try {
            const response = await vendorPortalDataApi.getNotifications({ limit: 5, unreadOnly: false });
            setNotifications(response.data.notifications || []);
        } catch (err) {
            // Silently fail
        } finally {
            setLoading(false);
        }
    };

    const handleToggleDropdown = () => {
        if (!showDropdown) {
            fetchNotifications();
        }
        setShowDropdown(!showDropdown);
    };

    const handleNotificationClick = async (notification: Notification) => {
        if (!notification.isRead) {
            try {
                await vendorPortalDataApi.markAsRead(notification.id);
                setUnreadCount(prev => Math.max(0, prev - 1));
                setNotifications(notifications.map(n =>
                    n.id === notification.id ? { ...n, isRead: true } : n
                ));
            } catch (err) {
                // Silently fail
            }
        }
        setShowDropdown(false);
        if (notification.actionUrl) {
            router.push(notification.actionUrl);
        } else {
            router.push('/vendor-portal/notifications');
        }
    };

    const formatTime = (date: string) => {
        const d = new Date(date);
        const now = new Date();
        const diff = now.getTime() - d.getTime();
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const days = Math.floor(hours / 24);

        if (hours < 1) return 'Just now';
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    };

    return (
        <div className="relative">
            <button
                onClick={handleToggleDropdown}
                className={cn(
                    "relative p-2 rounded-lg transition-colors",
                    isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-100'
                )}
            >
                <Bell className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 flex items-center justify-center text-xs font-bold text-white bg-red-500 rounded-full">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Dropdown */}
            {showDropdown && (
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowDropdown(false)}
                    />

                    {/* Dropdown content */}
                    <div className={cn(
                        "absolute right-0 mt-2 w-80 rounded-xl border shadow-lg z-50 overflow-hidden",
                        isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                    )}>
                        {/* Header */}
                        <div className={cn(
                            "px-4 py-3 border-b flex items-center justify-between",
                            isDark ? 'border-[#2d3136]' : 'border-gray-100'
                        )}>
                            <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Notifications
                            </h3>
                            {unreadCount > 0 && (
                                <span className={cn(
                                    "px-2 py-0.5 rounded-full text-xs font-medium",
                                    isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
                                )}>
                                    {unreadCount} new
                                </span>
                            )}
                        </div>

                        {/* Notifications list */}
                        <div className="max-h-80 overflow-y-auto">
                            {loading ? (
                                <div className="flex items-center justify-center py-8">
                                    <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                                </div>
                            ) : notifications.length > 0 ? (
                                notifications.map((notification) => (
                                    <div
                                        key={notification.id}
                                        onClick={() => handleNotificationClick(notification)}
                                        className={cn(
                                            "px-4 py-3 cursor-pointer transition-colors border-b last:border-b-0",
                                            isDark
                                                ? notification.isRead
                                                    ? 'border-[#2d3136] hover:bg-[#2d3136]'
                                                    : 'bg-emerald-500/5 border-[#2d3136] hover:bg-emerald-500/10'
                                                : notification.isRead
                                                    ? 'border-gray-100 hover:bg-gray-50'
                                                    : 'bg-emerald-50 border-gray-100 hover:bg-emerald-100'
                                        )}
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className="flex-1 min-w-0">
                                                <p className={cn(
                                                    "text-sm truncate",
                                                    isDark ? 'text-white' : 'text-gray-900',
                                                    !notification.isRead && 'font-semibold'
                                                )}>
                                                    {notification.title}
                                                </p>
                                                <p className={`text-xs truncate mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    {notification.message}
                                                </p>
                                                <p className={`text-xs mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                                    {formatTime(notification.createdAt)}
                                                </p>
                                            </div>
                                            {!notification.isRead && (
                                                <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="py-8 text-center">
                                    <Bell className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                                    <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        No notifications
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        {notifications.length > 0 && (
                            <div className={cn(
                                "px-4 py-2 border-t",
                                isDark ? 'border-[#2d3136]' : 'border-gray-100'
                            )}>
                                <button
                                    onClick={() => {
                                        setShowDropdown(false);
                                        router.push('/vendor-portal/notifications');
                                    }}
                                    className={cn(
                                        "w-full text-center text-sm font-medium py-1.5 rounded-lg transition-colors",
                                        isDark
                                            ? 'text-emerald-400 hover:bg-emerald-500/10'
                                            : 'text-emerald-600 hover:bg-emerald-50'
                                    )}
                                >
                                    View All Notifications
                                </button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
