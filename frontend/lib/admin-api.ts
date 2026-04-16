// Admin API client for platform admin operations
import axios from 'axios';

const GATEWAY_URL = process.env.NEXT_PUBLIC_API_URL;

// Create admin API instance
const adminApi = axios.create({
    baseURL: `${GATEWAY_URL}/v1/admin`,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add auth interceptor
adminApi.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('adminToken');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
    }
    return config;
});

// Response interceptor for error handling
adminApi.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('adminToken');
                localStorage.removeItem('adminRefreshToken');
                localStorage.removeItem('admin');
                window.location.href = '/admin';
            }
        }
        return Promise.reject(error);
    }
);

// Auth APIs
export const adminAuthApi = {
    login: async (email: string, password: string) => {
        const response = await adminApi.post('/login', { email, password });
        return response.data;
    },
    getProfile: async () => {
        const response = await adminApi.get('/profile');
        return response.data;
    },
    refreshToken: async (refreshToken: string) => {
        const response = await adminApi.post('/refresh', { refreshToken });
        return response.data;
    },
    logout: async (refreshToken: string) => {
        const response = await adminApi.post('/logout', { refreshToken });
        return response.data;
    },
    getStats: async () => {
        const response = await adminApi.get('/stats');
        return response.data;
    },
};

// Company APIs
export const adminCompanyApi = {
    getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
        const response = await adminApi.get('/companies', { params });
        return response.data;
    },
    getStats: async () => {
        const response = await adminApi.get('/companies/stats');
        return response.data;
    },
    getTrial: async (params?: { page?: number; limit?: number }) => {
        const response = await adminApi.get('/companies/trial', { params });
        return response.data;
    },
    getPaid: async (params?: { page?: number; limit?: number }) => {
        const response = await adminApi.get('/companies/paid', { params });
        return response.data;
    },
    getById: async (id: string) => {
        const response = await adminApi.get(`/companies/${id}`);
        return response.data;
    },
    delete: async (id: string) => {
        const response = await adminApi.delete(`/companies/${id}`);
        return response.data;
    },
};

// User APIs (SaaS admin - view all users across companies)
export const adminUserApi = {
    getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
        const response = await adminApi.get('/users', { params });
        return response.data;
    },
    delete: async (id: string) => {
        const response = await adminApi.delete(`/users/${id}`);
        return response.data;
    },
};

// Employee APIs (SaaS admin - view all employees across companies)
export const adminEmployeeApi = {
    getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
        const response = await adminApi.get('/employees', { params });
        return response.data;
    },
    delete: async (id: string) => {
        const response = await adminApi.delete(`/employees/${id}`);
        return response.data;
    },
};

// Team APIs (SaaS admin - manage teams across companies)
export const adminTeamApi = {
    getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
        const response = await adminApi.get('/teams', { params });
        return response.data;
    },
    create: async (data: { companyId: string; name: string; description?: string }) => {
        const response = await adminApi.post('/teams', data);
        return response.data;
    },
    delete: async (id: string) => {
        const response = await adminApi.delete(`/teams/${id}`);
        return response.data;
    },
};

// Subscription APIs
export const adminSubscriptionApi = {
    getAll: async (params?: { status?: string; page?: number; limit?: number }) => {
        const response = await adminApi.get('/subscriptions', { params });
        return response.data;
    },
    getStats: async () => {
        const response = await adminApi.get('/subscriptions/stats');
        return response.data;
    },
    getRevenue: async () => {
        const response = await adminApi.get('/subscriptions/revenue');
        return response.data;
    },
    getActivity: async () => {
        const response = await adminApi.get('/subscriptions/activity');
        return response.data;
    },
    getById: async (id: string) => {
        const response = await adminApi.get(`/subscriptions/${id}`);
        return response.data;
    },
    activate: async (id: string) => {
        const response = await adminApi.post(`/subscriptions/${id}/activate`);
        return response.data;
    },
    suspend: async (id: string) => {
        const response = await adminApi.post(`/subscriptions/${id}/suspend`);
        return response.data;
    },
    changePlan: async (id: string, planId: string) => {
        const response = await adminApi.post(`/subscriptions/${id}/change-plan`, { planId });
        return response.data;
    },
};

// Plan APIs
export const adminPlanApi = {
    getAll: async () => {
        const response = await adminApi.get('/plans');
        return response.data;
    },
    getById: async (id: string) => {
        const response = await adminApi.get(`/plans/${id}`);
        return response.data;
    },
    create: async (data: {
        name: string;
        displayName?: string;
        description?: string;
        price: number;
        planType: string;
        billingCycle?: string;
        features?: any;
        maxUsers?: number;
        maxCompanies?: number;
    }) => {
        const response = await adminApi.post('/plans', data);
        return response.data;
    },
    update: async (id: string, data: Partial<{
        name: string;
        displayName: string;
        description: string;
        price: number;
        planType: string;
        billingCycle: string;
        features: any;
        maxUsers: number;
        maxCompanies: number;
        isActive: boolean;
    }>) => {
        const response = await adminApi.put(`/plans/${id}`, data);
        return response.data;
    },
    delete: async (id: string) => {
        const response = await adminApi.delete(`/plans/${id}`);
        return response.data;
    },
    seed: async () => {
        const response = await adminApi.post('/plans/seed');
        return response.data;
    },
};

// Create a separate instance for routes not under /admin
const gatewayApi = axios.create({
    baseURL: GATEWAY_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add auth interceptor to gateway API
gatewayApi.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('adminToken');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
    }
    return config;
});

// Review APIs (under /v1/reviews, not /v1/admin)
export const adminReviewApi = {
    getAll: async (params?: { isApproved?: boolean; isPublished?: boolean }) => {
        const response = await gatewayApi.get('/v1/reviews', { params });
        return response.data;
    },
    update: async (id: string, data: { isApproved?: boolean; isPublished?: boolean }) => {
        const response = await gatewayApi.patch(`/v1/reviews/${id}`, data);
        return response.data;
    },
    delete: async (id: string) => {
        const response = await gatewayApi.delete(`/v1/reviews/${id}`);
        return response.data;
    },
};

export default adminApi;
