import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

// Create axios instance for vendor portal
const vendorPortalApi = axios.create({
    baseURL: `${API_BASE_URL}/v1/vendor-portal`,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add auth token to requests
vendorPortalApi.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('vendor_portal_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
    }
    return config;
});

// Handle 401 errors
vendorPortalApi.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('vendor_portal_token');
                localStorage.removeItem('vendor_portal_refresh_token');
                localStorage.removeItem('vendor_portal_vendor');
                localStorage.removeItem('vendor_portal_company');
                window.location.href = '/vendor-portal/login';
            }
        }
        return Promise.reject(error);
    }
);

// Vendor Portal API functions
export const vendorPortalDataApi = {
    // Dashboard
    getDashboard: () => vendorPortalApi.get('/dashboard'),

    // Profile
    getProfile: () => vendorPortalApi.get('/profile'),
    getFullProfile: () => vendorPortalApi.get('/profile/full'),
    updateContactInfo: (data: { phone?: string; alternatePhone?: string; website?: string }) =>
        vendorPortalApi.put('/profile/contact', data),
    updateAddress: (data: { addressLine1?: string; addressLine2?: string; city?: string; state?: string; country?: string; zipcode?: string }) =>
        vendorPortalApi.put('/profile/address', data),
    updateTaxInfo: (data: { gstin?: string; pan?: string; tan?: string; msmeRegistered?: boolean; msmeNumber?: string }) =>
        vendorPortalApi.put('/profile/tax', data),
    updateBankingInfo: (data: { bankName?: string; accountNumber?: string; ifscCode?: string; accountHolder?: string; upiId?: string }) =>
        vendorPortalApi.put('/profile/banking', data),
    changePassword: (data: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
        vendorPortalApi.post('/profile/change-password', data),

    // Purchase Orders
    getPurchaseOrders: (params?: { status?: string; page?: number; limit?: number }) =>
        vendorPortalApi.get('/purchase-orders', { params }),
    getPurchaseOrder: (id: string) => vendorPortalApi.get(`/purchase-orders/${id}`),

    // PO Workflow
    acceptPurchaseOrder: (id: string, notes?: string) =>
        vendorPortalApi.post(`/purchase-orders/${id}/accept`, { notes }),
    declinePurchaseOrder: (id: string, reason: string) =>
        vendorPortalApi.post(`/purchase-orders/${id}/decline`, { reason }),

    // PO Comments
    getPOComments: (poId: string) => vendorPortalApi.get(`/purchase-orders/${poId}/comments`),
    addPOComment: (poId: string, message: string) =>
        vendorPortalApi.post(`/purchase-orders/${poId}/comments`, { message }),

    // Transactions
    getTransactions: (params?: { page?: number; limit?: number }) =>
        vendorPortalApi.get('/transactions', { params }),

    // Statement
    getStatement: (params?: { from?: string; to?: string }) =>
        vendorPortalApi.get('/statement', { params }),
    downloadStatement: (params?: { from?: string; to?: string }) =>
        vendorPortalApi.get('/statement/download', { params, responseType: 'blob' }),

    // Documents
    getDocuments: (params?: { status?: string; page?: number; limit?: number }) =>
        vendorPortalApi.get('/documents', { params }),
    getDocument: (id: string) => vendorPortalApi.get(`/documents/${id}`),
    getDocumentDownloadUrl: (id: string) => vendorPortalApi.get(`/documents/${id}/download`),
    uploadDocument: (formData: FormData) =>
        vendorPortalApi.post('/documents/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),
    deleteDocument: (id: string) => vendorPortalApi.delete(`/documents/${id}`),

    // Notifications
    getNotifications: (params?: { page?: number; limit?: number; unreadOnly?: boolean }) =>
        vendorPortalApi.get('/notifications', { params }),
    getUnreadCount: () => vendorPortalApi.get('/notifications/unread-count'),
    markAsRead: (id: string) => vendorPortalApi.post(`/notifications/${id}/read`),
    markAllAsRead: () => vendorPortalApi.post('/notifications/read-all'),
    deleteNotification: (id: string) => vendorPortalApi.delete(`/notifications/${id}`),

    // Bill Submissions
    submitBill: (formData: FormData) =>
        vendorPortalApi.post('/bills/submit', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),
    getBillSubmissions: (params?: { status?: string; page?: number; limit?: number }) =>
        vendorPortalApi.get('/bills', { params }),
    getBillDetails: (id: string) => vendorPortalApi.get(`/bills/${id}`),
    updateBillSubmission: (id: string, data: { dueDate?: string; notes?: string; lineItems?: string }) =>
        vendorPortalApi.put(`/bills/${id}`, data),
    deleteBillSubmission: (id: string) => vendorPortalApi.delete(`/bills/${id}`),

    // Bill Acknowledgement (AwaitingApproval Flow)
    getAwaitingBills: () => vendorPortalApi.get('/bills/awaiting'),
    getRecentActivity: () => vendorPortalApi.get('/bills/recent-activity'),
    acknowledgeBill: (id: string) => vendorPortalApi.post(`/bills/${id}/acknowledge`),
    disputeBill: (id: string, reason: string) => vendorPortalApi.post(`/bills/${id}/dispute`, { reason }),
    batchAcknowledgeBills: (billIds: string[]) => vendorPortalApi.post('/bills/batch-acknowledge', { billIds }),

    // Delivery Notes
    createDeliveryNote: (data: {
        deliveryNumber: string;
        deliveryDate: string;
        purchaseOrderId: string;
        deliveredItems: Array<{ description: string; quantityOrdered: number; quantityDelivered: number }>;
        notes?: string;
    }) => vendorPortalApi.post('/delivery-notes', data),
    getDeliveryNotes: (params?: { status?: string; purchaseOrderId?: string; page?: number; limit?: number }) =>
        vendorPortalApi.get('/delivery-notes', { params }),
    getDeliveryNoteDetails: (id: string) => vendorPortalApi.get(`/delivery-notes/${id}`),
    updateDeliveryNote: (id: string, data: { deliveredItems?: string; notes?: string }) =>
        vendorPortalApi.put(`/delivery-notes/${id}`, data),
    deleteDeliveryNote: (id: string) => vendorPortalApi.delete(`/delivery-notes/${id}`),
    getDeliverySummary: (purchaseOrderId: string) =>
        vendorPortalApi.get(`/purchase-orders/${purchaseOrderId}/delivery-summary`),

    // Contracts
    getContracts: (params?: { status?: string; page?: number; limit?: number }) =>
        vendorPortalApi.get('/contracts', { params }),
    getContractDetails: (id: string) => vendorPortalApi.get(`/contracts/${id}`),
    getContractDownloadUrl: (id: string) => vendorPortalApi.get(`/contracts/${id}/download`),
    getContractSummary: () => vendorPortalApi.get('/contracts/summary'),
    acknowledgeContract: (id: string, data: { acknowledgedBy?: string }) =>
        vendorPortalApi.post(`/contracts/${id}/acknowledge`, data),

    // Analytics
    getPOTrendData: () => vendorPortalApi.get('/analytics/po-trend'),
    getPOStatusDistribution: () => vendorPortalApi.get('/analytics/po-status'),
    getDashboardAnalytics: () => vendorPortalApi.get('/analytics/dashboard'),

    // Vendor Payments (Approval Workflow)
    getPayments: (params?: { status?: string; page?: number; limit?: number }) =>
        vendorPortalApi.get('/payments', { params }),
    getPaymentDetails: (id: string) => vendorPortalApi.get(`/payments/${id}`),
    getPaymentStats: () => vendorPortalApi.get('/payments/stats'),
    recordPayment: (data: {
        amount: number;
        method?: string;
        referenceNumber?: string;
        bankName?: string;
        chequeNumber?: string;
        chequeDate?: string;
        paymentType?: string;
        paymentDate?: string;
        purchaseOrderId?: string;
        notes?: string;
    }) => vendorPortalApi.post('/payments', data),
    uploadPaymentReceipt: (id: string, file: File) => {
        const formData = new FormData();
        formData.append('receipt', file);
        return vendorPortalApi.post(`/payments/${id}/receipt`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    cancelPayment: (id: string) => vendorPortalApi.post(`/payments/${id}/cancel`),

    // Shipments (Inbound Tracking)
    getShipments: (params?: { status?: string; page?: number; limit?: number; search?: string }) =>
        vendorPortalApi.get('/shipments', { params }),
    getShipmentsSummary: () =>
        vendorPortalApi.get('/shipments/summary'),
    getShipment: (id: string) =>
        vendorPortalApi.get(`/shipments/${id}`),
    createInboundShipment: (data: {
        purchaseOrderId: string;
        carrierId?: string;
        trackingNumber?: string;
        mode?: 'Surface' | 'Air' | 'Express';
        priority?: 'Normal' | 'High' | 'Urgent';
        originName?: string;
        originCompany?: string;
        originPhone?: string;
        originAddressLine1?: string;
        originAddressLine2?: string;
        originCity?: string;
        originState?: string;
        originPincode?: string;
        declaredWeight?: number;
        totalBoxes?: number;
        scheduledPickup?: string;
        estimatedDelivery?: string;
        items?: Array<{
            title?: string;
            description?: string;
            quantity: number;
            sku?: string;
            weight?: number;
            unitPrice?: number;
            purchaseOrderItemId?: string;
        }>;
        notes?: string;
    }) => vendorPortalApi.post('/shipments', data),
    updateShipmentStatus: (id: string, data: {
        trackingNumber?: string;
        status?: 'Draft' | 'PickedUp' | 'InTransit';
        carrierId?: string;
        actualPickup?: string;
        estimatedDelivery?: string;
        notes?: string;
    }) => vendorPortalApi.put(`/shipments/${id}/status`, data),

    // Logout
    logout: () => vendorPortalApi.post('/auth/logout'),
};

export default vendorPortalApi;

// Workflow API for bulk operations
export const vendorPortalWorkflowApi = {
    acceptPO: (id: string, notes?: string) =>
        vendorPortalApi.post(`/purchase-orders/${id}/accept`, { notes }),
    declinePO: (id: string, reason: string) =>
        vendorPortalApi.post(`/purchase-orders/${id}/decline`, { reason }),
};

// Media API for vendor portal
export const vendorPortalMediaApi = {
    uploadProfileImage: async (file: File) => {
        const formData = new FormData();
        formData.append('image', file);
        return vendorPortalApi.post('/profile/image', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
};
