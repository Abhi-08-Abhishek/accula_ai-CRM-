import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { customerApi } from '@/lib/api-client';

export interface Customer {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    gstin?: string;
    pan?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipcode?: string;
    country?: string;
    preferredLanguage?: string;
    profileImageUrl?: string;
    createdAt?: string;
    tcsApplicable?: boolean;
    tcsSection?: string;
    tcsRate?: number;
    [key: string]: any;
}

interface CustomerState {
    customers: Customer[];
    selectedCustomer: Customer | null;
    loading: boolean;
    error: string | null;
    lastFetched: number | null; // Cache timestamp
    filters: {
        search: string;
    };
}

const initialState: CustomerState = {
    customers: [],
    selectedCustomer: null,
    loading: false,
    error: null,
    lastFetched: null,
    filters: {
        search: '',
    },
};


// Async thunks with caching
export const fetchCustomers = createAsyncThunk(
    'customers/fetchAll',
    async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
        try {
            const response = await customerApi.getAll();
            return response.data?.customers || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch customers');
        }
    }
);

export const fetchCustomerById = createAsyncThunk(
    'customers/fetchById',
    async (id: string, { rejectWithValue }) => {
        try {
            const response = await customerApi.getById(id);
            return response.data?.customer || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch customer');
        }
    }
);

export const createCustomer = createAsyncThunk(
    'customers/create',
    async (data: Partial<Customer>, { rejectWithValue }) => {
        try {
            const response = await customerApi.create(data);
            return response.data?.customer || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create customer');
        }
    }
);

export const updateCustomer = createAsyncThunk(
    'customers/update',
    async ({ id, data }: { id: string; data: Partial<Customer> }, { rejectWithValue }) => {
        try {
            const response = await customerApi.update(id, data);
            return response.data?.customer || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update customer');
        }
    }
);

export const deleteCustomer = createAsyncThunk(
    'customers/delete',
    async (id: string, { rejectWithValue }) => {
        try {
            await customerApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete customer');
        }
    }
);

const customerSlice = createSlice({
    name: 'customers',
    initialState,
    reducers: {
        setFilters: (state, action: PayloadAction<Partial<CustomerState['filters']>>) => {
            state.filters = { ...state.filters, ...action.payload };
        },
        clearFilters: (state) => {
            state.filters = initialState.filters;
        },
        setSelectedCustomer: (state, action: PayloadAction<Customer | null>) => {
            state.selectedCustomer = action.payload;
        },
        clearError: (state) => {
            state.error = null;
        },
        // Reset cache for company switch (multi-tenant safety)
        resetCache: (state) => {
            state.customers = [];
            state.selectedCustomer = null;
            state.lastFetched = null;
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch all customers
            .addCase(fetchCustomers.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchCustomers.fulfilled, (state, action) => {
                state.loading = false;
                state.customers = Array.isArray(action.payload) ? action.payload : [];
                state.lastFetched = Date.now();
            })
            .addCase(fetchCustomers.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Fetch by ID
            .addCase(fetchCustomerById.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchCustomerById.fulfilled, (state, action) => {
                state.loading = false;
                state.selectedCustomer = action.payload;
            })
            .addCase(fetchCustomerById.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create customer
            .addCase(createCustomer.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createCustomer.fulfilled, (state, action) => {
                state.loading = false;
                if (action.payload) {
                    state.customers = [action.payload, ...state.customers];
                }
            })
            .addCase(createCustomer.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Update customer
            .addCase(updateCustomer.fulfilled, (state, action) => {
                if (action.payload) {
                    const index = state.customers.findIndex((c) => c.id === action.payload.id);
                    if (index !== -1) {
                        state.customers[index] = action.payload;
                    }
                    if (state.selectedCustomer?.id === action.payload.id) {
                        state.selectedCustomer = action.payload;
                    }
                }
            })
            // Delete customer
            .addCase(deleteCustomer.fulfilled, (state, action) => {
                state.customers = state.customers.filter((c) => c.id !== action.payload);
                if (state.selectedCustomer?.id === action.payload) {
                    state.selectedCustomer = null;
                }
            });
    },
});

export const { setFilters, clearFilters, setSelectedCustomer, clearError, resetCache } = customerSlice.actions;
export default customerSlice.reducer;
