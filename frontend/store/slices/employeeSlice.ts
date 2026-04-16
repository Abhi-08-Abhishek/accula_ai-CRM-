import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { employeeDataApi, employeeAuthApi } from '@/lib/api-client';

// Types
interface Employee {
    id: string;
    name: string;
    email: string;
    employeeId: string;
    role?: string;
    teams?: any[];
}

interface Customer {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    gstNumber?: string;
    profileImageUrl?: string;
}

interface Product {
    id: string;
    name: string;
    description?: string;
    price: number;
    unit?: string;
    hsnCode?: string;
}

interface EmployeeState {
    profile: Employee | null;
    customers: Customer[];
    products: Product[];
    loading: boolean;
    customersLoading: boolean;
    productsLoading: boolean;
    error: string | null;
    lastCustomersFetch: number | null;
    lastProductsFetch: number | null;
}

const initialState: EmployeeState = {
    profile: null,
    customers: [],
    products: [],
    loading: false,
    customersLoading: false,
    productsLoading: false,
    error: null,
    lastCustomersFetch: null,
    lastProductsFetch: null,
};


// Thunks
export const fetchEmployeeProfile = createAsyncThunk(
    'employee/fetchProfile',
    async (_, { rejectWithValue }) => {
        try {
            const response = await employeeAuthApi.getProfile();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch profile');
        }
    }
);

export const fetchEmployeeCustomers = createAsyncThunk(
    'employee/fetchCustomers',
    async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
        try {
            const response = await employeeDataApi.customers.getAll();
            return response.data.data || response.data.customers || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch customers');
        }
    }
);

export const createEmployeeCustomer = createAsyncThunk(
    'employee/createCustomer',
    async (data: Partial<Customer>, { rejectWithValue }) => {
        try {
            const response = await employeeDataApi.customers.create(data);
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create customer');
        }
    }
);

export const updateEmployeeCustomer = createAsyncThunk(
    'employee/updateCustomer',
    async ({ id, data }: { id: string; data: Partial<Customer> }, { rejectWithValue }) => {
        try {
            const response = await employeeDataApi.customers.update(id, data);
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update customer');
        }
    }
);

export const deleteEmployeeCustomer = createAsyncThunk(
    'employee/deleteCustomer',
    async (id: string, { rejectWithValue }) => {
        try {
            await employeeDataApi.customers.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete customer');
        }
    }
);

export const fetchEmployeeProducts = createAsyncThunk(
    'employee/fetchProducts',
    async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
        try {
            const response = await employeeDataApi.products.getAll();
            return response.data.data || response.data.products || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch products');
        }
    }
);

// Slice
const employeeSlice = createSlice({
    name: 'employee',
    initialState,
    reducers: {
        clearEmployeeError(state) {
            state.error = null;
        },
        resetEmployeeState() {
            return initialState;
        },
        setEmployeeProfile(state, action: PayloadAction<Employee | null>) {
            state.profile = action.payload;
        },
    },
    extraReducers: (builder) => {
        // Fetch Profile
        builder
            .addCase(fetchEmployeeProfile.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchEmployeeProfile.fulfilled, (state, action) => {
                state.loading = false;
                state.profile = action.payload;
            })
            .addCase(fetchEmployeeProfile.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Fetch Customers
        builder
            .addCase(fetchEmployeeCustomers.pending, (state) => {
                state.customersLoading = true;
                state.error = null;
            })
            .addCase(fetchEmployeeCustomers.fulfilled, (state, action) => {
                state.customersLoading = false;
                state.customers = action.payload;
                state.lastCustomersFetch = Date.now();
            })
            .addCase(fetchEmployeeCustomers.rejected, (state, action) => {
                state.customersLoading = false;
                state.error = action.payload as string;
            });

        // Create Customer
        builder
            .addCase(createEmployeeCustomer.pending, (state) => {
                state.customersLoading = true;
                state.error = null;
            })
            .addCase(createEmployeeCustomer.fulfilled, (state, action) => {
                state.customersLoading = false;
                state.customers.push(action.payload);
            })
            .addCase(createEmployeeCustomer.rejected, (state, action) => {
                state.customersLoading = false;
                state.error = action.payload as string;
            });

        // Update Customer
        builder
            .addCase(updateEmployeeCustomer.fulfilled, (state, action) => {
                const index = state.customers.findIndex(c => c.id === action.payload.id);
                if (index !== -1) {
                    state.customers[index] = action.payload;
                }
            });

        // Delete Customer
        builder
            .addCase(deleteEmployeeCustomer.fulfilled, (state, action) => {
                state.customers = state.customers.filter(c => c.id !== action.payload);
            });

        // Fetch Products
        builder
            .addCase(fetchEmployeeProducts.pending, (state) => {
                state.productsLoading = true;
                state.error = null;
            })
            .addCase(fetchEmployeeProducts.fulfilled, (state, action) => {
                state.productsLoading = false;
                state.products = action.payload;
                state.lastProductsFetch = Date.now();
            })
            .addCase(fetchEmployeeProducts.rejected, (state, action) => {
                state.productsLoading = false;
                state.error = action.payload as string;
            });
    },
});

export const { clearEmployeeError, resetEmployeeState, setEmployeeProfile } = employeeSlice.actions;

// Selectors
export const selectEmployeeProfile = (state: { employee: EmployeeState }) => state.employee.profile;
export const selectEmployeeCustomers = (state: { employee: EmployeeState }) => state.employee.customers;
export const selectEmployeeProducts = (state: { employee: EmployeeState }) => state.employee.products;
export const selectEmployeeLoading = (state: { employee: EmployeeState }) => state.employee.loading;
export const selectEmployeeCustomersLoading = (state: { employee: EmployeeState }) => state.employee.customersLoading;
export const selectEmployeeProductsLoading = (state: { employee: EmployeeState }) => state.employee.productsLoading;
export const selectEmployeeError = (state: { employee: EmployeeState }) => state.employee.error;

export default employeeSlice.reducer;
