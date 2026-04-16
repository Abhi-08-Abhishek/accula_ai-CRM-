import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api from '@/lib/api';

export interface BankTransaction {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: 'credit' | 'debit';
    category: string;
    balance?: number;
    source: string;
    externalId?: string;
}

export interface BankBalance {
    balance: number;
    currency: string;
}

// AA Linked Bank Account
export interface LinkedBankAccount {
    id: string;
    bankName: string;
    fipName?: string;
    accountNumber: string;
    maskedAccountNumber?: string;
    accountType: string;
    currentBalance?: number;
    status?: string;
    consentStatus: 'pending' | 'active' | 'expired' | 'revoked';
    lastSyncedAt: string | null;
    createdAt: string;
}

interface BankingState {
    transactions: BankTransaction[];
    balance: BankBalance | null;
    linkedAccounts: LinkedBankAccount[];
    syncing: boolean;
    loading: boolean;
    consentLoading: boolean;
    error: string | null;
    lastSyncedAt: string | null;
    consentUrl: string | null;
}

const initialState: BankingState = {
    transactions: [],
    balance: null,
    linkedAccounts: [],
    syncing: false,
    loading: false,
    consentLoading: false,
    error: null,
    lastSyncedAt: null,
    consentUrl: null,
};

// Async thunks
export const syncBankTransactions = createAsyncThunk(
    'banking/sync',
    async (params: { from?: string; to?: string } | undefined, { rejectWithValue }) => {
        try {
            const response = await api.get('/v1/transactions/bank/sync', { params });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to sync transactions');
        }
    }
);

export const fetchBankBalance = createAsyncThunk(
    'banking/balance',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/v1/transactions/bank/balance');
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch balance');
        }
    }
);

export const createPayout = createAsyncThunk(
    'banking/payout',
    async (data: { fundAccountId: string; amount: number; mode?: string; narration?: string }, { rejectWithValue }) => {
        try {
            const response = await api.post('/v1/transactions/bank/payouts', data);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create payout');
        }
    }
);

export const fetchPayouts = createAsyncThunk(
    'banking/payouts',
    async (params: { count?: number; skip?: number } | undefined, { rejectWithValue }) => {
        try {
            const response = await api.get('/v1/transactions/bank/payouts', { params });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch payouts');
        }
    }
);

// ==================== ACCOUNT AGGREGATOR THUNKS ====================

export const fetchLinkedAccounts = createAsyncThunk(
    'banking/fetchLinkedAccounts',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/v1/transactions/aa/accounts');
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch linked accounts');
        }
    }
);

export const createAAConsent = createAsyncThunk(
    'banking/createConsent',
    async (mobileNumber: string, { rejectWithValue }) => {
        try {
            const response = await api.post('/v1/transactions/aa/consent/create', { mobileNumber });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create consent');
        }
    }
);

export const syncAAAccount = createAsyncThunk(
    'banking/syncAAAccount',
    async (accountId: string, { rejectWithValue }) => {
        try {
            const response = await api.post(`/v1/transactions/aa/accounts/${accountId}/sync`);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to sync account');
        }
    }
);

export const revokeAAAccount = createAsyncThunk(
    'banking/revokeAccount',
    async (accountId: string, { rejectWithValue }) => {
        try {
            await api.delete(`/v1/transactions/aa/accounts/${accountId}`);
            return accountId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to revoke account');
        }
    }
);

const bankingSlice = createSlice({
    name: 'banking',
    initialState,
    reducers: {
        clearError: (state) => {
            state.error = null;
        },
        clearConsentUrl: (state) => {
            state.consentUrl = null;
        },
        resetBanking: (state) => {
            return initialState;
        },
    },
    extraReducers: (builder) => {
        builder
            // Sync transactions (RazorpayX)
            .addCase(syncBankTransactions.pending, (state) => {
                state.syncing = true;
                state.error = null;
            })
            .addCase(syncBankTransactions.fulfilled, (state, action) => {
                state.syncing = false;
                if (action.payload.data?.newTransactions) {
                    state.transactions = [...action.payload.data.newTransactions, ...state.transactions];
                }
                state.lastSyncedAt = new Date().toISOString();
            })
            .addCase(syncBankTransactions.rejected, (state, action) => {
                state.syncing = false;
                state.error = action.payload as string;
            })
            // Fetch balance
            .addCase(fetchBankBalance.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchBankBalance.fulfilled, (state, action) => {
                state.loading = false;
                state.balance = action.payload;
            })
            .addCase(fetchBankBalance.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create payout
            .addCase(createPayout.pending, (state) => {
                state.loading = true;
            })
            .addCase(createPayout.fulfilled, (state) => {
                state.loading = false;
            })
            .addCase(createPayout.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // ==================== AA REDUCERS ====================
            // Fetch linked accounts
            .addCase(fetchLinkedAccounts.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchLinkedAccounts.fulfilled, (state, action) => {
                state.loading = false;
                state.linkedAccounts = action.payload || [];
            })
            .addCase(fetchLinkedAccounts.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create AA consent
            .addCase(createAAConsent.pending, (state) => {
                state.consentLoading = true;
                state.error = null;
            })
            .addCase(createAAConsent.fulfilled, (state, action) => {
                state.consentLoading = false;
                state.consentUrl = action.payload.redirectUrl;
            })
            .addCase(createAAConsent.rejected, (state, action) => {
                state.consentLoading = false;
                state.error = action.payload as string;
            })
            // Sync AA account
            .addCase(syncAAAccount.pending, (state) => {
                state.syncing = true;
            })
            .addCase(syncAAAccount.fulfilled, (state) => {
                state.syncing = false;
            })
            .addCase(syncAAAccount.rejected, (state, action) => {
                state.syncing = false;
                state.error = action.payload as string;
            })
            // Revoke AA account
            .addCase(revokeAAAccount.fulfilled, (state, action) => {
                state.linkedAccounts = state.linkedAccounts.filter((a) => a.id !== action.payload);
            });
    },
});

export const { clearError, clearConsentUrl, resetBanking } = bankingSlice.actions;
export default bankingSlice.reducer;

