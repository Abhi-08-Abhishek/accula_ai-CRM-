import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { itemApi } from '@/lib/api-client';

export interface Product {
    id: string;
    name: string;
    description?: string;
    sku?: string;
    hsnCode?: string;
    sacCode?: string;
    unit?: string;
    rate: number;
    gstRate: number;
    type?: 'goods' | 'services';
    category?: string;
    isActive?: boolean;
    createdAt?: string;
    [key: string]: any;
}

interface ProductState {
    products: Product[];
    selectedProduct: Product | null;
    loading: boolean;
    error: string | null;
    lastFetched: number | null; // Cache timestamp
    filters: {
        search: string;
        type: 'all' | 'goods' | 'services';
        category: string;
    };
}

const initialState: ProductState = {
    products: [],
    selectedProduct: null,
    loading: false,
    error: null,
    lastFetched: null,
    filters: {
        search: '',
        type: 'all',
        category: 'all',
    },
};


// Async thunks with caching
export const fetchProducts = createAsyncThunk(
    'products/fetchAll',
    async (options: { force?: boolean; params?: any } = {}, { getState, rejectWithValue }) => {
        try {
            const response = await itemApi.getAll(options.params || {});
            return response.data?.items || response.data?.products || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch products');
        }
    }
);

export const fetchProductById = createAsyncThunk(
    'products/fetchById',
    async (id: string, { rejectWithValue }) => {
        try {
            const response = await itemApi.getById(id);
            return response.data?.item || response.data?.product || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch product');
        }
    }
);

export const createProduct = createAsyncThunk(
    'products/create',
    async (data: Partial<Product>, { rejectWithValue }) => {
        try {
            const response = await itemApi.create(data);
            return response.data?.item || response.data?.product || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create product');
        }
    }
);

export const updateProduct = createAsyncThunk(
    'products/update',
    async ({ id, data }: { id: string; data: Partial<Product> }, { rejectWithValue }) => {
        try {
            const response = await itemApi.update(id, data);
            return response.data?.item || response.data?.product || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update product');
        }
    }
);

export const deleteProduct = createAsyncThunk(
    'products/delete',
    async (id: string, { rejectWithValue }) => {
        try {
            await itemApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete product');
        }
    }
);

const productSlice = createSlice({
    name: 'products',
    initialState,
    reducers: {
        setFilters: (state, action: PayloadAction<Partial<ProductState['filters']>>) => {
            state.filters = { ...state.filters, ...action.payload };
        },
        clearFilters: (state) => {
            state.filters = initialState.filters;
        },
        setSelectedProduct: (state, action: PayloadAction<Product | null>) => {
            state.selectedProduct = action.payload;
        },
        clearError: (state) => {
            state.error = null;
        },
        // Reset cache for company switch (multi-tenant safety)
        resetCache: (state) => {
            state.products = [];
            state.selectedProduct = null;
            state.lastFetched = null;
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch all products
            .addCase(fetchProducts.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchProducts.fulfilled, (state, action) => {
                state.loading = false;
                state.products = Array.isArray(action.payload) ? action.payload : [];
                state.lastFetched = Date.now();
            })
            .addCase(fetchProducts.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Fetch by ID
            .addCase(fetchProductById.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchProductById.fulfilled, (state, action) => {
                state.loading = false;
                state.selectedProduct = action.payload;
            })
            .addCase(fetchProductById.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create product
            .addCase(createProduct.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createProduct.fulfilled, (state, action) => {
                state.loading = false;
                if (action.payload) {
                    state.products = [action.payload, ...state.products];
                }
            })
            .addCase(createProduct.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Update product
            .addCase(updateProduct.fulfilled, (state, action) => {
                if (action.payload) {
                    const index = state.products.findIndex((p) => p.id === action.payload.id);
                    if (index !== -1) {
                        state.products[index] = action.payload;
                    }
                    if (state.selectedProduct?.id === action.payload.id) {
                        state.selectedProduct = action.payload;
                    }
                }
            })
            // Delete product
            .addCase(deleteProduct.fulfilled, (state, action) => {
                state.products = state.products.filter((p) => p.id !== action.payload);
                if (state.selectedProduct?.id === action.payload) {
                    state.selectedProduct = null;
                }
            });
    },
});

export const { setFilters, clearFilters, setSelectedProduct, clearError, resetCache } = productSlice.actions;
export default productSlice.reducer;
