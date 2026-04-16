import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { transactionApi } from '@/lib/api-client';

export interface Transaction {
  id?: string;
  date: string | Date;
  description: string;
  amount: number;
  type: 'credit' | 'debit';
  category: string;
  balance?: number;
  source?: string;
  createdAt?: string;
}

interface TransactionState {
  transactions: Transaction[];
  dashboardData: {
    totalCredit: number;
    totalDebit: number;
    closingBalance: number;
    categorySummary: Array<{ category: string; total: number }>;
    monthlySummary: Array<{ month: string; income: number; expense: number }>;
  } | null;
  loading: boolean;
  error: string | null;
  lastFetched: number | null; // Cache timestamp
  filters: {
    type: 'all' | 'credit' | 'debit';
    category: string;
    search: string;
    dateFrom: string | null;
    dateTo: string | null;
  };
  selectedTransaction: Transaction | null;
}

const initialState: TransactionState = {
  transactions: [],
  dashboardData: null,
  loading: false,
  error: null,
  lastFetched: null,
  filters: {
    type: 'all',
    category: 'all',
    search: '',
    dateFrom: null,
    dateTo: null,
  },
  selectedTransaction: null,
};


// Async thunks with caching
export const fetchDashboardData = createAsyncThunk(
  'transactions/fetchDashboard',
  async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { transactions: TransactionState };
      const response = await transactionApi.getDashboard();
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch dashboard data');
    }
  }
);

export const fetchTransactions = createAsyncThunk(
  'transactions/fetchTransactions',
  async (params: { page?: number; limit?: number; type?: string; category?: string; search?: string } = {}, { rejectWithValue }) => {
    try {
      const response = await transactionApi.getAll(params);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch transactions');
    }
  }
);

export const uploadStatement = createAsyncThunk(
  'transactions/uploadStatement',
  async (file: File, { rejectWithValue }) => {
    try {
      const response = await transactionApi.uploadStatement(file);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to upload statement');
    }
  }
);

const transactionSlice = createSlice({
  name: 'transactions',
  initialState,
  reducers: {
    setFilters: (state, action: PayloadAction<Partial<TransactionState['filters']>>) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearFilters: (state) => {
      state.filters = initialState.filters;
    },
    setTransactions: (state, action: PayloadAction<Transaction[]>) => {
      state.transactions = action.payload;
    },
    // Reset cache for company switch (multi-tenant safety)
    resetCache: (state) => {
      state.transactions = [];
      state.dashboardData = null;
      state.lastFetched = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch dashboard
      .addCase(fetchDashboardData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboardData.fulfilled, (state, action) => {
        state.loading = false;
        state.dashboardData = {
          totalCredit: action.payload.totalCredit || 0,
          totalDebit: action.payload.totalDebit || 0,
          closingBalance: action.payload.closingBalance || 0,
          categorySummary: action.payload.categorySummary || [],
          monthlySummary: action.payload.monthlySummary || [],
        };
        if (action.payload.transactions && Array.isArray(action.payload.transactions)) {
          state.transactions = action.payload.transactions;
        }
        state.lastFetched = Date.now(); // Update cache timestamp
      })
      .addCase(fetchDashboardData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Upload statement
      .addCase(uploadStatement.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(uploadStatement.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.transactions && Array.isArray(action.payload.transactions)) {
          state.transactions = [...action.payload.transactions, ...state.transactions];
        }
        // Update dashboard data if provided
        if (action.payload.totalCredit !== undefined) {
          state.dashboardData = {
            totalCredit: action.payload.totalCredit,
            totalDebit: action.payload.totalDebit || 0,
            closingBalance: action.payload.closingBalance || 0,
            categorySummary: action.payload.categorySummary || state.dashboardData?.categorySummary || [],
            monthlySummary: action.payload.monthlySummary || state.dashboardData?.monthlySummary || [],
          };
        }
      })
      .addCase(uploadStatement.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Fetch transactions list
      .addCase(fetchTransactions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTransactions.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.transactions && Array.isArray(action.payload.transactions)) {
          state.transactions = action.payload.transactions;
        } else if (action.payload.data && Array.isArray(action.payload.data)) {
          state.transactions = action.payload.data;
        } else if (Array.isArray(action.payload)) {
          state.transactions = action.payload;
        }
        state.lastFetched = Date.now();
      })
      .addCase(fetchTransactions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setFilters, clearFilters, setTransactions, resetCache } = transactionSlice.actions;
export default transactionSlice.reducer;

