// store/slices/digestSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface WorkItem {
    id: string;
    type: string;
    priority: 'Low' | 'Medium' | 'High' | 'Urgent';
    status: string;
    title: string;
    description: string;
    amount: number;
    dueDate?: string;
}

interface DailyDigest {
    id: string;
    date: string;
    pendingInvoices: number;
    overdueInvoices: number;
    todayInvoices: number;
    pendingExpenses: number;
    todayExpenses: number;
    pendingPayments: number;
    todayRevenue: number;
    summary: {
        message: string;
        aiInsights?: {
            greeting?: string;
            summary?: string;
            aiGenerated?: boolean;
        };
        metrics?: {
            totalReceivables?: number;
            lowStockCount?: number;
        };
    };
    recommendations: Array<{
        type: string;
        message: string;
        action: string;
    }>;
    workItems: WorkItem[];
    viewed: boolean;
}

interface DigestState {
    todayDigest: DailyDigest | null;
    history: DailyDigest[];
    loading: boolean;
    error: string | null;
    lastFetched: number | null; // Cache timestamp
}

const initialState: DigestState = {
    todayDigest: null,
    history: [],
    loading: false,
    error: null,
    lastFetched: null,
};


// Async thunks with caching
export const fetchTodayDigest = createAsyncThunk(
    'digest/fetchToday',
    async ({ companyId, userId, force = false }: { companyId: string; userId: string; force?: boolean }, { getState, rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(
                `${API_URL}/v1/daily-digest/today?companyId=${companyId}&userId=${userId}${force ? '&forceRefresh=true' : ''}`,
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch digest');
        }
    }
);

export const generateDigest = createAsyncThunk(
    'digest/generate',
    async ({ companyId, userId }: { companyId: string; userId: string }, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.post(
                `${API_URL}/v1/daily-digest/generate`,
                { companyId, userId },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                }
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to generate digest');
        }
    }
);

export const fetchDigestHistory = createAsyncThunk(
    'digest/fetchHistory',
    async ({ companyId, userId, days = 7 }: { companyId: string; userId: string; days?: number }, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(
                `${API_URL}/v1/daily-digest/history?companyId=${companyId}&userId=${userId}&days=${days}`,
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch history');
        }
    }
);

export const markDigestViewed = createAsyncThunk(
    'digest/markViewed',
    async (digestId: string, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.patch(
                `${API_URL}/v1/daily-digest/${digestId}/view`,
                {},
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to mark as viewed');
        }
    }
);

export const sendBulkReminders = createAsyncThunk(
    'digest/sendBulkReminders',
    async (companyId: string, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.post(
                `${API_URL}/v1/reminders/bulk/overdue`,
                { companyId },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                }
            );
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to send reminders');
        }
    }
);

const digestSlice = createSlice({
    name: 'digest',
    initialState,
    reducers: {
        clearError: (state) => {
            state.error = null;
        },
        // Reset cache for company switch (multi-tenant safety)
        resetCache: (state) => {
            state.todayDigest = null;
            state.history = [];
            state.lastFetched = null;
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        // Fetch today's digest
        builder
            .addCase(fetchTodayDigest.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchTodayDigest.fulfilled, (state, action) => {
                state.loading = false;
                state.todayDigest = action.payload;
                state.lastFetched = Date.now();
            })
            .addCase(fetchTodayDigest.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Generate digest
        builder
            .addCase(generateDigest.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(generateDigest.fulfilled, (state, action) => {
                state.loading = false;
                state.todayDigest = action.payload;
            })
            .addCase(generateDigest.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Fetch history
        builder
            .addCase(fetchDigestHistory.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchDigestHistory.fulfilled, (state, action) => {
                state.loading = false;
                state.history = action.payload;
            })
            .addCase(fetchDigestHistory.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Mark viewed
        builder
            .addCase(markDigestViewed.fulfilled, (state, action) => {
                if (state.todayDigest && state.todayDigest.id === action.payload.id) {
                    state.todayDigest.viewed = true;
                }
            });

        // Send bulk reminders
        builder
            .addCase(sendBulkReminders.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(sendBulkReminders.fulfilled, (state) => {
                state.loading = false;
            })
            .addCase(sendBulkReminders.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export const { clearError, resetCache } = digestSlice.actions;
export default digestSlice.reducer;
