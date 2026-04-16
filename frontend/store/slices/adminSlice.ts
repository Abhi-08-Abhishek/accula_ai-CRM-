import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import {
    adminCompanyApi, adminSubscriptionApi, adminPlanApi, adminReviewApi,
    adminUserApi, adminEmployeeApi, adminTeamApi
} from '@/lib/admin-api';

// Types
interface AdminStats {
    totalCompanies: number;
    totalUsers: number;
    totalEmployees: number;
    trialCompanies: number;
    paidCompanies: number;
    activeSubscriptions: number;
}

interface Company {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    userCount: number;
    employeeCount: number;
    invoiceCount: number;
    poCount: number;
    subscription: {
        id: string;
        status: string;
        planName: string;
        planType: string;
        currentPeriodEnd: string;
    } | null;
}

interface Plan {
    id: string;
    name: string;
    displayName?: string;
    description: string;
    price: number;
    planType: string;
    billingCycle?: string;
    features: any;
    maxUsers: number;
    maxCompanies?: number;
    maxEmployees?: number;
    isActive: boolean;
}

interface Subscription {
    id: string;
    companyId: string;
    companyName: string;
    planName: string;
    planType: string;
    status: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    price: number;
}

interface Review {
    id: string;
    userName: string;
    companyName: string;
    rating: number;
    comment: string;
    isApproved: boolean;
    isPublished: boolean;
    createdAt: string;
}

interface Enquiry {
    id: string;
    name: string;
    email: string;
    phone?: string;
    company?: string;
    message: string;
    status: 'New' | 'Contacted' | 'Resolved' | 'Closed';
    createdAt: string;
    updatedAt: string;
}

interface AdminUser {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    companyCount: number;
    companies: { id: string; name: string; role: string }[];
    primaryCompany: string;
}

interface AdminEmployee {
    id: string;
    name: string;
    email: string;
    employeeId?: string;
    createdAt: string;
    companyId: string;
    companyName: string;
    teams: string[];
    teamCount: number;
}

interface AdminTeam {
    id: string;
    name: string;
    description?: string;
    createdAt: string;
    companyId: string;
    companyName: string;
    memberCount: number;
    createdBy: string;
}

interface AdminState {
    stats: AdminStats | null;
    companies: Company[];
    trialCompanies: Company[];
    paidCompanies: Company[];
    users: AdminUser[];
    employees: AdminEmployee[];
    teams: AdminTeam[];
    plans: Plan[];
    subscriptions: Subscription[];
    reviews: Review[];
    enquiries: Enquiry[];
    enquiriesLoading: boolean;
    usersLoading: boolean;
    employeesLoading: boolean;
    teamsLoading: boolean;
    loading: boolean;
    error: string | null;
}

const GATEWAY_URL = process.env.NEXT_PUBLIC_API_URL;

const initialState: AdminState = {
    stats: null,
    companies: [],
    trialCompanies: [],
    paidCompanies: [],
    users: [],
    employees: [],
    teams: [],
    plans: [],
    subscriptions: [],
    reviews: [],
    enquiries: [],
    enquiriesLoading: false,
    usersLoading: false,
    employeesLoading: false,
    teamsLoading: false,
    loading: false,
    error: null,
};

// Thunks
export const fetchAdminDashboardData = createAsyncThunk(
    'admin/fetchDashboardData',
    async (_, { rejectWithValue }) => {
        try {
            const [statsRes, companiesRes, trialRes, paidRes, plansRes, subsRes] = await Promise.all([
                adminCompanyApi.getStats(),
                adminCompanyApi.getAll({ limit: 50 }),
                adminCompanyApi.getTrial({ limit: 50 }),
                adminCompanyApi.getPaid({ limit: 50 }),
                adminPlanApi.getAll(),
                adminSubscriptionApi.getAll({ limit: 50 }),
            ]);

            // Transform subscriptions data
            const subs = (subsRes.data?.subscriptions || []).map((s: any) => ({
                id: s.id,
                companyId: s.companyId,
                companyName: s.company?.name || 'N/A',
                planName: s.plan?.name || 'N/A',
                planType: s.plan?.planType || 'N/A',
                status: s.status,
                currentPeriodStart: s.currentPeriodStart,
                currentPeriodEnd: s.currentPeriodEnd,
                price: s.plan?.price || 0,
            }));

            return {
                stats: statsRes.data,
                companies: companiesRes.data,
                trialCompanies: trialRes.data,
                paidCompanies: paidRes.data,
                plans: plansRes.data || [],
                subscriptions: subs,
            };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to load dashboard data');
        }
    }
);

export const activateSubscription = createAsyncThunk(
    'admin/activateSubscription',
    async (subscriptionId: string, { rejectWithValue }) => {
        try {
            await adminSubscriptionApi.activate(subscriptionId);
            return subscriptionId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to activate subscription');
        }
    }
);

export const suspendSubscription = createAsyncThunk(
    'admin/suspendSubscription',
    async (subscriptionId: string, { rejectWithValue }) => {
        try {
            await adminSubscriptionApi.suspend(subscriptionId);
            return subscriptionId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to suspend subscription');
        }
    }
);

export const createAdminPlan = createAsyncThunk(
    'admin/createPlan',
    async (data: Parameters<typeof adminPlanApi.create>[0], { rejectWithValue }) => {
        try {
            const response = await adminPlanApi.create(data);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create plan');
        }
    }
);

export const updateAdminPlan = createAsyncThunk(
    'admin/updatePlan',
    async ({ id, data }: { id: string; data: Parameters<typeof adminPlanApi.update>[1] }, { rejectWithValue }) => {
        try {
            const response = await adminPlanApi.update(id, data);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update plan');
        }
    }
);

export const deleteAdminPlan = createAsyncThunk(
    'admin/deletePlan',
    async (id: string, { rejectWithValue }) => {
        try {
            await adminPlanApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete plan');
        }
    }
);

export const fetchAdminReviews = createAsyncThunk(
    'admin/fetchReviews',
    async (params: Parameters<typeof adminReviewApi.getAll>[0], { rejectWithValue }) => {
        try {
            const response = await adminReviewApi.getAll(params);
            return response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch reviews');
        }
    }
);

export const updateAdminReview = createAsyncThunk(
    'admin/updateReview',
    async ({ id, data }: { id: string; data: Parameters<typeof adminReviewApi.update>[1] }, { rejectWithValue }) => {
        try {
            const response = await adminReviewApi.update(id, data);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update review');
        }
    }
);

export const deleteAdminReview = createAsyncThunk(
    'admin/deleteReview',
    async (id: string, { rejectWithValue }) => {
        try {
            await adminReviewApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete review');
        }
    }
);

// Enquiry thunks
export const fetchAdminEnquiries = createAsyncThunk(
    'admin/fetchEnquiries',
    async (filter: string | undefined, { rejectWithValue }) => {
        try {
            const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null;
            const url = filter ? `${GATEWAY_URL}/v1/enquiries?status=${filter}` : `${GATEWAY_URL}/v1/enquiries`;
            const response = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await response.json();
            if (data.success) {
                return data.data;
            }
            return [];
        } catch (error: any) {
            return rejectWithValue(error.message || 'Failed to fetch enquiries');
        }
    }
);

export const updateAdminEnquiryStatus = createAsyncThunk(
    'admin/updateEnquiryStatus',
    async ({ id, status }: { id: string; status: string }, { rejectWithValue }) => {
        try {
            const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null;
            const response = await fetch(`${GATEWAY_URL}/v1/enquiries/${id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ status }),
            });
            const data = await response.json();
            if (data.success) {
                return { id, status };
            }
            throw new Error(data.message || 'Failed to update status');
        } catch (error: any) {
            return rejectWithValue(error.message || 'Failed to update enquiry status');
        }
    }
);

export const deleteAdminEnquiry = createAsyncThunk(
    'admin/deleteEnquiry',
    async (id: string, { rejectWithValue }) => {
        try {
            const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null;
            const response = await fetch(`${GATEWAY_URL}/v1/enquiries/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await response.json();
            if (data.success) {
                return id;
            }
            throw new Error(data.message || 'Failed to delete enquiry');
        } catch (error: any) {
            return rejectWithValue(error.message || 'Failed to delete enquiry');
        }
    }
);

// ========== Users & Employees Management ==========

export const fetchAdminUsers = createAsyncThunk(
    'admin/fetchUsers',
    async (params: { page?: number; limit?: number; search?: string } = {}, { rejectWithValue }) => {
        try {
            const response = await adminUserApi.getAll(params);
            return response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch users');
        }
    }
);

export const fetchAdminEmployees = createAsyncThunk(
    'admin/fetchEmployees',
    async (params: { page?: number; limit?: number; search?: string } = {}, { rejectWithValue }) => {
        try {
            const response = await adminEmployeeApi.getAll(params);
            return response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch employees');
        }
    }
);

export const deleteAdminCompany = createAsyncThunk(
    'admin/deleteCompany',
    async (id: string, { rejectWithValue }) => {
        try {
            await adminCompanyApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete company');
        }
    }
);

export const deleteAdminUser = createAsyncThunk(
    'admin/deleteUser',
    async (id: string, { rejectWithValue }) => {
        try {
            await adminUserApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete user');
        }
    }
);

export const deleteAdminEmployee = createAsyncThunk(
    'admin/deleteEmployee',
    async (id: string, { rejectWithValue }) => {
        try {
            await adminEmployeeApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete employee');
        }
    }
);

// Team thunks
export const fetchAdminTeams = createAsyncThunk(
    'admin/fetchTeams',
    async (params: { page?: number; limit?: number; search?: string } = {}, { rejectWithValue }) => {
        try {
            const response = await adminTeamApi.getAll(params);
            return response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch teams');
        }
    }
);

export const createAdminTeam = createAsyncThunk(
    'admin/createTeam',
    async (data: { companyId: string; name: string; description?: string }, { rejectWithValue }) => {
        try {
            const response = await adminTeamApi.create(data);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create team');
        }
    }
);

export const deleteAdminTeam = createAsyncThunk(
    'admin/deleteTeam',
    async (id: string, { rejectWithValue }) => {
        try {
            await adminTeamApi.delete(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete team');
        }
    }
);

// Slice
const adminSlice = createSlice({
    name: 'admin',
    initialState,
    reducers: {
        clearAdminError(state) {
            state.error = null;
        },
        resetAdminState() {
            return initialState;
        },
    },
    extraReducers: (builder) => {
        // Fetch Dashboard Data
        builder
            .addCase(fetchAdminDashboardData.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchAdminDashboardData.fulfilled, (state, action) => {
                state.loading = false;
                state.stats = action.payload.stats;
                state.companies = action.payload.companies;
                state.trialCompanies = action.payload.trialCompanies;
                state.paidCompanies = action.payload.paidCompanies;
                state.plans = action.payload.plans;
                state.subscriptions = action.payload.subscriptions;
            })
            .addCase(fetchAdminDashboardData.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Activate/Suspend Subscription
        builder
            .addCase(activateSubscription.fulfilled, (state, action) => {
                const sub = state.subscriptions.find(s => s.id === action.payload);
                if (sub) sub.status = 'Active';
            })
            .addCase(suspendSubscription.fulfilled, (state, action) => {
                const sub = state.subscriptions.find(s => s.id === action.payload);
                if (sub) sub.status = 'Suspended';
            });

        // Plan CRUD
        builder
            .addCase(createAdminPlan.fulfilled, (state, action) => {
                state.plans.push(action.payload);
            })
            .addCase(updateAdminPlan.fulfilled, (state, action) => {
                const index = state.plans.findIndex(p => p.id === action.payload.id);
                if (index !== -1) state.plans[index] = action.payload;
            })
            .addCase(deleteAdminPlan.fulfilled, (state, action) => {
                state.plans = state.plans.filter(p => p.id !== action.payload);
            });

        // Reviews
        builder
            .addCase(fetchAdminReviews.fulfilled, (state, action) => {
                state.reviews = action.payload;
            })
            .addCase(updateAdminReview.fulfilled, (state, action) => {
                const index = state.reviews.findIndex(r => r.id === action.payload.id);
                if (index !== -1) state.reviews[index] = action.payload;
            })
            .addCase(deleteAdminReview.fulfilled, (state, action) => {
                state.reviews = state.reviews.filter(r => r.id !== action.payload);
            });

        // Enquiries
        builder
            .addCase(fetchAdminEnquiries.pending, (state) => {
                state.enquiriesLoading = true;
            })
            .addCase(fetchAdminEnquiries.fulfilled, (state, action) => {
                state.enquiriesLoading = false;
                state.enquiries = action.payload;
            })
            .addCase(fetchAdminEnquiries.rejected, (state) => {
                state.enquiriesLoading = false;
            })
            .addCase(updateAdminEnquiryStatus.fulfilled, (state, action) => {
                const enquiry = state.enquiries.find(e => e.id === action.payload.id);
                if (enquiry) enquiry.status = action.payload.status as any;
            })
            .addCase(deleteAdminEnquiry.fulfilled, (state, action) => {
                state.enquiries = state.enquiries.filter(e => e.id !== action.payload);
            });

        // Users Management
        builder
            .addCase(fetchAdminUsers.pending, (state) => {
                state.usersLoading = true;
            })
            .addCase(fetchAdminUsers.fulfilled, (state, action) => {
                state.usersLoading = false;
                state.users = action.payload;
            })
            .addCase(fetchAdminUsers.rejected, (state) => {
                state.usersLoading = false;
            })
            .addCase(deleteAdminUser.fulfilled, (state, action) => {
                state.users = state.users.filter(u => u.id !== action.payload);
            });

        // Employees Management
        builder
            .addCase(fetchAdminEmployees.pending, (state) => {
                state.employeesLoading = true;
            })
            .addCase(fetchAdminEmployees.fulfilled, (state, action) => {
                state.employeesLoading = false;
                state.employees = action.payload;
            })
            .addCase(fetchAdminEmployees.rejected, (state) => {
                state.employeesLoading = false;
            })
            .addCase(deleteAdminEmployee.fulfilled, (state, action) => {
                state.employees = state.employees.filter(e => e.id !== action.payload);
            });

        // Teams Management
        builder
            .addCase(fetchAdminTeams.pending, (state) => {
                state.teamsLoading = true;
            })
            .addCase(fetchAdminTeams.fulfilled, (state, action) => {
                state.teamsLoading = false;
                state.teams = action.payload;
            })
            .addCase(fetchAdminTeams.rejected, (state) => {
                state.teamsLoading = false;
            })
            .addCase(createAdminTeam.fulfilled, (state, action) => {
                state.teams.unshift(action.payload);
            })
            .addCase(deleteAdminTeam.fulfilled, (state, action) => {
                state.teams = state.teams.filter(t => t.id !== action.payload);
            });

        // Company Delete
        builder
            .addCase(deleteAdminCompany.fulfilled, (state, action) => {
                state.companies = state.companies.filter(c => c.id !== action.payload);
                state.trialCompanies = state.trialCompanies.filter(c => c.id !== action.payload);
                state.paidCompanies = state.paidCompanies.filter(c => c.id !== action.payload);
            });
    },
});

export const { clearAdminError, resetAdminState } = adminSlice.actions;

// Selectors
export const selectAdminStats = (state: { admin: AdminState }) => state.admin.stats;
export const selectAdminCompanies = (state: { admin: AdminState }) => state.admin.companies;
export const selectAdminTrialCompanies = (state: { admin: AdminState }) => state.admin.trialCompanies;
export const selectAdminPaidCompanies = (state: { admin: AdminState }) => state.admin.paidCompanies;
export const selectAdminUsers = (state: { admin: AdminState }) => state.admin.users;
export const selectAdminEmployees = (state: { admin: AdminState }) => state.admin.employees;
export const selectAdminTeams = (state: { admin: AdminState }) => state.admin.teams;
export const selectAdminUsersLoading = (state: { admin: AdminState }) => state.admin.usersLoading;
export const selectAdminEmployeesLoading = (state: { admin: AdminState }) => state.admin.employeesLoading;
export const selectAdminTeamsLoading = (state: { admin: AdminState }) => state.admin.teamsLoading;
export const selectAdminPlans = (state: { admin: AdminState }) => state.admin.plans;
export const selectAdminSubscriptions = (state: { admin: AdminState }) => state.admin.subscriptions;
export const selectAdminReviews = (state: { admin: AdminState }) => state.admin.reviews;
export const selectAdminEnquiries = (state: { admin: AdminState }) => state.admin.enquiries;
export const selectAdminEnquiriesLoading = (state: { admin: AdminState }) => state.admin.enquiriesLoading;
export const selectAdminLoading = (state: { admin: AdminState }) => state.admin.loading;
export const selectAdminError = (state: { admin: AdminState }) => state.admin.error;

export default adminSlice.reducer;
