"use client";

import { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Bell,
    Check,
    CheckCheck,
    Trash2,
    Archive,
    Settings,
    X,
    ExternalLink,
    Filter,
    RefreshCw,
    FileText,
    CreditCard,
    Users,
    Shield,
    AlertTriangle,
    Info,
    Zap,
    MessageSquare,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    archiveNotification,
    deleteNotification,
    markReadLocally,
    setCategoryFilter,
    NotificationCategory,
    Notification,
} from '@/store/slices/notificationSlice';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';

interface NotificationPanelProps {
    onClose: () => void;
}

// Category icons mapping
const CATEGORY_ICONS: Record<NotificationCategory, any> = {
    GENERAL: Bell,
    BILLING: FileText,
    PAYMENTS: CreditCard,
    CUSTOMERS: Users,
    VENDORS: Users,
    TEAM: Users,
    DOCUMENTS: FileText,
    SECURITY: Shield,
    SUBSCRIPTION: Zap,
    REPORTS: FileText,
    SYSTEM: Info,
};

// Priority colors
const PRIORITY_COLORS = {
    LOW: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
    NORMAL: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
    HIGH: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
    URGENT: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400',
};

// Category filter options
const CATEGORY_OPTIONS: { value: NotificationCategory | null; label: string }[] = [
    { value: null, label: 'All' },
    { value: 'BILLING', label: 'Billing' },
    { value: 'PAYMENTS', label: 'Payments' },
    { value: 'CUSTOMERS', label: 'Customers' },
    { value: 'TEAM', label: 'Team' },
    { value: 'SECURITY', label: 'Security' },
    { value: 'SYSTEM', label: 'System' },
];

export default function NotificationPanel({ onClose }: NotificationPanelProps) {
    const dispatch = useAppDispatch();
    const { notifications, loading, unreadCount, categoryFilter, pagination } = useAppSelector(
        (state) => state.notifications
    );

    // Fetch notifications on mount
    useEffect(() => {
        dispatch(fetchNotifications({ category: categoryFilter }));
    }, [dispatch, categoryFilter]);

    // Group notifications by date
    const groupedNotifications = useMemo(() => {
        const groups: Record<string, Notification[]> = {
            today: [],
            yesterday: [],
            thisWeek: [],
            older: [],
        };

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
        const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

        notifications.forEach((notification) => {
            const createdAt = new Date(notification.createdAt);
            if (createdAt >= today) {
                groups.today.push(notification);
            } else if (createdAt >= yesterday) {
                groups.yesterday.push(notification);
            } else if (createdAt >= weekAgo) {
                groups.thisWeek.push(notification);
            } else {
                groups.older.push(notification);
            }
        });

        return groups;
    }, [notifications]);

    const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        dispatch(markReadLocally(id));
        await dispatch(markAsRead(id));
    };

    const handleMarkAllAsRead = async () => {
        await dispatch(markAllAsRead());
    };

    const handleArchive = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        await dispatch(archiveNotification(id));
    };

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        await dispatch(deleteNotification(id));
    };

    const handleRefresh = () => {
        dispatch(fetchNotifications({ category: categoryFilter }));
    };

    const handleCategoryChange = (category: NotificationCategory | null) => {
        dispatch(setCategoryFilter(category));
    };

    const renderNotificationItem = (notification: Notification) => {
        const CategoryIcon = CATEGORY_ICONS[notification.category] || Bell;
        const timeAgo = formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true });

        return (
            <motion.div
                key={notification.id}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -100 }}
                className={cn(
                    "group relative p-3 border-b border-gray-100 dark:border-[#2d3136] transition-all duration-200",
                    "hover:bg-gray-50 dark:hover:bg-[#2d3136]",
                    !notification.isRead && "bg-blue-50/50 dark:bg-blue-900/10"
                )}
            >
                {/* Unread indicator */}
                {!notification.isRead && (
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-r" />
                )}

                <div className="flex gap-3">
                    {/* Icon */}
                    <div className={cn(
                        "flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center",
                        PRIORITY_COLORS[notification.priority]
                    )}>
                        {notification.imageUrl ? (
                            <img
                                src={notification.imageUrl}
                                alt=""
                                className="w-full h-full rounded-full object-cover"
                            />
                        ) : (
                            <CategoryIcon className="w-4 h-4" />
                        )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                            <h4 className={cn(
                                "text-sm font-medium truncate",
                                notification.isRead
                                    ? "text-gray-700 dark:text-gray-300"
                                    : "text-gray-900 dark:text-white"
                            )}>
                                {notification.title}
                            </h4>
                            <span className="text-xs text-gray-400 whitespace-nowrap">
                                {timeAgo}
                            </span>
                        </div>

                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">
                            {notification.message}
                        </p>

                        {/* Action button */}
                        {notification.actionUrl && (
                            <Link
                                href={notification.actionUrl}
                                onClick={onClose}
                                className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                            >
                                {notification.actionLabel || 'View Details'}
                                <ExternalLink className="w-3 h-3" />
                            </Link>
                        )}

                        {/* Priority badge for high/urgent */}
                        {(notification.priority === 'HIGH' || notification.priority === 'URGENT') && (
                            <span className={cn(
                                "inline-flex items-center gap-1 mt-2 px-1.5 py-0.5 rounded text-[10px] font-medium",
                                notification.priority === 'URGENT'
                                    ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                                    : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                            )}>
                                <AlertTriangle className="w-3 h-3" />
                                {notification.priority}
                            </span>
                        )}
                    </div>
                </div>

                {/* Hover actions */}
                <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!notification.isRead && (
                        <button
                            onClick={(e) => handleMarkAsRead(notification.id, e)}
                            className="p-1.5 rounded-full hover:bg-gray-200 dark:hover:bg-[#3d4147] transition-colors"
                            title="Mark as read"
                        >
                            <Check className="w-3.5 h-3.5 text-gray-500" />
                        </button>
                    )}
                    <button
                        onClick={(e) => handleArchive(notification.id, e)}
                        className="p-1.5 rounded-full hover:bg-gray-200 dark:hover:bg-[#3d4147] transition-colors"
                        title="Archive"
                    >
                        <Archive className="w-3.5 h-3.5 text-gray-500" />
                    </button>
                    <button
                        onClick={(e) => handleDelete(notification.id, e)}
                        className="p-1.5 rounded-full hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                        title="Delete"
                    >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </button>
                </div>
            </motion.div>
        );
    };

    const renderGroup = (title: string, items: Notification[]) => {
        if (items.length === 0) return null;

        return (
            <div key={title}>
                <div className="px-4 py-2 bg-gray-50 dark:bg-[#1a1d21] sticky top-0 z-10">
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        {title}
                    </span>
                </div>
                <AnimatePresence>
                    {items.map(renderNotificationItem)}
                </AnimatePresence>
            </div>
        );
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={cn(
                "absolute left-0 top-full mt-2 w-[360px] max-h-[70vh]",
                "bg-white dark:bg-[#232629] rounded-xl shadow-2xl",
                "border border-gray-200 dark:border-[#2d3136]",
                "overflow-hidden z-[100]"
            )}
            style={{ minWidth: '320px' }}
        >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-[#2d3136]">
                <div className="flex items-center gap-2">
                    <Bell className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                    <h3 className="font-semibold text-gray-900 dark:text-white">Notifications</h3>
                    {unreadCount > 0 && (
                        <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-full">
                            {unreadCount} new
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={handleRefresh}
                        disabled={loading}
                        className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#2d3136] transition-colors"
                        title="Refresh"
                    >
                        <RefreshCw className={cn("w-4 h-4 text-gray-500", loading && "animate-spin")} />
                    </button>
                    <Link
                        href="/notifications/preferences"
                        onClick={onClose}
                        className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#2d3136] transition-colors"
                        title="Settings"
                    >
                        <Settings className="w-4 h-4 text-gray-500" />
                    </Link>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#2d3136] transition-colors"
                        title="Close"
                    >
                        <X className="w-4 h-4 text-gray-500" />
                    </button>
                </div>
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-1 px-3 py-2 border-b border-gray-100 dark:border-[#2d3136] overflow-x-auto scrollbar-hide">
                {CATEGORY_OPTIONS.map((option) => (
                    <button
                        key={option.value || 'all'}
                        onClick={() => handleCategoryChange(option.value)}
                        className={cn(
                            "px-2.5 py-1 text-xs font-medium rounded-full whitespace-nowrap transition-colors",
                            categoryFilter === option.value
                                ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                                : "text-gray-500 hover:bg-gray-100 dark:hover:bg-[#2d3136]"
                        )}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            {/* Mark All Read */}
            {unreadCount > 0 && (
                <div className="px-4 py-2 border-b border-gray-100 dark:border-[#2d3136]">
                    <button
                        onClick={handleMarkAllAsRead}
                        className="flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all as read
                    </button>
                </div>
            )}

            {/* Notifications List */}
            <div className="max-h-[calc(80vh-180px)] overflow-y-auto">
                {loading && notifications.length === 0 ? (
                    <div className="flex items-center justify-center py-12">
                        <RefreshCw className="w-6 h-6 text-gray-400 animate-spin" />
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 px-4">
                        <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-[#2d3136] flex items-center justify-center mb-4">
                            <Bell className="w-8 h-8 text-gray-400" />
                        </div>
                        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            No notifications
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400 text-center mt-1">
                            You're all caught up! New notifications will appear here.
                        </p>
                    </div>
                ) : (
                    <>
                        {renderGroup('Today', groupedNotifications.today)}
                        {renderGroup('Yesterday', groupedNotifications.yesterday)}
                        {renderGroup('This Week', groupedNotifications.thisWeek)}
                        {renderGroup('Older', groupedNotifications.older)}
                    </>
                )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
                <div className="px-4 py-2 border-t border-gray-100 dark:border-[#2d3136] bg-gray-50 dark:bg-[#1a1d21]">
                    <Link
                        href="/notifications"
                        onClick={onClose}
                        className="block text-center text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                        View all notifications →
                    </Link>
                </div>
            )}
        </motion.div>
    );
}
