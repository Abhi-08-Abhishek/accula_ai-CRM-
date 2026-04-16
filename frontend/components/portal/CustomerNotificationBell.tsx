'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { Bell, Receipt, CreditCard, FileText, Check, ChevronRight } from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
}

const getNotificationIcon = (type: string) => {
    switch (type) {
        case 'InvoiceSent':
        case 'InvoiceReminder':
            return Receipt;
        case 'PaymentReceived':
        case 'PaymentConfirmed':
            return CreditCard;
        default:
            return FileText;
    }
};

const getNotificationColor = (type: string, isDark: boolean) => {
    switch (type) {
        case 'InvoiceSent':
        case 'InvoiceReminder':
            return isDark ? 'text-blue-400' : 'text-blue-600';
        case 'PaymentReceived':
        case 'PaymentConfirmed':
            return isDark ? 'text-green-400' : 'text-green-600';
        default:
            return isDark ? 'text-gray-400' : 'text-gray-500';
    }
};

export function CustomerNotificationBell() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();

    const [open, setOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const prevUnreadRef = useRef(0);

    // Request browser notification permission on mount
    useEffect(() => {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    // Fetch unread count on mount and poll every 30 seconds
    useEffect(() => {
        fetchUnreadCount();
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
                new Notification('Customer Portal', {
                    body: 'You have a new notification',
                    icon: '/favicon.ico',
                    silent: true
                });
            }
        }
        prevUnreadRef.current = unreadCount;
    }, [unreadCount]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchUnreadCount = async () => {
        try {
            const res = await portalDataApi.getUnreadCount();
            setUnreadCount(res.data.data?.unreadCount || 0);
        } catch (err) {
            console.error('Failed to fetch unread count');
        }
    };

    const fetchNotifications = async () => {
        setLoading(true);
        try {
            const res = await portalDataApi.getNotifications({ limit: 5 });
            setNotifications(res.data.data?.notifications || []);
        } catch (err) {
            console.error('Failed to fetch notifications');
        } finally {
            setLoading(false);
        }
    };

    const handleOpen = () => {
        if (!open) {
            fetchNotifications();
        }
        setOpen(!open);
    };

    const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            await portalDataApi.markAsRead(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (err) {
            console.error('Failed to mark as read');
        }
    };

    const formatTime = (date: string) => {
        const d = new Date(date);
        const now = new Date();
        const diff = now.getTime() - d.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m`;
        if (hours < 24) return `${hours}h`;
        return `${days}d`;
    };

    return (
        <div className="relative" ref={dropdownRef}>
            {/* Bell Button */}
            <button
                onClick={handleOpen}
                className={cn(
                    "relative p-2 rounded-lg transition-all",
                    isDark
                        ? 'hover:bg-[#2d3136] text-gray-400 hover:text-white'
                        : 'hover:bg-gray-100 text-gray-500 hover:text-gray-900'
                )}
            >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 flex items-center justify-center text-[10px] font-bold text-white bg-red-500 rounded-full">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Dropdown */}
            {open && (
                <div className={cn(
                    "absolute right-0 top-full mt-2 w-80 rounded-xl shadow-2xl border z-50 overflow-hidden",
                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                )}>
                    {/* Header */}
                    <div className={cn(
                        "px-4 py-3 border-b flex items-center justify-between",
                        isDark ? 'border-[#2d3136]' : 'border-gray-200'
                    )}>
                        <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Notifications
                        </h3>
                        {unreadCount > 0 && (
                            <span className="text-xs font-medium text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">
                                {unreadCount} new
                            </span>
                        )}
                    </div>

                    {/* Content */}
                    <div className="max-h-80 overflow-y-auto">
                        {loading ? (
                            <div className="p-6 text-center">
                                <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="p-6 text-center">
                                <Bell className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    No notifications
                                </p>
                            </div>
                        ) : (
                            notifications.map((notification) => {
                                const Icon = getNotificationIcon(notification.type);
                                const iconColor = getNotificationColor(notification.type, isDark);
                                return (
                                    <div
                                        key={notification.id}
                                        className={cn(
                                            "px-4 py-3 flex items-start gap-3 border-b last:border-b-0 hover:bg-opacity-50 transition-all cursor-pointer",
                                            isDark
                                                ? 'border-[#2d3136] hover:bg-[#2d3136]'
                                                : 'border-gray-100 hover:bg-gray-50',
                                            !notification.isRead && (isDark ? 'bg-blue-500/5' : 'bg-blue-50/50')
                                        )}
                                    >
                                        <Icon className={`w-4 h-4 mt-0.5 ${iconColor}`} />
                                        <div className="flex-1 min-w-0">
                                            <p className={cn(
                                                "text-sm truncate",
                                                isDark ? 'text-white' : 'text-gray-900',
                                                !notification.isRead && 'font-medium'
                                            )}>
                                                {notification.title}
                                            </p>
                                            <p className={`text-xs truncate ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                {notification.message}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                                {formatTime(notification.createdAt)}
                                            </span>
                                            {!notification.isRead && (
                                                <button
                                                    onClick={(e) => handleMarkAsRead(notification.id, e)}
                                                    className={cn(
                                                        "p-1 rounded hover:bg-opacity-80",
                                                        isDark ? 'hover:bg-[#3d4148]' : 'hover:bg-gray-200'
                                                    )}
                                                    title="Mark as read"
                                                >
                                                    <Check className="w-3 h-3 text-green-500" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Footer */}
                    <Link href="/portal/notifications">
                        <div className={cn(
                            "px-4 py-3 border-t flex items-center justify-center gap-1 text-sm font-medium transition-all",
                            isDark
                                ? 'border-[#2d3136] text-blue-400 hover:bg-[#2d3136]'
                                : 'border-gray-200 text-blue-600 hover:bg-gray-50'
                        )}>
                            View All Notifications
                            <ChevronRight className="w-4 h-4" />
                        </div>
                    </Link>
                </div>
            )}
        </div>
    );
}
