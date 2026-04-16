import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { subscriptionApi, planApi, billingApi } from '@/lib/api-client';

// Types
export interface SubscriptionUsage {
    used: number;
    limit: number | null;
    unlimited: boolean;
}

export interface SubscriptionData {
    id: string;
    status: string;
    planName: string;
    planType: string;
    price: number;
    currentPeriodEnd: string | null;
    trialEnd: string | null;
}


export interface UsageData {
    invoices: SubscriptionUsage;
    companies: SubscriptionUsage;
    users: SubscriptionUsage;
    teams: SubscriptionUsage;
}

export interface SubscriptionPlan {
    id: string;
    name: string;
    displayName: string;
    description: string;
    planType: string;
    billingCycle: string;
    price: number;
    currency: string;
    features: Record<string, any>;
    maxUsers: number | null;
    maxCompanies: number | null;
    maxInvoices: number | null;
    maxTeams: number | null;
}

interface BillingInvoice {
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    status: string;
    createdAt: string;
    billingPeriodStart: string;
    billingPeriodEnd: string;
}

interface SubscriptionState {
    subscription: SubscriptionData | null;
    usage: UsageData | null;
    features: Record<string, any>;
    limits: {
        maxInvoices: number | null;
        maxCompanies: number | null;
        maxUsers: number | null;
        maxTeams: number | null;
    };
    plans: SubscriptionPlan[];
    billingInvoices: BillingInvoice[];
    billingLoading: boolean;
    loading: boolean;
    usageLoading: boolean;
    error: string | null;
    lastFetched: number | null; // Timestamp for cache management
}

const GATEWAY_URL = process.env.NEXT_PUBLIC_API_URL;

const initialState: SubscriptionState = {
    subscription: null,
    usage: null,
    features: {},
    limits: {
        maxInvoices: null,
        maxCompanies: null,
        maxUsers: null,
        maxTeams: null,
    },
    plans: [],
    billingInvoices: [],
    billingLoading: false,
    loading: false,
    usageLoading: false,
    error: null,
    lastFetched: null,
};


// Async thunks with caching
export const fetchSubscription = createAsyncThunk(
    'subscription/fetchCurrent',
    async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
        try {
            const response = await subscriptionApi.getCurrent();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch subscription');
        }
    }
);

export const fetchUsage = createAsyncThunk(
    'subscription/fetchUsage',
    async (_, { rejectWithValue }) => {
        try {
            const response = await subscriptionApi.getUsage();
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch usage');
        }
    }
);

export const fetchPlans = createAsyncThunk(
    'subscription/fetchPlans',
    async (_, { rejectWithValue }) => {
        try {
            const response = await planApi.getAll();
            return response.data.data || response.data.plans || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch plans');
        }
    }
);

export const upgradeSubscription = createAsyncThunk(
    'subscription/upgrade',
    async (planId: string, { rejectWithValue }) => {
        try {
            const response = await subscriptionApi.upgrade({ planId });
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to upgrade subscription');
        }
    }
);

export const fetchBillingInvoices = createAsyncThunk(
    'subscription/fetchBillingInvoices',
    async (_, { rejectWithValue }) => {
        try {
            const response = await billingApi.getInvoices();
            return response.data.data || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch billing invoices');
        }
    }
);

export const createPaymentOrder = createAsyncThunk(
    'subscription/createPaymentOrder',
    async (data: { planId: string; amount: number; companyId?: string }, { rejectWithValue }) => {
        try {
            const response = await billingApi.createOrder(data);
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create payment order');
        }
    }
);

export const verifyPaymentThunk = createAsyncThunk(
    'subscription/verifyPayment',
    async (data: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
        companyId?: string;
        planId?: string;      // Primary - plan ID from database
        planType?: string;    // Fallback - for backwards compatibility
    }, { rejectWithValue }) => {
        try {
            const response = await billingApi.verifyPayment(data);
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Payment verification failed');
        }
    }
);

export const activateTrialThunk = createAsyncThunk(
    'subscription/activateTrial',
    async (data: { planType: string; companyId: string; companyName?: string }, { rejectWithValue }) => {
        try {
            const response = await billingApi.activateTrial(data);
            return response.data.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to activate trial');
        }
    }
);

export const downloadBillingInvoiceThunk = createAsyncThunk(
    'subscription/downloadBillingInvoice',
    async ({ invoiceId, invoiceNumber }: { invoiceId: string; invoiceNumber: string }, { rejectWithValue }) => {
        try {
            const response = await billingApi.downloadInvoice(invoiceId);
            const data = response.data;

            // Handle S3 pre-signed URL response
            const downloadUrl = data.downloadUrl || data.data?.downloadUrl || data.url || data.data?.url;
            if (downloadUrl) {
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                return { success: true };
            }

            return rejectWithValue('No download URL in response');
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to download invoice');
        }
    }
);

// Slice
const subscriptionSlice = createSlice({
    name: 'subscription',
    initialState,
    reducers: {
        clearSubscriptionError: (state) => {
            state.error = null;
        },
        resetSubscription: () => initialState,
        resetCache: (state) => {
            state.lastFetched = null;
        },
    },
    extraReducers: (builder) => {
        // Fetch subscription
        builder
            .addCase(fetchSubscription.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchSubscription.fulfilled, (state, action) => {
                state.loading = false;
                const payload = action.payload;

                // Check if this is already-processed cached data (has planName but no plan object)
                // vs fresh API data (has plan object that needs processing)
                if (payload && payload.planName && !payload.plan) {
                    // This is cached/already-processed data, use it directly
                    state.subscription = payload;
                } else {
                    // This is fresh API data, extract plan details
                    const plan = payload?.plan || {};
                    state.subscription = {
                        id: payload?.id,
                        status: payload?.status,
                        planName: plan.displayName || plan.name || payload?.planName || (payload?.status === 'Trialing' ? 'Free Trial' : 'Unknown'),
                        planType: plan.planType || payload?.planType || 'Unknown',
                        price: plan.price ?? payload?.price ?? 0,
                        currentPeriodEnd: payload?.currentPeriodEnd,
                        trialEnd: payload?.trialEnd,
                    };
                    state.features = plan.features || payload?.features || {};
                    state.limits = {
                        maxInvoices: plan.maxInvoices ?? payload?.maxInvoices,
                        maxCompanies: plan.maxCompanies ?? payload?.maxCompanies,
                        maxUsers: plan.maxUsers ?? payload?.maxUsers,
                        maxTeams: plan.maxTeams ?? payload?.maxTeams,
                    };
                }
                state.lastFetched = Date.now(); // Update cache timestamp
            })
            .addCase(fetchSubscription.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Fetch usage
        builder
            .addCase(fetchUsage.pending, (state) => {
                state.usageLoading = true;
            })
            .addCase(fetchUsage.fulfilled, (state, action) => {
                state.usageLoading = false;
                // Properly extract plan data from subscription
                const subscriptionData = action.payload.subscription || {};
                const plan = subscriptionData.plan || {};
                state.subscription = {
                    id: subscriptionData.id,
                    status: subscriptionData.status,
                    planName: plan.displayName || plan.name || subscriptionData.planName || (subscriptionData.status === 'Trialing' ? 'Free Trial' : 'Unknown'),
                    planType: plan.planType || subscriptionData.planType || 'Unknown',
                    price: plan.price ?? subscriptionData.price ?? 0,
                    currentPeriodEnd: subscriptionData.currentPeriodEnd,
                    trialEnd: subscriptionData.trialEnd,
                };
                state.usage = action.payload.usage;
                state.features = plan.features || action.payload.features || {};
                state.limits = action.payload.limits || {
                    maxInvoices: plan.maxInvoices,
                    maxCompanies: plan.maxCompanies,
                    maxUsers: plan.maxUsers,
                    maxTeams: plan.maxTeams,
                };
            })
            .addCase(fetchUsage.rejected, (state, action) => {
                state.usageLoading = false;
                state.error = action.payload as string;
            });

        // Fetch plans
        builder
            .addCase(fetchPlans.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchPlans.fulfilled, (state, action) => {
                state.loading = false;
                state.plans = action.payload;
            })
            .addCase(fetchPlans.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Upgrade subscription
        builder
            .addCase(upgradeSubscription.pending, (state) => {
                state.loading = true;
            })
            .addCase(upgradeSubscription.fulfilled, (state, action) => {
                state.loading = false;
                if (action.payload) {
                    state.subscription = {
                        id: action.payload.id,
                        status: action.payload.status,
                        planName: action.payload.plan?.displayName || 'Unknown',
                        planType: action.payload.plan?.planType || 'Unknown',
                        price: action.payload.plan?.price || 0,
                        currentPeriodEnd: action.payload.currentPeriodEnd,
                        trialEnd: action.payload.trialEnd,
                    };
                }

            })
            .addCase(upgradeSubscription.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });

        // Billing Invoices
        builder
            .addCase(fetchBillingInvoices.pending, (state) => {
                state.billingLoading = true;
            })
            .addCase(fetchBillingInvoices.fulfilled, (state, action) => {
                state.billingLoading = false;
                state.billingInvoices = action.payload;
            })
            .addCase(fetchBillingInvoices.rejected, (state) => {
                state.billingLoading = false;
            });
    },
});

export const { clearSubscriptionError, resetSubscription } = subscriptionSlice.actions;

// Selectors
export const selectSubscription = (state: { subscription: SubscriptionState }) =>
    state.subscription.subscription;
export const selectUsage = (state: { subscription: SubscriptionState }) =>
    state.subscription.usage;
export const selectFeatures = (state: { subscription: SubscriptionState }) =>
    state.subscription.features;
export const selectLimits = (state: { subscription: SubscriptionState }) =>
    state.subscription.limits;
export const selectPlans = (state: { subscription: SubscriptionState }) =>
    state.subscription.plans;
export const selectBillingInvoices = (state: { subscription: SubscriptionState }) =>
    state.subscription.billingInvoices;
export const selectBillingLoading = (state: { subscription: SubscriptionState }) =>
    state.subscription.billingLoading;
export const selectIsLoading = (state: { subscription: SubscriptionState }) =>
    state.subscription.loading;

// Utility selectors
export const selectIsTrialing = (state: { subscription: SubscriptionState }) =>
    state.subscription.subscription?.status === 'Trialing';
export const selectIsActive = (state: { subscription: SubscriptionState }) => {
    const status = state.subscription.subscription?.status;
    return status === 'Active' || status === 'Trialing';
};
export const selectUsagePercentage = (resource: keyof UsageData) =>
    (state: { subscription: SubscriptionState }) => {
        const usage = state.subscription.usage?.[resource];
        if (!usage || usage.unlimited || !usage.limit) return 0;
        return Math.round((usage.used / usage.limit) * 100);
    };

export default subscriptionSlice.reducer;
