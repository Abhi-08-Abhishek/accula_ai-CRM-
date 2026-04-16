import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { reportApi } from '@/lib/api-client';

export interface TrialBalanceData {
    trialData: TrialBalanceAccount[];
    totals?: {
        totalDebit: number;
        totalCredit: number;
    };
}

export interface TrialBalanceAccount {
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    category?: string; // Added category based on usage
    balance?: number; // Added balance based on usage
}

export interface ProfitLossData {
    revenue: number;
    expenses: number;
    netProfit: number;
    items?: any[];
}

export interface BalanceSheetData {
    assets: any[];
    liabilities: any[];
    equity: any[];
    totals: {
        totalAssets: number;
        totalLiabilities: number;
        totalEquity: number;
    };
    isBalanced: boolean;
}

export interface ForecastData {
    predictions: any[];
    trend: string;
    summary: string;
}

export interface ReportHistoryItem {
    id: string;
    reportType: string;
    period?: string;
    sentTo: string;
    fileUrl?: string; // S3 URL if available
    metadata?: any;
    createdAt: string;
}

interface ReportState {
    trialBalance: {
        data: TrialBalanceData | null;
        loading: boolean;
        error: string | null;
    };
    profitLoss: {
        data: ProfitLossData | null;
        loading: boolean;
        error: string | null;
    };
    balanceSheet: {
        data: BalanceSheetData | null;
        loading: boolean;
        error: string | null;
    };
    forecast: {
        data: ForecastData | null;
        loading: boolean;
        error: string | null;
    };
    ledger: {
        data: any | null;
        loading: boolean;
        error: string | null;
    };
    history: {
        items: ReportHistoryItem[];
        loading: boolean;
        error: string | null;
    };
}

const initialState: ReportState = {
    trialBalance: { data: null, loading: false, error: null },
    profitLoss: { data: null, loading: false, error: null },
    balanceSheet: { data: null, loading: false, error: null },
    forecast: { data: null, loading: false, error: null },
    ledger: { data: null, loading: false, error: null },
    history: { items: [], loading: false, error: null },
};

// Async thunks
export const fetchTrialBalance = createAsyncThunk(
    'report/fetchTrialBalance',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reportApi.getTrialBalance();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch trial balance');
        }
    }
);

export const fetchProfitLoss = createAsyncThunk(
    'report/fetchProfitLoss',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reportApi.getProfitLoss();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch profit & loss');
        }
    }
);

export const fetchBalanceSheet = createAsyncThunk(
    'report/fetchBalanceSheet',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reportApi.getBalanceSheet();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch balance sheet');
        }
    }
);

export const fetchForecast = createAsyncThunk(
    'report/fetchForecast',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reportApi.getForecast();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch forecast');
        }
    }
);

export const fetchLedger = createAsyncThunk(
    'report/fetchLedger',
    async (accountId: string, { rejectWithValue }) => {
        try {
            const response = await reportApi.getSingleAcc(accountId);
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch ledger');
        }
    }
);

export const fetchReportHistory = createAsyncThunk(
    'report/fetchHistory',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reportApi.getReportHistory();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch report history');
        }
    }
);

export const downloadLedgerPDF = createAsyncThunk(
    'report/downloadLedgerPDF',
    async (accountId: string, { rejectWithValue }) => {
        try {
            const response = await reportApi.downloadLedgerPDF(accountId);

            // Handle S3 pre-signed URL response
            if (response.data?.downloadUrl) {
                // Use anchor link to trigger download (avoids pop-up blocker)
                const link = document.createElement('a');
                link.href = response.data.downloadUrl;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                return { success: true };
            }

            // Fallback: Handle blob response (direct PDF stream)
            if (response.data instanceof Blob) {
                const url = window.URL.createObjectURL(response.data);
                const link = document.createElement('a');
                link.href = url;
                link.download = `ledger_${accountId}.pdf`;
                link.click();
                window.URL.revokeObjectURL(url);
                return { success: true };
            }

            return rejectWithValue('Unknown response format from server');
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to download PDF');
        }
    }
);

export const emailLedgerPDF = createAsyncThunk(
    'report/emailLedgerPDF',
    async (accountId: string, { rejectWithValue }) => {
        try {
            const response = await reportApi.emailLedgerPDF(accountId);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to email PDF');
        }
    }
);

export const exportAllReports = createAsyncThunk(
    'report/exportAllReports',
    async (format: 'pdf' | 'excel', { rejectWithValue }) => {
        try {
            const response = await reportApi.exportAllReports(format);

            if (format === 'pdf' && response.data?.downloadUrl) {
                const link = document.createElement('a');
                link.href = response.data.downloadUrl;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                return { success: true };
            }

            const blob = new Blob([response.data], {
                type: format === 'excel'
                    ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    : 'application/pdf'
            });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Financial_Report.${format === 'excel' ? 'xlsx' : 'pdf'}`;
            link.click();
            window.URL.revokeObjectURL(url);
            return { success: true };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to export reports');
        }
    }
);

export const exportARAging = createAsyncThunk(
    'report/exportARAging',
    async (format: 'pdf' | 'excel', { rejectWithValue }) => {
        try {
            const response = await reportApi.exportARAging(format);
            if (response.data?.downloadUrl) {
                window.open(response.data.downloadUrl, '_blank');
                return { success: true };
            }
            const blob = new Blob([response.data], { type: format === 'excel' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `AR_Aging_Report.${format === 'excel' ? 'xlsx' : 'pdf'}`;
            link.click();
            return { success: true };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to export AR Aging');
        }
    }
);

export const exportAPAging = createAsyncThunk(
    'report/exportAPAging',
    async (format: 'pdf' | 'excel', { rejectWithValue }) => {
        try {
            const response = await reportApi.exportAPAging(format);
            if (response.data?.downloadUrl) {
                window.open(response.data.downloadUrl, '_blank');
                return { success: true };
            }
            const blob = new Blob([response.data], { type: format === 'excel' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `AP_Aging_Report.${format === 'excel' ? 'xlsx' : 'pdf'}`;
            link.click();
            return { success: true };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to export AP Aging');
        }
    }
);

export const emailAllReports = createAsyncThunk(
    'report/emailAllReports',
    async (_, { rejectWithValue }) => {
        try {
            const response = await reportApi.emailAllReports();
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to email reports');
        }
    }
);

export const downloadHistoryReport = createAsyncThunk(
    'report/downloadHistoryReport',
    async ({ historyId, action }: { historyId: string, action: 'view' | 'download' }, { rejectWithValue }) => {
        try {
            const isView = action === 'view';
            const response = await reportApi.downloadHistoryReport(historyId, isView);

            // Handle new S3 pre-signed URL response format
            if (response.data?.downloadUrl) {
                // Use anchor link to open S3 URL (avoids pop-up blocker)
                const link = document.createElement('a');
                link.href = response.data.downloadUrl;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                return { success: true };
            }

            // Fallback: Handle legacy blob response (for regenerated PDFs without S3)
            if (response.data instanceof Blob) {
                const url = window.URL.createObjectURL(response.data);

                if (isView) {
                    window.open(url, '_blank'); // Open in new tab for view
                } else {
                    // Trigger download
                    const link = document.createElement('a');
                    link.href = url;
                    const contentDisposition = response.headers['content-disposition'];
                    let filename = `report_${historyId}.pdf`;
                    if (contentDisposition) {
                        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
                        if (filenameMatch && filenameMatch.length === 2)
                            filename = filenameMatch[1];
                    }
                    link.download = filename;
                    link.click();
                }
                return { success: true };
            }

            return { success: true };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to download report');
        }
    }
);


// Add Sales Export Thunks
export const exportSalesByItem = createAsyncThunk(
    "report/exportSalesByItem",
    async (format: 'pdf' | 'excel', { rejectWithValue }) => {
        try {
            const response = await reportApi.exportSalesByItem(format);
            if (format === 'excel') {
                const url = window.URL.createObjectURL(new Blob([response.data]));
                const link = document.createElement("a");
                link.href = url;
                link.setAttribute("download", `Sales_By_Item_${Date.now()}.xlsx`);
                document.body.appendChild(link);
                link.click();
                link.remove();
            } else if (response.data.success && response.data.downloadUrl) {
                window.open(response.data.downloadUrl, "_blank");
            } else if (response.data instanceof Blob) {
                const url = window.URL.createObjectURL(response.data);
                window.open(url, "_blank");
            }
            return { success: true };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to download report');
        }
    }
);

export const exportSalesByCustomer = createAsyncThunk(
    "report/exportSalesByCustomer",
    async (format: 'pdf' | 'excel', { rejectWithValue }) => {
        try {
            const response = await reportApi.exportSalesByCustomer(format);
            if (format === 'excel') {
                const url = window.URL.createObjectURL(new Blob([response.data]));
                const link = document.createElement("a");
                link.href = url;
                link.setAttribute("download", `Sales_By_Customer_${Date.now()}.xlsx`);
                document.body.appendChild(link);
                link.click();
                link.remove();
            } else if (response.data.success && response.data.downloadUrl) {
                window.open(response.data.downloadUrl, "_blank");
            } else if (response.data instanceof Blob) {
                const url = window.URL.createObjectURL(response.data);
                window.open(url, "_blank");
            }
            return { success: true };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to download report');
        }
    }
);

const reportSlice = createSlice({
    name: 'report',
    initialState,
    reducers: {
        clearTrialBalance: (state) => {
            state.trialBalance = initialState.trialBalance;
        },
        clearProfitLoss: (state) => {
            state.profitLoss = initialState.profitLoss;
        },
        clearBalanceSheet: (state) => {
            state.balanceSheet = initialState.balanceSheet;
        },
        clearForecast: (state) => {
            state.forecast = initialState.forecast;
        },
        clearLedger: (state) => {
            state.ledger = initialState.ledger;
        },
        clearAllReports: (state) => {
            return initialState;
        },
        // Alias for consistency with other slices
        resetCache: () => initialState,
    },
    extraReducers: (builder) => {
        builder
            // Trial Balance
            .addCase(fetchTrialBalance.pending, (state) => {
                state.trialBalance.loading = true;
                state.trialBalance.error = null;
            })
            .addCase(fetchTrialBalance.fulfilled, (state, action) => {
                state.trialBalance.loading = false;
                state.trialBalance.data = action.payload;
            })
            .addCase(fetchTrialBalance.rejected, (state, action) => {
                state.trialBalance.loading = false;
                state.trialBalance.error = action.payload as string;
            })
            // Profit & Loss
            .addCase(fetchProfitLoss.pending, (state) => {
                state.profitLoss.loading = true;
                state.profitLoss.error = null;
            })
            .addCase(fetchProfitLoss.fulfilled, (state, action) => {
                state.profitLoss.loading = false;
                state.profitLoss.data = action.payload;
            })
            .addCase(fetchProfitLoss.rejected, (state, action) => {
                state.profitLoss.loading = false;
                state.profitLoss.error = action.payload as string;
            })
            // Balance Sheet
            .addCase(fetchBalanceSheet.pending, (state) => {
                state.balanceSheet.loading = true;
                state.balanceSheet.error = null;
            })
            .addCase(fetchBalanceSheet.fulfilled, (state, action) => {
                state.balanceSheet.loading = false;
                state.balanceSheet.data = action.payload;
            })
            .addCase(fetchBalanceSheet.rejected, (state, action) => {
                state.balanceSheet.loading = false;
                state.balanceSheet.error = action.payload as string;
            })
            // Forecast
            .addCase(fetchForecast.pending, (state) => {
                state.forecast.loading = true;
                state.forecast.error = null;
            })
            .addCase(fetchForecast.fulfilled, (state, action) => {
                state.forecast.loading = false;
                state.forecast.data = action.payload;
            })
            .addCase(fetchForecast.rejected, (state, action) => {
                state.forecast.loading = false;
                state.forecast.error = action.payload as string;
            })
            // Ledger
            .addCase(fetchLedger.pending, (state) => {
                state.ledger.loading = true;
                state.ledger.error = null;
            })
            .addCase(fetchLedger.fulfilled, (state, action) => {
                state.ledger.loading = false;
                state.ledger.data = action.payload;
            })
            .addCase(fetchLedger.rejected, (state, action) => {
                state.ledger.loading = false;
                state.ledger.error = action.payload as string;
            })
            // Report History
            .addCase(fetchReportHistory.pending, (state) => {
                state.history.loading = true;
                state.history.error = null;
            })
            .addCase(fetchReportHistory.fulfilled, (state, action) => {
                state.history.loading = false;
                state.history.items = Array.isArray(action.payload) ? action.payload :
                    (action.payload?.data && Array.isArray(action.payload.data) ? action.payload.data : []);
            })
            .addCase(fetchReportHistory.rejected, (state, action) => {
                state.history.loading = false;
                state.history.error = action.payload as string;
            });
    },
});

export const {
    clearTrialBalance,
    clearProfitLoss,
    clearBalanceSheet,
    clearForecast,
    clearLedger,
    clearAllReports,
    resetCache,
} = reportSlice.actions;
export default reportSlice.reducer;
