import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { invoiceApi, customerApi, itemApi } from '@/lib/api-client';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customer?: any;
  issueDate: string;
  dueDate: string;
  status: string;
  subtotal: number;
  taxAmount: number;
  total: number;
  totalAmount?: number;
  items?: any[];
  notes?: string;
  createdAt?: string;
  payments?: any[];
  [key: string]: any;
}

interface InvoiceState {
  invoices: Invoice[];
  selectedInvoice: Invoice | null;
  customers: any[];
  items: any[];
  loading: boolean;
  actionLoading: boolean;
  error: string | null;
  lastFetched: number | null; // Cache timestamp
  filters: {
    status: string;
    search: string;
  };
}

const initialState: InvoiceState = {
  invoices: [],
  selectedInvoice: null,
  customers: [],
  items: [],
  loading: false,
  actionLoading: false,
  error: null,
  lastFetched: null,
  filters: {
    status: 'all',
    search: '',
  },
};


// Async thunks with caching
export const fetchInvoices = createAsyncThunk(
  'invoices/fetchAll',
  async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
    try {
      const response = await invoiceApi.getAll();
      return response.data.invoices || response.data || [];
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch invoices');
    }
  }
);

export const fetchInvoiceById = createAsyncThunk(
  'invoices/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await invoiceApi.getById(id);
      return response.data?.invoice || response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch invoice');
    }
  }
);

export const fetchCustomers = createAsyncThunk(
  'invoices/fetchCustomers',
  async (_, { rejectWithValue }) => {
    try {
      const response = await customerApi.getAll();
      return response.data?.customers || response.data || [];
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch customers');
    }
  }
);

export const fetchItems = createAsyncThunk(
  'invoices/fetchItems',
  async (_, { rejectWithValue }) => {
    try {
      const response = await itemApi.getAll();
      return response.data?.items || response.data || [];
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch items');
    }
  }
);

export const createInvoice = createAsyncThunk(
  'invoices/create',
  async (data: any, { rejectWithValue }) => {
    try {
      const response = await invoiceApi.create(data);
      return response.data.invoice || response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create invoice');
    }
  }
);

export const updateInvoice = createAsyncThunk(
  'invoices/update',
  async ({ id, data }: { id: string; data: any }, { rejectWithValue }) => {
    try {
      const response = await invoiceApi.update(id, data);
      return response.data.invoice || response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update invoice');
    }
  }
);

export const deleteInvoice = createAsyncThunk(
  'invoices/delete',
  async (id: string, { rejectWithValue }) => {
    try {
      await invoiceApi.delete(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to delete invoice');
    }
  }
);

export const sendInvoice = createAsyncThunk(
  'invoices/send',
  async (
    { id, channels, template }: { id: string; channels?: 'email' | 'whatsapp' | 'both', template?: 'modern' | 'classic' },
    { rejectWithValue }
  ) => {
    try {
      const response = await invoiceApi.send(id, { channels, template });
      return { id, data: response.data };
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to send invoice');
    }
  }
);

export const downloadInvoice = createAsyncThunk(
  'invoices/download',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await invoiceApi.download(id);

      // Handle new pre-signed URL response format
      if (response.data?.downloadUrl) {
        // Open the pre-signed S3 URL in a new tab for download
        window.open(response.data.downloadUrl, '_blank');
        return { success: true, invoiceNumber: response.data.invoiceNumber };
      }

      // Fallback: Handle legacy blob download (for local files)
      if (response.data instanceof Blob) {
        const blob = response.data;
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `invoice_${id}.pdf`;
        link.click();
        window.URL.revokeObjectURL(url);
        return { success: true };
      }

      return { success: true };
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to download invoice');
    }
  }
);

export const recordPayment = createAsyncThunk(
  'invoices/recordPayment',
  async ({ id, data }: { id: string; data: any }, { rejectWithValue }) => {
    try {
      const response = await invoiceApi.recordPayment(id, data);
      return { id, payment: response.data?.payment || response.data };
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to record payment');
    }
  }
);

const invoiceSlice = createSlice({
  name: 'invoices',
  initialState,
  reducers: {
    setFilters: (state, action: PayloadAction<Partial<InvoiceState['filters']>>) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearFilters: (state) => {
      state.filters = initialState.filters;
    },
    setSelectedInvoice: (state, action: PayloadAction<Invoice | null>) => {
      state.selectedInvoice = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    // Reset cache for company switch (multi-tenant safety)
    resetCache: (state) => {
      state.invoices = [];
      state.selectedInvoice = null;
      state.customers = [];
      state.items = [];
      state.lastFetched = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch invoices
      .addCase(fetchInvoices.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInvoices.fulfilled, (state, action) => {
        state.loading = false;
        state.loading = false;
        const rawInvoices = Array.isArray(action.payload) ? action.payload : [];
        const uniqueInvoices = rawInvoices.filter((inv: any) => inv && typeof inv === 'object' && inv.id);
        // Ensure uniqueness by ID just in case
        const seen = new Set();
        state.invoices = uniqueInvoices.filter((inv: any) => {
          const duplicate = seen.has(inv.id);
          seen.add(inv.id);
          return !duplicate;
        });
        state.lastFetched = Date.now(); // Update cache timestamp
      })
      .addCase(fetchInvoices.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Fetch invoice by ID
      .addCase(fetchInvoiceById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInvoiceById.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedInvoice = action.payload;
      })
      .addCase(fetchInvoiceById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Fetch customers
      .addCase(fetchCustomers.fulfilled, (state, action) => {
        state.customers = Array.isArray(action.payload) ? action.payload : [];
      })
      // Fetch items
      .addCase(fetchItems.fulfilled, (state, action) => {
        state.items = Array.isArray(action.payload) ? action.payload : [];
      })
      // Create invoice
      .addCase(createInvoice.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createInvoice.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
          const exists = state.invoices.some((inv) => inv.id === action.payload.id);
          if (!exists) {
            state.invoices = [action.payload, ...state.invoices];
          }
        }
      })
      .addCase(createInvoice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Update invoice
      .addCase(updateInvoice.fulfilled, (state, action) => {
        if (action.payload) {
          const index = state.invoices.findIndex((inv) => inv.id === action.payload.id);
          if (index !== -1) {
            state.invoices[index] = action.payload;
          }
          if (state.selectedInvoice?.id === action.payload.id) {
            state.selectedInvoice = action.payload;
          }
        }
      })
      // Delete invoice
      .addCase(deleteInvoice.fulfilled, (state, action) => {
        state.invoices = state.invoices.filter((inv) => inv.id !== action.payload);
        if (state.selectedInvoice?.id === action.payload) {
          state.selectedInvoice = null;
        }
      })
      // Send invoice
      .addCase(sendInvoice.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(sendInvoice.fulfilled, (state, action) => {
        state.actionLoading = false;
        const index = state.invoices.findIndex((inv) => inv.id === action.payload.id);
        if (index !== -1) {
          state.invoices[index].status = 'sent';
        }
      })
      .addCase(sendInvoice.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload as string;
      })
      // Download invoice
      .addCase(downloadInvoice.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(downloadInvoice.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(downloadInvoice.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload as string;
      })
      // Record payment
      .addCase(recordPayment.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(recordPayment.fulfilled, (state, action) => {
        state.actionLoading = false;
        const { id, payment } = action.payload;
        const index = state.invoices.findIndex((inv) => inv.id === id);
        if (index !== -1) {
          if (!state.invoices[index].payments) {
            state.invoices[index].payments = [];
          }
          state.invoices[index].payments!.push(payment);
        }
      })
      .addCase(recordPayment.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setFilters, clearFilters, setSelectedInvoice, clearError, resetCache } = invoiceSlice.actions;
export default invoiceSlice.reducer;
