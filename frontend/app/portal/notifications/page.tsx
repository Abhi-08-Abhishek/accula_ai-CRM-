'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    Bell, CheckCircle, Receipt, CreditCard, FileText, AlertCircle, Trash2, Loader2, BellOff
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    relatedType?: string;
    relatedId?: string;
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
        case 'EstimateSent':
            return FileText;
        case 'CreditNoteIssued':
            return FileText;
        default:
            return Bell;
    }
};

const getNotificationColor = (type: string, isDark: boolean) => {
    switch (type) {
        case 'InvoiceSent':
        case 'InvoiceReminder':
            return isDark ? 'text-blue-400 bg-blue-500/20' : 'text-blue-600 bg-blue-100';
        case 'PaymentReceived':
        case 'PaymentConfirmed':
            return isDark ? 'text-green-400 bg-green-500/20' : 'text-green-600 bg-green-100';
        case 'EstimateSent':
            return isDark ? 'text-purple-400 bg-purple-500/20' : 'text-purple-600 bg-purple-100';
        case 'CreditNoteIssued':
            return isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-600 bg-amber-100';
        default:
            return isDark ? 'text-gray-400 bg-gray-500/20' : 'text-gray-600 bg-gray-100';
    }
};

export default function PortalNotificationsPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [notifications, setNotifications] = useState<Notification[]>([]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchNotifications();
    }, [isAuthenticated]);

    const fetchNotifications = async () => {
        try {
            const res = await portalDataApi.getNotifications();
            setNotifications(res.data.data?.notifications || []);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load notifications', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleMarkAsRead = async (id: string) => {
        try {
            await portalDataApi.markAsRead(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to mark as read', variant: 'destructive' });
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            await portalDataApi.markAllAsRead();
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
            toast({ title: 'Success', description: 'All notifications marked as read' });
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to mark all as read', variant: 'destructive' });
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await portalDataApi.deleteNotification(id);
            setNotifications(prev => prev.filter(n => n.id !== id));
            toast({ title: 'Success', description: 'Notification deleted' });
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to delete notification', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) => {
        const d = new Date(date);
        const now = new Date();
        const diff = now.getTime() - d.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    };

    const unreadCount = notifications.filter(n => !n.isRead).length;

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }
    if (!isAuthenticated) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Notifications</h1>
                        {unreadCount > 0 && (
                            <span className="px-2 py-0.5 text-xs font-medium bg-blue-600 text-white rounded-full">
                                {unreadCount} new
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        {unreadCount > 0 && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleMarkAllAsRead}
                                className={isDark ? 'border-[#3d4148] hover:bg-[#3d4148]' : ''}
                            >
                                <CheckCircle className="w-4 h-4 mr-1" />
                                Mark All Read
                            </Button>
                        )}
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-3xl mx-auto">
                        {loading ? (
                            <div className="flex justify-center py-12">
                                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className={cn(
                                "p-12 rounded-xl border text-center",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <BellOff className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No notifications yet</p>
                                <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    You'll be notified when there are updates to your invoices or payments.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {notifications.map((notification) => {
                                    const Icon = getNotificationIcon(notification.type);
                                    const colorClass = getNotificationColor(notification.type, isDark);
                                    return (
                                        <div
                                            key={notification.id}
                                            className={cn(
                                                "p-4 rounded-xl border flex items-start gap-4 transition-all",
                                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200',
                                                !notification.isRead && (isDark ? 'border-l-2 border-l-blue-500' : 'border-l-2 border-l-blue-600')
                                            )}
                                        >
                                            <div className={cn("p-2.5 rounded-lg", colorClass)}>
                                                <Icon className="w-5 h-5" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <h3 className={cn(
                                                            "font-medium",
                                                            isDark ? 'text-white' : 'text-gray-900',
                                                            !notification.isRead && 'font-semibold'
                                                        )}>
                                                            {notification.title}
                                                        </h3>
                                                        <p className={`text-sm mt-0.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                            {notification.message}
                                                        </p>
                                                    </div>
                                                    <span className={`text-xs whitespace-nowrap ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        {formatDate(notification.createdAt)}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 mt-3">
                                                    {!notification.isRead && (
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => handleMarkAsRead(notification.id)}
                                                            className={cn(
                                                                "h-7 text-xs",
                                                                isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'
                                                            )}
                                                        >
                                                            <CheckCircle className="w-3 h-3 mr-1" />
                                                            Mark Read
                                                        </Button>
                                                    )}
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleDelete(notification.id)}
                                                        className={cn(
                                                            "h-7 text-xs",
                                                            isDark ? 'text-red-400 hover:text-red-300' : 'text-red-500 hover:text-red-600'
                                                        )}
                                                    >
                                                        <Trash2 className="w-3 h-3 mr-1" />
                                                        Delete
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
