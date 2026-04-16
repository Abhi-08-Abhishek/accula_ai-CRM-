// src/store/slices/notificationSlice.ts
// Enhanced Notification Slice for Multi-Tenant SaaS
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api from '@/lib/api';

// ============================================================
// TYPES
// ============================================================

export type NotificationType =
    // Invoice
    | 'INVOICE_CREATED'
    | 'INVOICE_SENT'
    | 'INVOICE_VIEWED'
    | 'INVOICE_PAID'
    | 'INVOICE_PARTIAL_PAYMENT'
    | 'INVOICE_OVERDUE'
    | 'INVOICE_REMINDER_SENT'
    | 'INVOICE_CANCELLED'
    // Payment
    | 'PAYMENT_RECEIVED'
    | 'PAYMENT_FAILED'
    | 'PAYMENT_REFUNDED'
    | 'PAYMENT_RETRY_SCHEDULED'
    // Customer
    | 'CUSTOMER_ADDED'
    | 'CUSTOMER_UPDATED'
    | 'CUSTOMER_PORTAL_ACCESS'
    // Vendor
    | 'VENDOR_ADDED'
    | 'VENDOR_PO_SENT'
    | 'VENDOR_PO_ACCEPTED'
    | 'VENDOR_PO_DECLINED'
    | 'VENDOR_BILL_RECEIVED'
    // Team
    | 'TEAM_MEMBER_ADDED'
    | 'TEAM_MEMBER_REMOVED'
    | 'TEAM_ROLE_CHANGED'
    | 'TEAM_PERMISSION_UPDATED'
    // Document
    | 'DOCUMENT_EXPIRING'
    | 'DOCUMENT_EXPIRED'
    | 'DOCUMENT_UPLOADED'
    // Security
    | 'SECURITY_LOGIN_NEW_DEVICE'
    | 'SECURITY_PASSWORD_CHANGED'
    | 'SECURITY_2FA_ENABLED'
    | 'SECURITY_2FA_DISABLED'
    | 'SECURITY_API_KEY_CREATED'
    // Subscription
    | 'SUBSCRIPTION_CREATED'
    | 'SUBSCRIPTION_RENEWED'
    | 'SUBSCRIPTION_EXPIRING'
    | 'SUBSCRIPTION_EXPIRED'
    | 'SUBSCRIPTION_CANCELLED'
    | 'SUBSCRIPTION_UPGRADED'
    | 'SUBSCRIPTION_DOWNGRADED'
    // Reports
    | 'DAILY_DIGEST_READY'
    | 'WEEKLY_REPORT_READY'
    | 'MONTHLY_REPORT_READY'
    | 'CASH_FLOW_ALERT'
    | 'BUDGET_WARNING'
    | 'BUDGET_EXCEEDED'
    // System
    | 'SYSTEM_ALERT'
    | 'SYSTEM_MAINTENANCE'
    | 'SYSTEM_UPDATE'
    | 'WELCOME_MESSAGE'
    | 'ONBOARDING_STEP'
    | 'APPROVAL_REMINDER'
    | 'APPROVAL_SUMMARY_REMINDER'
    | 'BUSINESS_ANOMALY'
    | 'CUSTOM'
    | 'BROADCAST';

export type NotificationCategory =
    | 'GENERAL'
    | 'BILLING'
    | 'PAYMENTS'
    | 'CUSTOMERS'
    | 'VENDORS'
    | 'TEAM'
    | 'DOCUMENTS'
    | 'SECURITY'
    | 'SUBSCRIPTION'
    | 'REPORTS'
    | 'SYSTEM';

export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface Notification {
    id: string;
    companyId: string;
    userId?: string;
    employeeId?: string;
    targetType: string;
    type: NotificationType;
    category: NotificationCategory;
    priority: NotificationPriority;
    title: string;
    message: string;
    richContent?: string;
    data?: Record<string, any>;
    actionUrl?: string;
    actionLabel?: string;
    actions?: Array<{ label: string; url: string; style?: string }>;
    imageUrl?: string;
    iconType?: string;
    source?: string;
    referenceType?: string;
    referenceId?: string;
    isRead: boolean;
    readAt?: string;
    isArchived: boolean;
    archivedAt?: string;
    inAppDelivered: boolean;
    emailDelivered: boolean;
    pushDelivered: boolean;
    smsDelivered: boolean;
    whatsappDelivered: boolean;
    scheduledFor?: string;
    expiresAt?: string;
    createdAt: string;
    updatedAt: string;
}

export interface NotificationPreference {
    id: string;
    notificationType: NotificationType;
    category: NotificationCategory;
    inAppEnabled: boolean;
    emailEnabled: boolean;
    pushEnabled: boolean;
    smsEnabled: boolean;
    whatsappEnabled: boolean;
    emailDigest: 'INSTANT' | 'DAILY' | 'WEEKLY' | 'NEVER';
    quietHoursStart?: string;
    quietHoursEnd?: string;
    timezone: string;
}

export interface NotificationStats {
    total: number;
    unread: number;
    readRate: number;
    byCategory: Record<string, number>;
    topTypes: Array<{ type: string; _count: number }>;
}

interface NotificationState {
    notifications: Notification[];
    unreadCount: number;
    preferences: NotificationPreference[];
    stats: NotificationStats | null;
    loading: boolean;
    preferencesLoading: boolean;
    error: string | null;
    pagination: {
        page: number;
        limit: number;
        total: number;
        pages: number;
    };
    isConnected: boolean;
    categoryFilter: NotificationCategory | null;
}

const initialState: NotificationState = {
    notifications: [],
    unreadCount: 0,
    preferences: [],
    stats: null,
    loading: false,
    preferencesLoading: false,
    error: null,
    pagination: {
        page: 1,
        limit: 20,
        total: 0,
        pages: 0,
    },
    isConnected: false,
    categoryFilter: null,
};

// ============================================================
// ASYNC THUNKS
// ============================================================

export const fetchNotifications = createAsyncThunk(
    'notifications/fetchAll',
    async (
        params: {
            page?: number;
            limit?: number;
            unreadOnly?: boolean;
            category?: NotificationCategory | null;
            includeArchived?: boolean;
        } = {},
        { rejectWithValue }
    ) => {
        try {
            const { page = 1, limit = 20, unreadOnly = false, category = null, includeArchived = false } = params;
            const queryParams: Record<string, any> = { page, limit, unreadOnly, includeArchived };
            if (category) queryParams.category = category;

            const response = await api.get('/v1/notifications', { params: queryParams });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch notifications');
        }
    }
);

export const fetchUnreadCount = createAsyncThunk(
    'notifications/fetchUnreadCount',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/v1/notifications/unread-count');
            return response.data.data.count;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch unread count');
        }
    }
);

export const fetchNotificationStats = createAsyncThunk(
    'notifications/fetchStats',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/v1/notifications/stats');
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch stats');
        }
    }
);

export const markAsRead = createAsyncThunk(
    'notifications/markAsRead',
    async (notificationId: string, { rejectWithValue }) => {
        try {
            const response = await api.patch(`/v1/notifications/${notificationId}/read`);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to mark as read');
        }
    }
);

export const markAllAsRead = createAsyncThunk(
    'notifications/markAllAsRead',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.post('/v1/notifications/mark-all-read');
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to mark all as read');
        }
    }
);

export const archiveNotification = createAsyncThunk(
    'notifications/archive',
    async (notificationId: string, { rejectWithValue }) => {
        try {
            const response = await api.patch(`/v1/notifications/${notificationId}/archive`);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to archive notification');
        }
    }
);

export const deleteNotification = createAsyncThunk(
    'notifications/delete',
    async (notificationId: string, { rejectWithValue }) => {
        try {
            await api.delete(`/v1/notifications/${notificationId}`);
            return notificationId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete notification');
        }
    }
);

export const fetchPreferences = createAsyncThunk(
    'notifications/fetchPreferences',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/v1/notifications/preferences');
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch preferences');
        }
    }
);

export const updatePreference = createAsyncThunk(
    'notifications/updatePreference',
    async (
        data: {
            notificationType: NotificationType;
            inAppEnabled?: boolean;
            emailEnabled?: boolean;
            pushEnabled?: boolean;
            smsEnabled?: boolean;
            whatsappEnabled?: boolean;
            emailDigest?: 'INSTANT' | 'DAILY' | 'WEEKLY' | 'NEVER';
            quietHoursStart?: string;
            quietHoursEnd?: string;
            timezone?: string;
        },
        { rejectWithValue }
    ) => {
        try {
            const response = await api.put('/v1/notifications/preferences', data);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update preference');
        }
    }
);

export const sendTestNotification = createAsyncThunk(
    'notifications/sendTest',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.post('/v1/notifications/test');
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to send test notification');
        }
    }
);

// ============================================================
// SLICE
// ============================================================

const notificationSlice = createSlice({
    name: 'notifications',
    initialState,
    reducers: {
        // Add a new notification (from Socket.IO)
        addNotification: (state, action: PayloadAction<Notification>) => {
            const exists = state.notifications.some((n) => n.id === action.payload.id);
            if (!exists) {
                state.notifications.unshift(action.payload);
                state.unreadCount += 1;
            }
        },

        // Update connection status
        setConnected: (state, action: PayloadAction<boolean>) => {
            state.isConnected = action.payload;
        },

        // Clear error
        clearError: (state) => {
            state.error = null;
        },

        // Reset state (for logout or company switch)
        resetNotifications: (state) => {
            state.notifications = [];
            state.unreadCount = 0;
            state.preferences = [];
            state.stats = null;
            state.loading = false;
            state.error = null;
            state.isConnected = false;
            state.categoryFilter = null;
        },

        // Mark notification read locally (optimistic update)
        markReadLocally: (state, action: PayloadAction<string>) => {
            const notification = state.notifications.find((n) => n.id === action.payload);
            if (notification && !notification.isRead) {
                notification.isRead = true;
                notification.readAt = new Date().toISOString();
                state.unreadCount = Math.max(0, state.unreadCount - 1);
            }
        },

        // Set category filter
        setCategoryFilter: (state, action: PayloadAction<NotificationCategory | null>) => {
            state.categoryFilter = action.payload;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch notifications
            .addCase(fetchNotifications.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchNotifications.fulfilled, (state, action) => {
                state.loading = false;
                state.notifications = action.payload.data || [];
                state.pagination = action.payload.pagination || initialState.pagination;
            })
            .addCase(fetchNotifications.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })

            // Fetch unread count
            .addCase(fetchUnreadCount.fulfilled, (state, action) => {
                state.unreadCount = action.payload;
            })

            // Fetch stats
            .addCase(fetchNotificationStats.fulfilled, (state, action) => {
                state.stats = action.payload;
            })

            // Mark as read
            .addCase(markAsRead.fulfilled, (state, action) => {
                const notification = state.notifications.find((n) => n.id === action.payload.id);
                if (notification) {
                    notification.isRead = true;
                    notification.readAt = action.payload.readAt;
                    state.unreadCount = Math.max(0, state.unreadCount - 1);
                }
            })

            // Mark all as read
            .addCase(markAllAsRead.fulfilled, (state) => {
                state.notifications.forEach((n) => {
                    if (!n.isRead) {
                        n.isRead = true;
                        n.readAt = new Date().toISOString();
                    }
                });
                state.unreadCount = 0;
            })

            // Archive notification
            .addCase(archiveNotification.fulfilled, (state, action) => {
                const index = state.notifications.findIndex((n) => n.id === action.payload.id);
                if (index !== -1) {
                    state.notifications.splice(index, 1);
                    if (!state.notifications[index]?.isRead) {
                        state.unreadCount = Math.max(0, state.unreadCount - 1);
                    }
                }
            })

            // Delete notification
            .addCase(deleteNotification.fulfilled, (state, action) => {
                const index = state.notifications.findIndex((n) => n.id === action.payload);
                if (index !== -1) {
                    const wasUnread = !state.notifications[index].isRead;
                    state.notifications.splice(index, 1);
                    if (wasUnread) {
                        state.unreadCount = Math.max(0, state.unreadCount - 1);
                    }
                }
            })

            // Fetch preferences
            .addCase(fetchPreferences.pending, (state) => {
                state.preferencesLoading = true;
            })
            .addCase(fetchPreferences.fulfilled, (state, action) => {
                state.preferencesLoading = false;
                state.preferences = action.payload || [];
            })
            .addCase(fetchPreferences.rejected, (state, action) => {
                state.preferencesLoading = false;
                state.error = action.payload as string;
            })

            // Update preference
            .addCase(updatePreference.fulfilled, (state, action) => {
                const index = state.preferences.findIndex(
                    (p) => p.notificationType === action.payload.notificationType
                );
                if (index !== -1) {
                    state.preferences[index] = action.payload;
                } else {
                    state.preferences.push(action.payload);
                }
            })

            // Send test notification
            .addCase(sendTestNotification.fulfilled, (state, action) => {
                state.notifications.unshift(action.payload);
                state.unreadCount += 1;
            });
    },
});

export const {
    addNotification,
    setConnected,
    clearError,
    resetNotifications,
    markReadLocally,
    setCategoryFilter,
} = notificationSlice.actions;

export default notificationSlice.reducer;
