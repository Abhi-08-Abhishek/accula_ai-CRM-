
import axios from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

const portalApi = axios.create({
    baseURL: API_BASE_URL,
    headers: { "Content-Type": "application/json" },
    withCredentials: false, // Portal uses bearer tokens, not cookies
});

// Attach portal token only (portal_token)
portalApi.interceptors.request.use((config) => {
    if (typeof window === "undefined") return config;

    const portalToken = localStorage.getItem("portal_token");
    if (portalToken) {
        config.headers.set("Authorization", `Bearer ${portalToken}`);
    }
    return config;
});

// Portal interceptors handle 401s by clearing local storage
portalApi.interceptors.response.use(
    (resp) => resp,
    (error) => {
        const status = error?.response?.status;
        if (typeof window !== "undefined" && status === 401) {
            localStorage.removeItem("portal_token");
            localStorage.removeItem("portal_customer");
            localStorage.removeItem("portal_company");
        }
        return Promise.reject(error);
    }
);

export default portalApi;

// Portal Payment APIs
export const portalPaymentApi = {
    initiatePayment: (invoiceId: string) =>
        portalApi.post(`/v1/customer-portal/payments/initiate/${invoiceId}`),
    verifyPayment: (data: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
    }) => portalApi.post('/v1/customer-portal/payments/verify', data),
    getPaymentStatus: (paymentId: string) =>
        portalApi.get(`/v1/customer-portal/payments/${paymentId}/status`),
};

// Portal data endpoints - portalApi interceptor adds token automatically
export const portalDataApi = {
    logout: () =>
        portalApi.post('/v1/customer-portal/auth/logout'),
    getProfile: () =>
        portalApi.get('/v1/customer-portal/profile'),
    getDashboard: () =>
        portalApi.get('/v1/customer-portal/dashboard'),
    getInvoices: (params?: { status?: string; page?: number; limit?: number }) =>
        portalApi.get('/v1/customer-portal/invoices', { params }),
    getInvoice: (id: string) =>
        portalApi.get(`/v1/customer-portal/invoices/${id}`),
    getPayments: () =>
        portalApi.get('/v1/customer-portal/payments'),
    getStatement: (params?: { from?: string; to?: string }) =>
        portalApi.get('/v1/customer-portal/statement', { params }),
    getEstimates: () =>
        portalApi.get('/v1/customer-portal/estimates'),
    getEstimate: (id: string) =>
        portalApi.get(`/v1/customer-portal/estimates/${id}`),

    // Documents
    getDocuments: (params?: any) => portalApi.get('/v1/customer-portal/documents', { params }),
    getDocument: (id: string) => portalApi.get(`/v1/customer-portal/documents/${id}`),
    getDocumentDownloadUrl: (id: string) => portalApi.get(`/v1/customer-portal/documents/${id}/download`),
    uploadDocument: (formData: FormData) =>
        portalApi.post('/v1/customer-portal/documents', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        }),
    deleteDocument: (id: string) => portalApi.delete(`/v1/customer-portal/documents/${id}`),

    // Contracts
    getContracts: (params?: any) => portalApi.get('/v1/customer-portal/contracts', { params }),
    getContractSummary: () => portalApi.get('/v1/customer-portal/contracts/summary'),
    getContractDetails: (id: string) => portalApi.get(`/v1/customer-portal/contracts/${id}`),
    getContractDownloadUrl: (id: string) => portalApi.get(`/v1/customer-portal/contracts/${id}/download`),
    acknowledgeContract: (id: string, data: any) => portalApi.post(`/v1/customer-portal/contracts/${id}/acknowledge`, data),

    // Profile Management
    getFullProfile: () =>
        portalApi.get('/v1/customer-portal/profile/full'),
    updateContactInfo: (data: { phone?: string; email?: string; preferredLanguage?: string }) =>
        portalApi.put('/v1/customer-portal/profile/contact', data),
    updateAddress: (data: { address?: string; city?: string; state?: string; pincode?: string; country?: string }) =>
        portalApi.put('/v1/customer-portal/profile/address', data),
    changePassword: (data: { currentPassword: string; newPassword: string }) =>
        portalApi.post('/v1/customer-portal/profile/change-password', data),
    updatePreferences: (data: { language?: string; timezone?: string }) =>
        portalApi.put('/v1/customer-portal/profile/preferences', data),

    // Notifications
    getNotifications: (params?: { unreadOnly?: boolean; page?: number; limit?: number }) =>
        portalApi.get('/v1/customer-portal/notifications', { params }),
    getUnreadCount: () =>
        portalApi.get('/v1/customer-portal/notifications/unread-count'),
    markAsRead: (id: string) =>
        portalApi.post(`/v1/customer-portal/notifications/${id}/read`),
    markAllAsRead: () =>
        portalApi.post('/v1/customer-portal/notifications/read-all'),
    deleteNotification: (id: string) =>
        portalApi.delete(`/v1/customer-portal/notifications/${id}`),

    // Documents (S3 Pre-signed URLs)
    getUploadUrl: (data: { fileName: string; fileType: string; documentType?: string }) =>
        portalApi.post('/v1/customer-portal/documents/upload-url', data),
    confirmUpload: (id: string, data: { fileSize?: number; notes?: string }) =>
        portalApi.post(`/v1/customer-portal/documents/${id}/confirm`, data),
    uploadProfileImage: async (file: File) => {
        const formData = new FormData();
        formData.append('image', file);
        return portalApi.post('/v1/media/customer-portal/profile-image', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    },

    // Support Tickets
    createTicket: (data: { subject: string; description: string; category?: string; priority?: string }) =>
        portalApi.post('/v1/customer-portal/tickets', data),
    getTickets: (params?: { status?: string; page?: number; limit?: number }) =>
        portalApi.get('/v1/customer-portal/tickets', { params }),
    getTicketStats: () =>
        portalApi.get('/v1/customer-portal/tickets/stats'),
    getTicket: (id: string) =>
        portalApi.get(`/v1/customer-portal/tickets/${id}`),
    addTicketReply: (id: string, data: { message: string }) =>
        portalApi.post(`/v1/customer-portal/tickets/${id}/reply`, data),
    closeTicket: (id: string) =>
        portalApi.post(`/v1/customer-portal/tickets/${id}/close`),

    // Credit Notes
    getCreditNotes: (params?: { status?: string; page?: number; limit?: number }) =>
        portalApi.get('/v1/customer-portal/credit-notes', { params }),
    getCreditSummary: () =>
        portalApi.get('/v1/customer-portal/credit-notes/summary'),
    getCreditNote: (id: string) =>
        portalApi.get(`/v1/customer-portal/credit-notes/${id}`),

    // Shipments (Tracking)
    getShipments: (params?: { status?: string; page?: number; limit?: number; search?: string }) =>
        portalApi.get('/v1/customer-portal/shipments', { params }),
    getShipmentsSummary: () =>
        portalApi.get('/v1/customer-portal/shipments/summary'),
    getShipment: (id: string) =>
        portalApi.get(`/v1/customer-portal/shipments/${id}`),

    // Offline Payment Submission (Cash, Bank Transfer, UPI)
    submitPayment: (data: { invoiceId: string; amount: number; method: 'Cash' | 'BankTransfer' | 'UPI'; transactionId?: string; notes?: string }) =>
        portalApi.post('/v1/customer-portal/payments/submit', data),

    // Invoice Self-Service
    getInvoiceSelfServiceStatus: (invoiceId: string) =>
        portalApi.get(`/v1/customer-portal/invoices/${invoiceId}/self-service`),
    createPaymentPromise: (invoiceId: string, data: { promiseDate: string; notes?: string }) =>
        portalApi.post(`/v1/customer-portal/invoices/${invoiceId}/promise`, data),
    snoozeReminder: (invoiceId: string, data: { days: number; reason?: string }) =>
        portalApi.post(`/v1/customer-portal/invoices/${invoiceId}/snooze`, data),
    raiseDispute: (invoiceId: string, data: { reason: string }) =>
        portalApi.post(`/v1/customer-portal/invoices/${invoiceId}/dispute`, data),
};
