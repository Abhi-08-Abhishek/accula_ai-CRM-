"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import {
    Bell,
    Settings,
    Trash2,
    CheckCheck,
    Filter,
    Megaphone,
    Send,
    Bot
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchNotifications,
    fetchPreferences,
    markAllAsRead,
    markAsRead,
    deleteNotification,
    updatePreference,
} from '@/store/slices/notificationSlice';
import type { NotificationType } from '@/store/slices/notificationSlice';
import NotificationItem from '@/components/notifications/NotificationItem';
import { AutonomousAgentSettings } from '@/components/reminder/AutonomousAgentSettings';
import { cn } from '@/lib/utils';
import { notificationApi } from '@/lib/api-client';
import { toast } from 'sonner';

// Available notification types for settings
const notificationTypes: { type: NotificationType; label: string }[] = [
    { type: 'INVOICE_CREATED', label: 'Invoice Created' },
    { type: 'INVOICE_PAID', label: 'Invoice Paid' },
    { type: 'INVOICE_OVERDUE', label: 'Invoice Overdue' },
    { type: 'INVOICE_REMINDER_SENT', label: 'Reminder Sent' },
    { type: 'PAYMENT_RECEIVED', label: 'Payment Received' },
    { type: 'PAYMENT_FAILED', label: 'Payment Failed' },
    { type: 'CUSTOMER_ADDED', label: 'Customer Added' },
    { type: 'TEAM_MEMBER_ADDED', label: 'Team Member Added' },
    { type: 'TEAM_MEMBER_REMOVED', label: 'Team Member Removed' },
    { type: 'SYSTEM_ALERT', label: 'System Alert' },
    { type: 'SUBSCRIPTION_EXPIRING', label: 'Subscription Expiring' },
    { type: 'DAILY_DIGEST_READY', label: 'Daily Digest' },
    { type: 'APPROVAL_REMINDER', label: 'Approval Reminders' },
    { type: 'BUSINESS_ANOMALY', label: 'Business Anomaly Alerts' },
];

export default function NotificationsPage() {
    const router = useRouter();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const dispatch = useAppDispatch();
    const { notifications, preferences, loading, preferencesLoading, unreadCount, pagination } =
        useAppSelector((state) => state.notifications);

    const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'settings' | 'broadcast' | 'agents'>('all');
    const [filterType, setFilterType] = useState<NotificationType | 'all'>('all');

    // Broadcast form state
    const [broadcastForm, setBroadcastForm] = useState({
        title: '',
        message: '',
        priority: 'NORMAL',
        targetType: 'ALL' as 'ALL' | 'USERS' | 'EMPLOYEES',
        sendWhatsApp: false
    });
    const [broadcasting, setBroadcasting] = useState(false);

    const handleBroadcast = async () => {
        if (!broadcastForm.title || !broadcastForm.message) {
            toast.error('Title and message are required');
            return;
        }
        setBroadcasting(true);
        try {
            await notificationApi.broadcast(broadcastForm);
            toast.success('Broadcast sent successfully!');
            setBroadcastForm({ title: '', message: '', priority: 'NORMAL', targetType: 'ALL', sendWhatsApp: false });
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to send broadcast');
        } finally {
            setBroadcasting(false);
        }
    };

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            dispatch(fetchNotifications({ limit: 50 }));
            dispatch(fetchPreferences());
        }
    }, [dispatch, user, employee, activeCompany]);

    const handleMarkAllRead = async () => {
        await dispatch(markAllAsRead());
    };

    const handleNotificationClick = async (notification: any) => {
        if (!notification.isRead) {
            await dispatch(markAsRead(notification.id));
        }
        if (notification.actionUrl) {
            router.push(notification.actionUrl);
        }
    };

    const handleDelete = async (e: React.MouseEvent, notificationId: string) => {
        e.stopPropagation();
        await dispatch(deleteNotification(notificationId));
    };

    const handlePreferenceToggle = async (type: NotificationType, field: 'inAppEnabled' | 'emailEnabled' | 'whatsappEnabled') => {
        const currentPref = preferences.find((p) => p.notificationType === type);
        await dispatch(updatePreference({
            notificationType: type,
            inAppEnabled: field === 'inAppEnabled' ? !currentPref?.inAppEnabled : currentPref?.inAppEnabled ?? true,
            emailEnabled: field === 'emailEnabled' ? !currentPref?.emailEnabled : currentPref?.emailEnabled ?? true,
            whatsappEnabled: field === 'whatsappEnabled' ? !currentPref?.whatsappEnabled : currentPref?.whatsappEnabled ?? true,
        }));
    };

    const filteredNotifications = notifications.filter((n) => {
        if (activeTab === 'unread' && n.isRead) return false;
        if (filterType !== 'all' && n.type !== filterType) return false;
        return true;
    });

    const getPreference = (type: NotificationType) => {
        return preferences.find((p) => p.notificationType === type) || {
            inAppEnabled: true,
            emailEnabled: true,
            pushEnabled: false,
            whatsappEnabled: true,
        };
    };

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={cn(
                    "h-14 px-6 flex items-center justify-between border-b",
                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                )}>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <Bell className="h-5 w-5 text-blue-600" />
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Notifications</h1>
                        </div>
                        {unreadCount > 0 && (
                            <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full">
                                {unreadCount} unread
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        {activeTab !== 'settings' && activeTab !== 'broadcast' && unreadCount > 0 && (
                            <button
                                onClick={handleMarkAllRead}
                                className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                            >
                                <CheckCheck className="h-4 w-4" />
                                Mark all read
                            </button>
                        )}
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto">
                        {/* Tabs */}
                        <div className={cn(
                            "flex gap-1 mb-6 p-1 rounded-lg",
                            isDark ? 'bg-[#232629]' : 'bg-gray-100'
                        )}>
                            {[
                                { id: 'all', label: 'All' },
                                { id: 'unread', label: 'Unread' },
                                { id: 'settings', label: 'Settings' },
                                { id: 'broadcast', label: 'Broadcast' },
                                { id: 'agents', label: 'Autonomous Agents' },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id as any)}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors",
                                        activeTab === tab.id
                                            ? isDark ? 'bg-[#1a1d21] text-white shadow-sm' : 'bg-white text-gray-900 shadow-sm'
                                            : isDark ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-900'
                                    )}
                                >
                                    {tab.id === 'broadcast' && <Megaphone className="h-4 w-4" />}
                                    {tab.id === 'agents' && <Bot className="h-4 w-4" />}
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Content */}
                        {activeTab === 'settings' ? (
                            // Settings View
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <div className={cn(
                                    "px-6 py-4 border-b",
                                    isDark ? 'border-[#2d3136]' : 'border-gray-100'
                                )}>
                                    <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Notification Preferences</h2>
                                    <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                        Choose which notifications you want to receive
                                    </p>
                                </div>

                                {preferencesLoading ? (
                                    <div className="flex items-center justify-center py-12">
                                        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                        {notificationTypes.map(({ type, label }) => {
                                            const pref = getPreference(type);
                                            return (
                                                <div key={type} className="flex items-center justify-between px-6 py-4">
                                                    <span className="text-sm font-medium text-gray-900 dark:text-white">{label}</span>
                                                    <div className="flex items-center gap-4">
                                                        {/* In-App Toggle */}
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <span className="text-xs text-gray-500">In-App</span>
                                                            <button
                                                                onClick={() => handlePreferenceToggle(type, 'inAppEnabled')}
                                                                className={cn(
                                                                    "w-10 h-5 rounded-full transition-colors relative",
                                                                    pref.inAppEnabled ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
                                                                )}
                                                            >
                                                                <span className={cn(
                                                                    "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform",
                                                                    pref.inAppEnabled ? "left-5" : "left-0.5"
                                                                )} />
                                                            </button>
                                                        </label>

                                                        {/* Email Toggle */}
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <span className="text-xs text-gray-500">Email</span>
                                                            <button
                                                                onClick={() => handlePreferenceToggle(type, 'emailEnabled')}
                                                                className={cn(
                                                                    "w-10 h-5 rounded-full transition-colors relative",
                                                                    pref.emailEnabled ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
                                                                )}
                                                            >
                                                                <span className={cn(
                                                                    "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform",
                                                                    pref.emailEnabled ? "left-5" : "left-0.5"
                                                                )} />
                                                            </button>
                                                        </label>

                                                        {/* WhatsApp Toggle */}
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <span className="text-xs text-emerald-500 font-medium">WhatsApp AI</span>
                                                            <button
                                                                onClick={() => handlePreferenceToggle(type, 'whatsappEnabled')}
                                                                className={cn(
                                                                    "w-10 h-5 rounded-full transition-colors relative",
                                                                    pref.whatsappEnabled ? "bg-emerald-600" : "bg-gray-300 dark:bg-gray-600"
                                                                )}
                                                            >
                                                                <span className={cn(
                                                                    "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform",
                                                                    pref.whatsappEnabled ? "left-5" : "left-0.5"
                                                                )} />
                                                            </button>
                                                        </label>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ) : activeTab === 'broadcast' ? (
                            // Broadcast View
                            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800">
                                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                                        <Megaphone className="h-5 w-5 text-blue-600" />
                                        Broadcast Notification
                                    </h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                        Send a notification to all users or employees in your company
                                    </p>
                                </div>

                                <div className="p-6 space-y-4">
                                    {/* Title */}
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Title *
                                        </label>
                                        <input
                                            type="text"
                                            value={broadcastForm.title}
                                            onChange={(e) => setBroadcastForm(prev => ({ ...prev, title: e.target.value }))}
                                            placeholder="Enter notification title"
                                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                        />
                                    </div>

                                    {/* Message */}
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Message *
                                        </label>
                                        <textarea
                                            value={broadcastForm.message}
                                            onChange={(e) => setBroadcastForm(prev => ({ ...prev, message: e.target.value }))}
                                            placeholder="Enter notification message..."
                                            rows={4}
                                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white resize-none"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        {/* Priority */}
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Priority
                                            </label>
                                            <select
                                                value={broadcastForm.priority}
                                                onChange={(e) => setBroadcastForm(prev => ({ ...prev, priority: e.target.value }))}
                                                className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                            >
                                                <option value="LOW">Low</option>
                                                <option value="NORMAL">Normal</option>
                                                <option value="HIGH">High</option>
                                                <option value="URGENT">Urgent</option>
                                            </select>
                                        </div>

                                        {/* Target */}
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Send To
                                            </label>
                                            <select
                                                value={broadcastForm.targetType}
                                                onChange={(e) => setBroadcastForm(prev => ({ ...prev, targetType: e.target.value as any }))}
                                                className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                            >
                                                <option value="ALL">All (Users + Employees)</option>
                                                <option value="USERS">Users Only</option>
                                                <option value="EMPLOYEES">Employees Only</option>
                                                <option value="VENDORS">Vendors Only</option>
                                                <option value="CUSTOMERS">Customers Only</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* WhatsApp Toggle */}
                                    <div className="flex items-center justify-between p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 rounded-full bg-emerald-500/10 text-emerald-600">
                                                <Bot className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-emerald-800 dark:text-emerald-400">Deliver via WhatsApp AI</p>
                                                <p className="text-[10px] text-emerald-600/70 font-medium">Reach recipients directly on WhatsApp</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => setBroadcastForm(prev => ({ ...prev, sendWhatsApp: !prev.sendWhatsApp }))}
                                            className={cn(
                                                "w-10 h-5 rounded-full transition-colors relative",
                                                broadcastForm.sendWhatsApp ? "bg-emerald-600" : "bg-gray-300 dark:bg-gray-600"
                                            )}
                                        >
                                            <span className={cn(
                                                "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform",
                                                broadcastForm.sendWhatsApp ? "left-5" : "left-0.5"
                                            )} />
                                        </button>
                                    </div>

                                    {/* Submit Button */}
                                    <button
                                        onClick={handleBroadcast}
                                        disabled={broadcasting || !broadcastForm.title || !broadcastForm.message}
                                        className={cn(
                                            "w-full flex items-center justify-center gap-2 py-3 rounded-lg font-medium transition-colors",
                                            broadcasting || !broadcastForm.title || !broadcastForm.message
                                                ? "bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-not-allowed"
                                                : "bg-blue-600 hover:bg-blue-700 text-white"
                                        )}
                                    >
                                        {broadcasting ? (
                                            <>
                                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                Sending...
                                            </>
                                        ) : (
                                            <>
                                                <Send className="h-4 w-4" />
                                                Send Broadcast
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        ) : activeTab === 'agents' ? (
                            // Autonomous Agents View
                            <AutonomousAgentSettings />
                        ) : (
                            // Notifications List View
                            <>
                                {/* Filter */}
                                <div className="flex items-center gap-2 mb-4">
                                    <Filter className="h-4 w-4 text-gray-500" />
                                    <select
                                        value={filterType}
                                        onChange={(e) => setFilterType(e.target.value as any)}
                                        className="text-sm border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                                    >
                                        <option value="all">All types</option>
                                        {notificationTypes.map(({ type, label }) => (
                                            <option key={type} value={type}>{label}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Notifications List */}
                                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                                    {loading ? (
                                        <div className="flex items-center justify-center py-12">
                                            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                        </div>
                                    ) : filteredNotifications.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                                            <div className="w-16 h-16 mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                                                <Bell className="h-8 w-8 text-gray-400" />
                                            </div>
                                            <p className="text-gray-600 dark:text-gray-400 font-medium">
                                                {activeTab === 'unread' ? 'All caught up!' : 'No notifications yet'}
                                            </p>
                                            <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
                                                {activeTab === 'unread'
                                                    ? 'You have no unread notifications'
                                                    : "We'll notify you when something important happens"}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                            {filteredNotifications.map((notification) => (
                                                <NotificationItem
                                                    key={notification.id}
                                                    notification={notification}
                                                    onClick={() => handleNotificationClick(notification)}
                                                    onDelete={(e) => handleDelete(e, notification.id)}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}
