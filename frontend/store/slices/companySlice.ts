import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { companyApi } from '@/lib/api-client';

export interface Company {
  id: string;
  name: string;
  legalName?: string;
  displayName?: string;
  email?: string;
  phone?: string;
  website?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zipcode?: string;
  country?: string;
  gstin?: string;
  pan?: string;
  bannerUrl?: string;
  [key: string]: any;
}

interface CompanyState {
  companies: Company[];
  activeCompany: Company | null;
  loading: boolean;
  error: string | null;
}

const initialState: CompanyState = {
  companies: [],
  activeCompany: null,
  loading: false,
  error: null,
};

// Async thunks
export const fetchCompanies = createAsyncThunk(
  'company/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const response = await companyApi.getList();
      return response.data?.companies || response.data || [];
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch companies');
    }
  }
);

export const createCompany = createAsyncThunk(
  'company/create',
  async (data: any, { rejectWithValue }) => {
    try {
      const response = await companyApi.create(data);
      return response.data?.company || response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create company');
    }
  }
);

export const updateCompany = createAsyncThunk(
  'company/update',
  async ({ id, data }: { id: string; data: any }, { rejectWithValue }) => {
    try {
      const response = await companyApi.update(id, data);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update company');
    }
  }
);

export const deleteCompany = createAsyncThunk(
  'company/delete',
  async (id: string, { rejectWithValue }) => {
    try {
      await companyApi.delete(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to delete company');
    }
  }
);

export const fetchCompanyById = createAsyncThunk(
  'company/fetchById',
  async (companyId: string, { rejectWithValue }) => {
    try {
      const response = await companyApi.getCompany(companyId);
      return response.data?.company || response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch company');
    }
  }
);

export const switchCompany = createAsyncThunk(
  'company/switch',
  async (companyId: string, { rejectWithValue }) => {
    try {
      const response = await companyApi.switch({ companyId });
      return response.data?.company || response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to switch company');
    }
  }
);

const companySlice = createSlice({
  name: 'companies',
  initialState,
  reducers: {
    setActiveCompany: (state, action: PayloadAction<Company | null>) => {
      state.activeCompany = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch companies
      .addCase(fetchCompanies.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCompanies.fulfilled, (state, action) => {
        state.loading = false;
        state.companies = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchCompanies.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Create company
      .addCase(createCompany.fulfilled, (state, action) => {
        if (action.payload) {
          state.companies = [...state.companies, action.payload];
        }
      })
      // Update company
      .addCase(updateCompany.fulfilled, (state, action) => {
        if (action.payload) {
          const index = state.companies.findIndex((c) => c.id === action.payload.id);
          if (index !== -1) {
            state.companies[index] = action.payload;
            if (state.activeCompany?.id === action.payload.id) {
              state.activeCompany = action.payload;
            }
          }
        }
      })
      // Delete company
      .addCase(deleteCompany.fulfilled, (state, action) => {
        state.companies = state.companies.filter((c) => c.id !== action.payload);
        if (state.activeCompany?.id === action.payload) {
          state.activeCompany = null;
        }
      });
  },
});

export const { setActiveCompany } = companySlice.actions;
export default companySlice.reducer;
