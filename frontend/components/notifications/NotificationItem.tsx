"use client";

import { formatDistanceToNow } from 'date-fns';
import {
    FileText,
    CreditCard,
    UserPlus,
    Users,
    AlertCircle,
    Calendar,
    Bell,
    Trash2,
    Check,
    Phone,
    Shield,
    Zap,
    Package,
    AlertTriangle,
    Archive,
    ExternalLink,
    Brain,
    ClipboardList,
} from 'lucide-react';
import type { Notification, NotificationType, NotificationPriority } from '@/store/slices/notificationSlice';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface NotificationItemProps {
    notification: Notification;
    onClick: () => void;
    onDelete: (e: React.MouseEvent) => void;
    onArchive?: (e: React.MouseEvent) => void;
}

// Icon mapping for notification types
const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
        // Invoice
        case 'INVOICE_CREATED':
        case 'INVOICE_SENT':
        case 'INVOICE_VIEWED':
            return { icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' };
        case 'INVOICE_PAID':
        case 'INVOICE_PARTIAL_PAYMENT':
            return { icon: Check, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' };
        case 'INVOICE_OVERDUE':
        case 'INVOICE_CANCELLED':
            return { icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' };
        case 'INVOICE_REMINDER_SENT':
            return { icon: Phone, color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20' };
        // Payment
        case 'PAYMENT_RECEIVED':
            return { icon: CreditCard, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' };
        case 'PAYMENT_FAILED':
        case 'PAYMENT_RETRY_SCHEDULED':
            return { icon: CreditCard, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' };
        case 'PAYMENT_REFUNDED':
            return { icon: CreditCard, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' };
        // Customer
        case 'CUSTOMER_ADDED':
        case 'CUSTOMER_UPDATED':
        case 'CUSTOMER_PORTAL_ACCESS':
            return { icon: UserPlus, color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20' };
        // Vendor
        case 'VENDOR_ADDED':
        case 'VENDOR_PO_SENT':
            return { icon: Package, color: 'text-cyan-600', bg: 'bg-cyan-50 dark:bg-cyan-900/20' };
        case 'VENDOR_PO_ACCEPTED':
            return { icon: Check, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' };
        case 'VENDOR_PO_DECLINED':
        case 'VENDOR_BILL_RECEIVED':
            return { icon: Package, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' };
        // Team
        case 'TEAM_MEMBER_ADDED':
        case 'TEAM_MEMBER_REMOVED':
        case 'TEAM_ROLE_CHANGED':
        case 'TEAM_PERMISSION_UPDATED':
            return { icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-900/20' };
        // Security
        case 'SECURITY_LOGIN_NEW_DEVICE':
        case 'SECURITY_PASSWORD_CHANGED':
        case 'SECURITY_2FA_ENABLED':
        case 'SECURITY_2FA_DISABLED':
        case 'SECURITY_API_KEY_CREATED':
            return { icon: Shield, color: 'text-rose-600', bg: 'bg-rose-50 dark:bg-rose-900/20' };
        // Subscription
        case 'SUBSCRIPTION_CREATED':
        case 'SUBSCRIPTION_RENEWED':
        case 'SUBSCRIPTION_UPGRADED':
        case 'SUBSCRIPTION_DOWNGRADED':
            return { icon: Zap, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20' };
        case 'SUBSCRIPTION_EXPIRING':
        case 'SUBSCRIPTION_EXPIRED':
        case 'SUBSCRIPTION_CANCELLED':
            return { icon: Zap, color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20' };
        // Reports
        case 'DAILY_DIGEST_READY':
        case 'WEEKLY_REPORT_READY':
        case 'MONTHLY_REPORT_READY':
            return { icon: Calendar, color: 'text-teal-600', bg: 'bg-teal-50 dark:bg-teal-900/20' };
        case 'CASH_FLOW_ALERT':
        case 'BUDGET_WARNING':
        case 'BUDGET_EXCEEDED':
            return { icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' };
        // System
        case 'SYSTEM_ALERT':
        case 'SYSTEM_MAINTENANCE':
        case 'SYSTEM_UPDATE':
            return { icon: AlertCircle, color: 'text-yellow-600', bg: 'bg-yellow-50 dark:bg-yellow-900/20' };
        case 'WELCOME_MESSAGE':
        case 'ONBOARDING_STEP':
            return { icon: Bell, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' };
        // Proactive AI
        case 'APPROVAL_REMINDER':
        case 'APPROVAL_SUMMARY_REMINDER':
            return { icon: ClipboardList, color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-900/20' };
        case 'BUSINESS_ANOMALY':
            return { icon: Brain, color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20' };
        default:
            return { icon: Bell, color: 'text-gray-600', bg: 'bg-gray-50 dark:bg-gray-800' };
    }
};

// Priority badge colors
const getPriorityStyles = (priority: NotificationPriority) => {
    switch (priority) {
        case 'URGENT':
            return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
        case 'HIGH':
            return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400';
        case 'NORMAL':
            return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
        case 'LOW':
            return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400';
        default:
            return '';
    }
};

export default function NotificationItem({ notification, onClick, onDelete, onArchive }: NotificationItemProps) {
    const { icon: Icon, color, bg } = getNotificationIcon(notification.type);
    const timeAgo = formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true });
    const showPriorityBadge = notification.priority === 'HIGH' || notification.priority === 'URGENT';

    return (
        <div
            onClick={onClick}
            className={cn(
                "group relative flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors",
                "hover:bg-gray-50 dark:hover:bg-[#252830]",
                !notification.isRead && "bg-blue-50/50 dark:bg-blue-900/5"
            )}
        >
            {/* Icon */}
            <div className={cn(
                "flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center mt-0.5",
                bg
            )}>
                {notification.imageUrl ? (
                    <img src={notification.imageUrl} alt="" className="w-full h-full rounded-full object-cover" />
                ) : (
                    <Icon className={cn("h-4 w-4", color)} />
                )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <p className={cn(
                                "text-[13px] text-gray-900 dark:text-white leading-tight",
                                !notification.isRead && "font-medium"
                            )}>
                                {notification.title}
                            </p>
                            {showPriorityBadge && (
                                <span className={cn(
                                    "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium",
                                    getPriorityStyles(notification.priority)
                                )}>
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    {notification.priority}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">
                            {notification.message}
                        </p>

                        {/* Action Link */}
                        {notification.actionUrl && notification.actionLabel && (
                            <Link
                                href={notification.actionUrl}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 mt-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                            >
                                {notification.actionLabel}
                                <ExternalLink className="w-3 h-3" />
                            </Link>
                        )}

                        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 flex items-center gap-2">
                            {timeAgo}
                            {notification.whatsappDelivered && (
                                <span className="flex items-center gap-0.5 text-emerald-500 font-medium">
                                    <Phone className="w-2.5 h-2.5" />
                                    WhatsApp Sent
                                </span>
                            )}
                        </p>
                    </div>

                    {/* Unread dot */}
                    {!notification.isRead && (
                        <span className="flex-shrink-0 w-2 h-2 mt-1.5 rounded-full bg-blue-600" />
                    )}
                </div>
            </div>

            {/* Action buttons - shows on hover */}
            <div className={cn(
                "absolute right-2 top-2 flex items-center gap-1",
                "opacity-0 group-hover:opacity-100 transition-opacity"
            )}>
                {onArchive && (
                    <button
                        onClick={onArchive}
                        className="p-1.5 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                        aria-label="Archive notification"
                    >
                        <Archive className="h-3.5 w-3.5" />
                    </button>
                )}
                <button
                    onClick={onDelete}
                    className="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    aria-label="Delete notification"
                >
                    <Trash2 className="h-3.5 w-3.5" />
                </button>
            </div>
        </div>
    );
}

