// store/slices/gstSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface GSTReport {
    id: string;
    reportType: 'GSTR1' | 'GSTR3B' | 'GSTR9';
    period: string;
    fyYear: string;
    totalSales: number;
    totalGST: number;
    cgst: number;
    sgst: number;
    igst: number;
    status: string;
    generatedAt: string;
}

interface GSTAnalytics {
    totalReports: number;
    totalSales: number;
    totalGST: number;
    byMonth: Array<{
        period: string;
        sales: number;
        gst: number;
    }>;
}

interface GSTState {
    reports: GSTReport[];
    currentReport: GSTReport | null;
    analytics: GSTAnalytics | null;
    loading: boolean;
    error: string | null;
    lastFetched: number | null; // Cache timestamp
}

const initialState: GSTState = {
    reports: [],
    currentReport: null,
    analytics: null,
    loading: false,
    error: null,
    lastFetched: null,
};

// Async thunks
export const generateGSTR1 = createAsyncThunk(
    'gst/generateGSTR1',
    async ({ companyId, period }: { companyId: string; period: string }, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.post(
                `${API_URL}/v1/gst/generate/gstr1`,
                { companyId, period },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                }
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to generate GSTR-1');
        }
    }
);

export const fetchGSTReports = createAsyncThunk(
    'gst/fetchReports',
    async ({ companyId, period, type }: { companyId: string; period?: string; type?: string }, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const params = new URLSearchParams({ companyId });
            if (period) params.append('period', period);
            if (type) params.append('type', type);

            const response = await axios.get(`${API_URL}/v1/gst/reports?${params}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch reports');
        }
    }
);

export const fetchGSTAnalytics = createAsyncThunk(
    'gst/fetchAnalytics',
    async ({ companyId, fyYear }: { companyId: string; fyYear?: string }, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const params = new URLSearchParams({ companyId });
            if (fyYear) params.append('fyYear', fyYear);

            const response = await axios.get(`${API_URL}/v1/gst/analytics?${params}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch analytics');
        }
    }
);

export const downloadGSTReport = createAsyncThunk(
    'gst/downloadReport',
    async (reportId: string, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(`${API_URL}/v1/gst/download/${reportId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            // Backend returns JSON with S3 signed URL
            if (response.data?.success && response.data?.data?.downloadUrl) {
                // Open the S3 signed URL in a new tab to trigger download
                window.open(response.data.data.downloadUrl, '_blank');
                return { success: true };
            } else {
                throw new Error('Download URL not received');
            }
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.error || error.message || 'Failed to download report');
        }
    }
);

export const deleteGSTReport = createAsyncThunk(
    'gst/deleteReport',
    async (reportId: string, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`${API_URL}/v1/gst/reports/${reportId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            return reportId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete report');
        }
    }
);

const gstSlice = createSlice({
    name: 'gst',
    initialState,
    reducers: {
        setCurrentReport: (state, action: PayloadAction<GSTReport>) => {
            state.currentReport = action.payload;
        },
        clearError: (state) => {
            state.error = null;
        },
        // Reset cache for company switch (multi-tenant safety)
        resetCache: (state) => {
            state.reports = [];
            state.currentReport = null;
            state.analytics = null;
            state.lastFetched = null;
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        // Generate GSTR-1
        builder
            .addCase(generateGSTR1.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(generateGSTR1.fulfilled, (state, action) => {
                state.loading = false;
                state.currentReport = action.payload.report;
                state.reports.unshift(action.payload.report);
            })
            .addCase(generateGSTR1.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Fetch reports
        builder
            .addCase(fetchGSTReports.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchGSTReports.fulfilled, (state, action) => {
                state.loading = false;
                state.reports = action.payload || [];
            })
            .addCase(fetchGSTReports.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Fetch analytics
        builder
            .addCase(fetchGSTAnalytics.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchGSTAnalytics.fulfilled, (state, action) => {
                state.loading = false;
                state.analytics = action.payload || { totalReports: 0, totalSales: 0, totalGST: 0, byMonth: [] };
            })
            .addCase(fetchGSTAnalytics.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Download report
        builder
            .addCase(downloadGSTReport.pending, (state) => {
                state.loading = true;
            })
            .addCase(downloadGSTReport.fulfilled, (state) => {
                state.loading = false;
            })
            .addCase(downloadGSTReport.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Delete report
        builder
            .addCase(deleteGSTReport.pending, (state) => {
                state.loading = true;
            })
            .addCase(deleteGSTReport.fulfilled, (state, action) => {
                state.loading = false;
                state.reports = state.reports.filter(r => r.id !== action.payload);
            })
            .addCase(deleteGSTReport.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export const { setCurrentReport, clearError, resetCache } = gstSlice.actions;
export default gstSlice.reducer;
