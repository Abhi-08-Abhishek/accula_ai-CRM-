"use client";

import { useEffect, useState } from 'react';
import { Sidebar } from '@/components/sidebar';
import { useTheme } from '@/contexts/theme-context';
import { useAuth } from '@/contexts/auth-context';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchPreferences,
    updatePreference,
    sendTestNotification,
    NotificationType,
    NotificationCategory,
} from '@/store/slices/notificationSlice';
import {
    Bell,
    Mail,
    Smartphone,
    MessageSquare,
    Check,
    X,
    Clock,
    Globe,
    Save,
    TestTube,
    Loader2,
    ChevronDown,
    ChevronRight,
    Shield,
    CreditCard,
    Users,
    FileText,
    Zap,
    AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { motion, AnimatePresence } from 'framer-motion';

// Notification categories and their types
const NOTIFICATION_CONFIG: {
    category: NotificationCategory;
    label: string;
    icon: any;
    types: { type: NotificationType; label: string; description: string }[];
}[] = [
        {
            category: 'BILLING',
            label: 'Billing & Invoices',
            icon: FileText,
            types: [
                { type: 'INVOICE_CREATED', label: 'Invoice Created', description: 'When a new invoice is created' },
                { type: 'INVOICE_PAID', label: 'Invoice Paid', description: 'When an invoice is paid in full' },
                { type: 'INVOICE_OVERDUE', label: 'Invoice Overdue', description: 'When an invoice becomes overdue' },
                { type: 'INVOICE_REMINDER_SENT', label: 'Reminder Sent', description: 'When a payment reminder is sent' },
            ],
        },
        {
            category: 'PAYMENTS',
            label: 'Payments',
            icon: CreditCard,
            types: [
                { type: 'PAYMENT_RECEIVED', label: 'Payment Received', description: 'When a payment is received' },
                { type: 'PAYMENT_FAILED', label: 'Payment Failed', description: 'When a payment fails' },
            ],
        },
        {
            category: 'CUSTOMERS',
            label: 'Customers',
            icon: Users,
            types: [
                { type: 'CUSTOMER_ADDED', label: 'Customer Added', description: 'When a new customer is added' },
            ],
        },
        {
            category: 'VENDORS',
            label: 'Vendors',
            icon: Users,
            types: [
                { type: 'VENDOR_PO_ACCEPTED', label: 'PO Accepted', description: 'When a vendor accepts a purchase order' },
                { type: 'VENDOR_PO_DECLINED', label: 'PO Declined', description: 'When a vendor declines a purchase order' },
            ],
        },
        {
            category: 'TEAM',
            label: 'Team',
            icon: Users,
            types: [
                { type: 'TEAM_MEMBER_ADDED', label: 'Member Added', description: 'When you are added to a team' },
                { type: 'TEAM_MEMBER_REMOVED', label: 'Member Removed', description: 'When you are removed from a team' },
            ],
        },
        {
            category: 'SECURITY',
            label: 'Security',
            icon: Shield,
            types: [
                { type: 'SECURITY_LOGIN_NEW_DEVICE', label: 'New Device Login', description: 'When login from new device detected' },
                { type: 'SECURITY_PASSWORD_CHANGED', label: 'Password Changed', description: 'When your password is changed' },
                { type: 'SECURITY_2FA_ENABLED', label: '2FA Enabled', description: 'When two-factor auth is enabled' },
            ],
        },
        {
            category: 'SUBSCRIPTION',
            label: 'Subscription',
            icon: Zap,
            types: [
                { type: 'SUBSCRIPTION_EXPIRING', label: 'Expiring Soon', description: 'When subscription is about to expire' },
                { type: 'SUBSCRIPTION_RENEWED', label: 'Renewed', description: 'When subscription is renewed' },
            ],
        },
        {
            category: 'SYSTEM',
            label: 'System',
            icon: Bell,
            types: [
                { type: 'SYSTEM_ALERT', label: 'System Alerts', description: 'Important system notifications' },
                { type: 'DAILY_DIGEST_READY', label: 'Daily Digest', description: 'When daily digest is ready' },
            ],
        },
    ];

export default function NotificationPreferencesPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();
    const dispatch = useAppDispatch();
    const { preferences, preferencesLoading } = useAppSelector((state) => state.notifications);
    const [expandedCategories, setExpandedCategories] = useState<string[]>(['BILLING', 'PAYMENTS']);
    const [testLoading, setTestLoading] = useState(false);

    useEffect(() => {
        dispatch(fetchPreferences());
    }, [dispatch]);

    const getPreference = (type: NotificationType) => {
        return preferences.find((p) => p.notificationType === type) || {
            inAppEnabled: true,
            emailEnabled: true,
            pushEnabled: false,
            smsEnabled: false,
        };
    };

    const toggleChannel = async (type: NotificationType, channel: 'inApp' | 'email' | 'push' | 'sms') => {
        const current = getPreference(type);
        const channelKey = `${channel}Enabled` as const;

        await dispatch(updatePreference({
            notificationType: type,
            inAppEnabled: channel === 'inApp' ? !current.inAppEnabled : current.inAppEnabled,
            emailEnabled: channel === 'email' ? !current.emailEnabled : current.emailEnabled,
            pushEnabled: channel === 'push' ? !current.pushEnabled : current.pushEnabled,
            smsEnabled: channel === 'sms' ? !current.smsEnabled : current.smsEnabled,
        }));

        toast({
            title: 'Preference Updated',
            description: 'Your notification preference has been saved.',
        });
    };

    const toggleCategory = (category: string) => {
        setExpandedCategories((prev) =>
            prev.includes(category)
                ? prev.filter((c) => c !== category)
                : [...prev, category]
        );
    };

    const handleTestNotification = async () => {
        setTestLoading(true);
        try {
            await dispatch(sendTestNotification()).unwrap();
            toast({
                title: 'Test Notification Sent',
                description: 'Check your notification bell to see the test notification.',
            });
        } catch (error) {
            toast({
                title: 'Error',
                description: 'Failed to send test notification.',
                variant: 'destructive',
            });
        } finally {
            setTestLoading(false);
        }
    };

    const ChannelToggle = ({
        enabled,
        icon: Icon,
        label,
        onClick,
    }: {
        enabled: boolean;
        icon: any;
        label: string;
        onClick: () => void;
    }) => (
        <button
            onClick={onClick}
            className={cn(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all",
                enabled
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    : "bg-gray-100 text-gray-400 dark:bg-[#2d3136] dark:text-gray-500"
            )}
            title={`${enabled ? 'Disable' : 'Enable'} ${label}`}
        >
            <Icon className="w-3.5 h-3.5" />
            {enabled ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
        </button>
    );

    return (
        <div className={cn("flex h-screen", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
            <Sidebar />

            <main className="flex-1 overflow-hidden flex flex-col">
                {/* Header */}
                <header className={cn(
                    "h-14 px-6 flex items-center justify-between border-b shrink-0",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                )}>
                    <div className="flex items-center gap-3">
                        <Bell className={cn("w-5 h-5", isDark ? "text-gray-400" : "text-gray-500")} />
                        <h1 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                            Notification Preferences
                        </h1>
                    </div>
                    <Button
                        onClick={handleTestNotification}
                        disabled={testLoading}
                        variant="outline"
                        size="sm"
                        className="gap-2"
                    >
                        {testLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <TestTube className="w-4 h-4" />
                        )}
                        Send Test Notification
                    </Button>
                </header>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto space-y-6">
                        {/* Info Card */}
                        <div className={cn(
                            "p-4 rounded-lg border",
                            isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                        )}>
                            <div className="flex items-start gap-3">
                                <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900/30">
                                    <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                </div>
                                <div>
                                    <h2 className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                                        Manage Your Notifications
                                    </h2>
                                    <p className={cn("text-sm mt-1", isDark ? "text-gray-400" : "text-gray-500")}>
                                        Choose how you want to receive notifications for different events.
                                        Toggle channels on or off for each notification type.
                                    </p>
                                </div>
                            </div>

                            {/* Channel Legend */}
                            <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200 dark:border-[#2d3136]">
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <Bell className="w-4 h-4" />
                                    <span>In-App</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <Mail className="w-4 h-4" />
                                    <span>Email</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <Smartphone className="w-4 h-4" />
                                    <span>Push</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <MessageSquare className="w-4 h-4" />
                                    <span>SMS</span>
                                </div>
                            </div>
                        </div>

                        {/* Loading State */}
                        {preferencesLoading && preferences.length === 0 ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                            </div>
                        ) : (
                            /* Categories */
                            <div className="space-y-4">
                                {NOTIFICATION_CONFIG.map((category) => {
                                    const isExpanded = expandedCategories.includes(category.category);
                                    const CategoryIcon = category.icon;

                                    return (
                                        <motion.div
                                            key={category.category}
                                            className={cn(
                                                "rounded-lg border overflow-hidden",
                                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                                            )}
                                        >
                                            {/* Category Header */}
                                            <button
                                                onClick={() => toggleCategory(category.category)}
                                                className={cn(
                                                    "w-full flex items-center justify-between p-4 transition-colors",
                                                    isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50"
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className={cn(
                                                        "p-2 rounded-lg",
                                                        isDark ? "bg-[#2d3136]" : "bg-gray-100"
                                                    )}>
                                                        <CategoryIcon className={cn(
                                                            "w-5 h-5",
                                                            isDark ? "text-gray-400" : "text-gray-600"
                                                        )} />
                                                    </div>
                                                    <div className="text-left">
                                                        <h3 className={cn(
                                                            "font-medium",
                                                            isDark ? "text-white" : "text-gray-900"
                                                        )}>
                                                            {category.label}
                                                        </h3>
                                                        <p className={cn(
                                                            "text-xs",
                                                            isDark ? "text-gray-500" : "text-gray-400"
                                                        )}>
                                                            {category.types.length} notification types
                                                        </p>
                                                    </div>
                                                </div>
                                                {isExpanded ? (
                                                    <ChevronDown className={cn("w-5 h-5", isDark ? "text-gray-400" : "text-gray-500")} />
                                                ) : (
                                                    <ChevronRight className={cn("w-5 h-5", isDark ? "text-gray-400" : "text-gray-500")} />
                                                )}
                                            </button>

                                            {/* Category Types */}
                                            <AnimatePresence>
                                                {isExpanded && (
                                                    <motion.div
                                                        initial={{ height: 0 }}
                                                        animate={{ height: 'auto' }}
                                                        exit={{ height: 0 }}
                                                        className="overflow-hidden"
                                                    >
                                                        <div className={cn(
                                                            "border-t divide-y",
                                                            isDark ? "border-[#2d3136] divide-[#2d3136]" : "border-gray-200 divide-gray-100"
                                                        )}>
                                                            {category.types.map((notifType) => {
                                                                const pref = getPreference(notifType.type);

                                                                return (
                                                                    <div
                                                                        key={notifType.type}
                                                                        className={cn(
                                                                            "flex items-center justify-between p-4 pl-16",
                                                                            isDark ? "hover:bg-[#2d3136]/50" : "hover:bg-gray-50"
                                                                        )}
                                                                    >
                                                                        <div>
                                                                            <h4 className={cn(
                                                                                "text-sm font-medium",
                                                                                isDark ? "text-gray-200" : "text-gray-700"
                                                                            )}>
                                                                                {notifType.label}
                                                                            </h4>
                                                                            <p className={cn(
                                                                                "text-xs mt-0.5",
                                                                                isDark ? "text-gray-500" : "text-gray-400"
                                                                            )}>
                                                                                {notifType.description}
                                                                            </p>
                                                                        </div>

                                                                        <div className="flex items-center gap-2">
                                                                            <ChannelToggle
                                                                                enabled={pref.inAppEnabled}
                                                                                icon={Bell}
                                                                                label="In-App"
                                                                                onClick={() => toggleChannel(notifType.type, 'inApp')}
                                                                            />
                                                                            <ChannelToggle
                                                                                enabled={pref.emailEnabled}
                                                                                icon={Mail}
                                                                                label="Email"
                                                                                onClick={() => toggleChannel(notifType.type, 'email')}
                                                                            />
                                                                            <ChannelToggle
                                                                                enabled={pref.pushEnabled}
                                                                                icon={Smartphone}
                                                                                label="Push"
                                                                                onClick={() => toggleChannel(notifType.type, 'push')}
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
