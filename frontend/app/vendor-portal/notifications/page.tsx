'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    Bell, Loader2, CheckCheck, Trash2, FileText, CreditCard,
    Upload, AlertCircle, Package, Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    referenceType?: string;
    referenceId?: string;
    actionUrl?: string;
    isRead: boolean;
    createdAt: string;
}

export default function VendorPortalNotificationsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [notifications, setNotifications] = useState<Notification[]>([]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchNotifications();
        }
    }, [isAuthenticated]);

    const fetchNotifications = async () => {
        try {
            const response = await vendorPortalDataApi.getNotifications({ limit: 50 });
            setNotifications(response.data.notifications || []);
        } catch (err: any) {
            toast({
                title: 'Error',
                description: 'Failed to load notifications',
                variant: 'destructive'
            });
        } finally {
            setLoading(false);
        }
    };

    const handleMarkAsRead = async (id: string) => {
        try {
            await vendorPortalDataApi.markAsRead(id);
            setNotifications(notifications.map(n =>
                n.id === id ? { ...n, isRead: true } : n
            ));
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to mark as read',
                variant: 'destructive'
            });
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            await vendorPortalDataApi.markAllAsRead();
            setNotifications(notifications.map(n => ({ ...n, isRead: true })));
            toast({ title: 'Success', description: 'All notifications marked as read' });
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to mark all as read',
                variant: 'destructive'
            });
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await vendorPortalDataApi.deleteNotification(id);
            setNotifications(notifications.filter(n => n.id !== id));
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to delete notification',
                variant: 'destructive'
            });
        }
    };

    const handleNotificationClick = (notification: Notification) => {
        if (!notification.isRead) {
            handleMarkAsRead(notification.id);
        }
        if (notification.actionUrl) {
            router.push(notification.actionUrl);
        }
    };

    const getNotificationIcon = (type: string) => {
        switch (type) {
            case 'PO_ISSUED':
            case 'PO_UPDATED':
                return <FileText className="w-5 h-5" />;
            case 'BILL_PAID':
            case 'BILL_PARTIAL_PAID':
                return <CreditCard className="w-5 h-5" />;
            case 'DOCUMENT_APPROVED':
            case 'DOCUMENT_REJECTED':
                return <Upload className="w-5 h-5" />;
            case 'PO_CANCELLED':
                return <AlertCircle className="w-5 h-5" />;
            default:
                return <Package className="w-5 h-5" />;
        }
    };

    const getNotificationColor = (type: string) => {
        switch (type) {
            case 'PO_ISSUED':
            case 'PO_UPDATED':
                return isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-600';
            case 'BILL_PAID':
                return isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-600';
            case 'BILL_PARTIAL_PAID':
                return isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-600';
            case 'DOCUMENT_APPROVED':
                return isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-600';
            case 'DOCUMENT_REJECTED':
            case 'PO_CANCELLED':
                return isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-600';
            default:
                return isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-600';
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

    const unreadCount = notifications.filter(n => !n.isRead).length;

    if (authLoading || !isAuthenticated) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Notifications</h1>
                        {unreadCount > 0 && (
                            <span className={cn(
                                "px-2 py-0.5 rounded-full text-xs font-medium",
                                isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
                            )}>
                                {unreadCount} unread
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        {unreadCount > 0 && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleMarkAllAsRead}
                            >
                                <CheckCheck className="w-4 h-4 mr-2" />
                                Mark All Read
                            </Button>
                        )}
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : notifications.length > 0 ? (
                        <div className="max-w-3xl mx-auto space-y-2">
                            {notifications.map((notification) => (
                                <div
                                    key={notification.id}
                                    onClick={() => handleNotificationClick(notification)}
                                    className={cn(
                                        "rounded-xl border p-4 cursor-pointer transition-all",
                                        isDark
                                            ? notification.isRead
                                                ? 'bg-[#232629] border-[#2d3136] hover:bg-[#2d3136]'
                                                : 'bg-[#2d3136] border-emerald-500/30 hover:bg-[#3d4148]'
                                            : notification.isRead
                                                ? 'bg-white border-gray-200 hover:bg-gray-50'
                                                : 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                                    )}
                                >
                                    <div className="flex items-start gap-4">
                                        {/* Icon */}
                                        <div className={cn(
                                            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                                            getNotificationColor(notification.type)
                                        )}>
                                            {getNotificationIcon(notification.type)}
                                        </div>

                                        {/* Content */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <p className={cn(
                                                        "font-medium",
                                                        isDark ? 'text-white' : 'text-gray-900',
                                                        !notification.isRead && 'font-semibold'
                                                    )}>
                                                        {notification.title}
                                                    </p>
                                                    <p className={`text-sm mt-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                                        {notification.message}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className={`text-xs flex items-center gap-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        <Clock className="w-3 h-3" />
                                                        {formatTime(notification.createdAt)}
                                                    </span>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDelete(notification.id);
                                                        }}
                                                        className={cn(
                                                            "p-1 rounded-lg transition-colors",
                                                            isDark ? 'hover:bg-red-500/20' : 'hover:bg-red-100'
                                                        )}
                                                    >
                                                        <Trash2 className="w-4 h-4 text-red-500" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Unread indicator */}
                                        {!notification.isRead && (
                                            <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-2" />
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className={cn(
                                "w-20 h-20 rounded-2xl flex items-center justify-center mb-4",
                                isDark ? 'bg-[#232629]' : 'bg-gray-100'
                            )}>
                                <Bell className={`w-10 h-10 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            </div>
                            <p className={`font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                No notifications
                            </p>
                            <p className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                You're all caught up!
                            </p>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
