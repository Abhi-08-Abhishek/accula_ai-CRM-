import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { reminderApi } from '@/lib/api-client';

export interface ReminderSchedule {
    id: string;
    invoiceId: string;
    scheduledAt?: string;  // Backend uses scheduledAt
    scheduledDate?: string; // Kept for backwards compatibility
    status: 'pending' | 'sent' | 'failed' | 'cancelled';
    channel?: 'email' | 'sms' | 'whatsapp';
    message?: string;
    createdAt?: string;
    executedAt?: string;
}

export interface ReminderStatus {
    invoiceId: string;
    reminderCount: number;
    lastReminderDate?: string;
    nextScheduledDate?: string;
    status: string;
}

export interface SmartSuggestion {
    invoiceId: string;
    customerId: string;
    customerName: string;
    suggestion: {
        channel: string;
        urgency: string;
        tone: 'polite' | 'firm' | 'urgent';
        optimalTime: number;
        recommendedEscalation: boolean;
        reasoning: string[];
    };
}

export interface EscalationStatus {
    id: string;
    invoiceId: string;
    invoiceNumber: string;
    customerName?: string;
    status: 'active' | 'completed' | 'cancelled';
    currentStep: number;
    steps: Array<{
        stepNumber: number;
        channel: string;
        status: string;
        executedAt?: string;
    }>;
    nextExecutionAt?: string;
}

export interface ReminderPattern {
    id: string;
    name: string;
    description: string;
    intervals: number[];
}

export interface EffectivenessDashboard {
    totalReminders: number;
    channelStats: Record<string, { sent: number; success: number; paidAfter: number }>;
    highRiskCustomers: { id: string; name: string; score: number; avgDaysToPay: number }[];
    recommendations: { type: string; message: string }[];
}

interface ReminderState {
    pendingReminders: any[];
    schedules: Record<string, ReminderSchedule[]>;
    reminderStatuses: Record<string, ReminderStatus>;
    patterns: ReminderPattern[];
    smartSuggestions: Record<string, SmartSuggestion>;
    escalationStatuses: Record<string, EscalationStatus>;
    effectivenessDashboard: EffectivenessDashboard | null;
    previewResult: { subject: string; body: string; tone: string } | null;
    loading: boolean;
    previewLoading: boolean;
    triggerLoading: boolean;
    error: string | null;
    lastFetched: number | null; // Cache timestamp
}

const initialState: ReminderState = {
    pendingReminders: [],
    schedules: {},
    reminderStatuses: {},
    patterns: [],
    smartSuggestions: {},
    escalationStatuses: {},
    effectivenessDashboard: null,
    previewResult: null,
    loading: false,
    previewLoading: false,
    triggerLoading: false,
    error: null,
    lastFetched: null,
};


// Async thunks with caching
export const fetchPendingReminders = createAsyncThunk(
    'reminder/fetchPending',
    async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
        try {
            const response = await reminderApi.getPending();
            return response.data?.reminders || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch pending reminders');
        }
    }
);

export const triggerReminders = createAsyncThunk(
    'reminder/trigger',
    async (params: { mode?: 'manual' | 'automatic'; data?: { channel?: string; tone?: string; language?: string } } | undefined, { rejectWithValue }) => {
        try {
            const apiData = params ? {
                mode: params.mode,
                ...params.data
            } : {};
            const response = await reminderApi.trigger(apiData);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to trigger reminders');
        }
    }
);

export const fetchReminderStatus = createAsyncThunk(
    'reminder/fetchStatus',
    async (invoiceId: string, { rejectWithValue }) => {
        try {
            const response = await reminderApi.getReminderStatus(invoiceId);
            return { invoiceId, status: response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch reminder status');
        }
    }
);

export const resetReminder = createAsyncThunk(
    'reminder/reset',
    async (invoiceId: string, { rejectWithValue }) => {
        try {
            const response = await reminderApi.resetReminder(invoiceId);
            return { invoiceId, data: response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to reset reminder');
        }
    }
);

export const fetchSchedules = createAsyncThunk(
    'reminder/fetchSchedules',
    async (invoiceId: string, { rejectWithValue }) => {
        try {
            const response = await reminderApi.getSchedules(invoiceId);
            // Backend returns { success: true, count: X, data: [...] }
            const raw = response.data?.data || response.data?.schedules || response.data;
            return { invoiceId, schedules: Array.isArray(raw) ? raw : [] };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch schedules');
        }
    }
);

export const createSchedule = createAsyncThunk(
    'reminder/createSchedule',
    async ({ invoiceId, data }: { invoiceId: string; data: any }, { rejectWithValue }) => {
        try {
            const response = await reminderApi.createSchedule(invoiceId, data);
            const schedule = response.data?.schedule || response.data;
            // Basic check if it has an id, otherwise assume it's just a success message
            if (!schedule || !schedule.id) {
                // If we didn't get the schedule back, we might need to re-fetch
                return { invoiceId, schedule: null, refetchNeeded: true };
            }
            return { invoiceId, schedule };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create schedule');
        }
    }
);

export const createMultipleSchedules = createAsyncThunk(
    'reminder/createMultipleSchedules',
    async ({ invoiceId, data }: { invoiceId: string; data: any }, { rejectWithValue }) => {
        try {
            const response = await reminderApi.createMultipleSchedules(invoiceId, data);
            const raw = response.data?.schedules || response.data;
            return { invoiceId, schedules: Array.isArray(raw) ? raw : [] };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create schedules');
        }
    }
);

export const cancelSchedule = createAsyncThunk(
    'reminder/cancelSchedule',
    async (scheduleId: string, { rejectWithValue }) => {
        try {
            await reminderApi.cancelSchedule(scheduleId);
            return scheduleId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to cancel schedule');
        }
    }
);

export const deleteAllSchedules = createAsyncThunk(
    'reminder/deleteAllSchedules',
    async (invoiceId: string, { rejectWithValue }) => {
        try {
            await reminderApi.deleteAllSchedules(invoiceId);
            return invoiceId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete schedules');
        }
    }
);

export const remindInvoice = createAsyncThunk(
    'reminder/remindInvoice',
    async ({ invoiceId, data }: { invoiceId: string; data?: any }, { rejectWithValue }) => {
        try {
            const response = await reminderApi.remindInvoice(invoiceId, data);
            return { invoiceId, result: response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to send reminder');
        }
    }
);

export const executeSchedule = createAsyncThunk(
    'reminder/executeSchedule',
    async (scheduleId: string, { rejectWithValue }) => {
        try {
            const response = await reminderApi.executeSchedule(scheduleId);
            return { scheduleId, result: response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to execute schedule');
        }
    }
);

export const autoSchedule = createAsyncThunk(
    'reminder/autoSchedule',
    async ({ invoiceId, data }: { invoiceId: string; data: any }, { rejectWithValue }) => {
        try {
            const response = await reminderApi.autoSchedule(invoiceId, data);
            return { invoiceId, schedules: response.data?.schedules || response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to auto-schedule');
        }
    }
);

export const fetchAvailablePatterns = createAsyncThunk(
    'reminder/fetchPatterns',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reminderApi.getAvailablePatterns();
            const rawPatterns = response.data?.patterns || response.data || {};

            // Transform object {KEY: {name, config}} to array [{id, name, description}]
            if (typeof rawPatterns === 'object' && !Array.isArray(rawPatterns)) {
                return Object.entries(rawPatterns).map(([key, value]: [string, any]) => ({
                    id: key,
                    name: value.name || key,
                    description: value.description || `Pattern: ${value.name || key}`,
                    intervals: value.intervals || [],
                }));
            }

            return Array.isArray(rawPatterns) ? rawPatterns : [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch patterns');
        }
    }
);

export const fetchSmartSuggestion = createAsyncThunk(
    'reminder/fetchSmartSuggestion',
    async (invoiceId: string, { rejectWithValue }) => {
        try {
            const response = await reminderApi.getSmartSuggestion(invoiceId);
            return { invoiceId, data: response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch smart suggestion');
        }
    }
);

export const fetchEscalationStatus = createAsyncThunk(
    'reminder/fetchEscalationStatus',
    async (invoiceId: string, { rejectWithValue }) => {
        try {
            const response = await reminderApi.getEscalationStatus(invoiceId);
            return { invoiceId, data: response.data?.data || response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch escalation status');
        }
    }
);

export const fetchEffectivenessDashboard = createAsyncThunk(
    'reminder/fetchEffectivenessDashboard',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reminderApi.getAnalyticsDashboard();
            return response.data?.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch effectiveness dashboard');
        }
    }
);

export const createEscalation = createAsyncThunk(
    'reminder/createEscalation',
    async (invoiceId: string, { rejectWithValue }) => {
        try {
            const response = await reminderApi.createEscalation(invoiceId);
            return { invoiceId, data: response.data?.workflow || response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create escalation');
        }
    }
);

export const previewReminder = createAsyncThunk(
    'reminder/preview',
    async ({ invoiceId, data }: { invoiceId: string; data: { channel: string; tone?: string; language?: string } }, { rejectWithValue }) => {
        try {
            const response = await reminderApi.previewReminder(invoiceId, data);

            if (process.env.NODE_ENV === 'development') {
                console.log('📡 AI Preview RAW:', response.data);
            }

            if (response.data?.success === false) {
                return rejectWithValue(response.data.message || 'Failed to generate preview');
            }

            // Handle both {success, data} and flat structures
            return response.data?.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to preview reminder');
        }
    }
);

const reminderSlice = createSlice({
    name: 'reminder',
    initialState,
    reducers: {
        clearError: (state) => {
            state.error = null;
        },
        clearPreview: (state) => {
            state.previewResult = null;
        },
        clearSchedules: (state, action: PayloadAction<string>) => {
            delete state.schedules[action.payload];
        },
        // Reset cache for company switch (multi-tenant safety)
        resetCache: (state) => {
            state.pendingReminders = [];
            state.schedules = {};
            state.reminderStatuses = {};
            state.patterns = [];
            state.smartSuggestions = {};
            state.escalationStatuses = {};
            state.effectivenessDashboard = null;
            state.previewResult = null;
            state.lastFetched = null;
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch pending reminders
            .addCase(fetchPendingReminders.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchPendingReminders.fulfilled, (state, action) => {
                state.loading = false;
                state.pendingReminders = Array.isArray(action.payload) ? action.payload : [];
                state.lastFetched = Date.now();
            })
            .addCase(fetchPendingReminders.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Trigger reminders
            .addCase(triggerReminders.pending, (state) => {
                state.triggerLoading = true;
                state.error = null;
            })
            .addCase(triggerReminders.fulfilled, (state) => {
                state.triggerLoading = false;
            })
            .addCase(triggerReminders.rejected, (state, action) => {
                state.triggerLoading = false;
                state.error = action.payload as string;
            })
            // Fetch reminder status
            .addCase(fetchReminderStatus.fulfilled, (state, action) => {
                const { invoiceId, status } = action.payload;
                state.reminderStatuses[invoiceId] = status;
            })
            // Reset reminder
            .addCase(resetReminder.fulfilled, (state, action) => {
                const { invoiceId } = action.payload;
                delete state.reminderStatuses[invoiceId];
                delete state.schedules[invoiceId];
            })
            // Fetch schedules
            .addCase(fetchSchedules.fulfilled, (state, action) => {
                const { invoiceId, schedules } = action.payload;
                state.schedules[invoiceId] = schedules;
            })
            // Create schedule
            .addCase(createSchedule.fulfilled, (state, action) => {
                const { invoiceId, schedule } = action.payload;
                if (schedule) {
                    if (!state.schedules[invoiceId]) {
                        state.schedules[invoiceId] = [];
                    }
                    state.schedules[invoiceId].push(schedule);
                }
            })
            // Create multiple schedules
            .addCase(createMultipleSchedules.fulfilled, (state, action) => {
                const { invoiceId, schedules } = action.payload;
                state.schedules[invoiceId] = schedules;
            })
            // Cancel schedule
            .addCase(cancelSchedule.fulfilled, (state, action) => {
                const scheduleId = action.payload;
                Object.keys(state.schedules).forEach((invoiceId) => {
                    const index = state.schedules[invoiceId].findIndex((s) => s.id === scheduleId);
                    if (index !== -1) {
                        state.schedules[invoiceId][index].status = 'cancelled';
                    }
                });
            })
            // Delete all schedules
            .addCase(deleteAllSchedules.fulfilled, (state, action) => {
                delete state.schedules[action.payload];
            })
            // Auto schedule
            .addCase(autoSchedule.fulfilled, (state, action) => {
                const { invoiceId, schedules } = action.payload;
                state.schedules[invoiceId] = schedules;
            })
            // Fetch patterns
            .addCase(fetchAvailablePatterns.fulfilled, (state, action) => {
                state.patterns = Array.isArray(action.payload) ? action.payload : [];
            })
            // Smart Suggestions
            .addCase(fetchSmartSuggestion.fulfilled, (state, action) => {
                const { invoiceId, data } = action.payload;
                state.smartSuggestions[invoiceId] = data;
            })
            // Escalation Status
            .addCase(fetchEscalationStatus.fulfilled, (state, action) => {
                const { invoiceId, data } = action.payload;
                state.escalationStatuses[invoiceId] = data;
            })
            // Effectiveness Dashboard
            .addCase(fetchEffectivenessDashboard.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchEffectivenessDashboard.fulfilled, (state, action) => {
                state.loading = false;
                state.effectivenessDashboard = action.payload;
            })
            .addCase(fetchEffectivenessDashboard.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Preview Reminder
            .addCase(previewReminder.pending, (state) => {
                state.previewLoading = true;
                state.previewResult = null;
                state.error = null;
            })
            .addCase(previewReminder.fulfilled, (state, action) => {
                state.previewLoading = false;
                state.previewResult = action.payload;
            })
            .addCase(previewReminder.rejected, (state, action) => {
                state.previewLoading = false;
                state.error = action.payload as string;
            });
    },
});

export const { clearError, clearSchedules, resetCache, clearPreview } = reminderSlice.actions;
export default reminderSlice.reducer;
