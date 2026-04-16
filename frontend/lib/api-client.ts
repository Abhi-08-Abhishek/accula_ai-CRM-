

// src/lib/api-client.ts
import api from './api';
import employeeApi from "@/lib/employee-api";



// Auth
export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post('/v1/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/v1/auth/login', data),
  getProfile: () => api.get('/v1/auth/profile'),
  checkAuth: () => api.get('/v1/auth/check'),
  logout: () => api.post('/v1/auth/logout'),
};

// Companies
export const companyApi = {
  getCompany: (companyId: string) => api.get(`/v1/companies/company/${companyId}`),
  update: (companyId: string, data: any) => api.put(`/v1/companies/company/${companyId}`, data),
  delete: (companyId: string) => api.delete(`/v1/companies/company/${companyId}`),
  getList: () => api.get('/v1/companies/company/list'),
  create: (data: any) => api.post('/v1/companies/company/create', data),
  switch: (data: { companyId: string }) => api.post('/v1/companies/company/switch', data),
};

// Dashboard
export const dashboardApi = {
  getSummary: (params?: any) => api.get('/v1/dashboard/summary', { params }),
  getUpcomingDues: () => api.get('/v1/dashboard/upcoming-dues'),
  getCashFlow: () => api.get('/v1/dashboard/cash-flow'),
};

// Accounting Sync (Deep Scan) - Company level
export const accountingApi = {
  getHealth: () => api.get('/v1/accounting/health'),
  runSync: (dryRun: boolean = true) => api.post('/v1/accounting/sync', {}, { params: { dryRun } }),
  recalculateBalances: () => api.post('/v1/accounting/recalculate-balances'),
};

// Notifications
export const notificationApi = {
  getAll: (params?: { page?: number; limit?: number; unreadOnly?: boolean }) =>
    api.get('/v1/notifications', { params }),
  getUnreadCount: () => api.get('/v1/notifications/unread-count'),
  markAsRead: (id: string) => api.patch(`/v1/notifications/${id}/read`),
  markAllAsRead: () => api.post('/v1/notifications/mark-all-read'),
  delete: (id: string) => api.delete(`/v1/notifications/${id}`),
  archive: (id: string) => api.patch(`/v1/notifications/${id}/archive`),
  getStats: () => api.get('/v1/notifications/stats'),
  getPreferences: () => api.get('/v1/notifications/preferences'),
  updatePreference: (data: { notificationType: string; inAppEnabled?: boolean; emailEnabled?: boolean; pushEnabled?: boolean }) =>
    api.put('/v1/notifications/preferences', data),
  broadcast: (data: { title: string; message: string; priority?: string; targetType?: 'ALL' | 'USERS' | 'EMPLOYEES' | 'VENDORS' | 'CUSTOMERS' }) =>
    api.post('/v1/notifications/broadcast', data),
  sendTest: () => api.post('/v1/notifications/test'),
};

// WhatsApp (Linked Device)
export const whatsappApi = {
  init: () => api.post('/v1/whatsapp/init'),
  getQR: () => api.get('/v1/whatsapp/qr'),
  getStatus: () => api.get('/v1/whatsapp/status'),
  logout: () => api.post('/v1/whatsapp/logout'),
};

// Team / Employee
export const teamApi = {
  // Employees
  getEmployees: () => api.get('/v1/companies/employee'),
  createEmployee: (data: any) => api.post('/v1/companies/employee', data),
  updateEmployee: (id: string, data: any) => api.put(`/v1/companies/employee/${id}`, data),
  deleteEmployee: (id: string) => api.delete(`/v1/companies/employee/${id}`),

  // Teams
  getTeams: () => api.get('/v1/companies/getTeams'),
  createTeam: (data: any) => api.post('/v1/companies/teams', data),
  updateTeam: (id: string, data: any) => api.put(`/v1/companies/teams/${id}`, data),
  deleteTeam: (id: string) => api.delete(`/v1/companies/teams/${id}`),
  getTeamMembers: (teamId: string) => api.get(`/v1/companies/teams/${teamId}/members`),

  // Permissions
  updateTeamPermissions: (id: string, data: any) =>
    api.put(`/v1/companies/teams/${id}/permissions`, data),

  // Members
  addEmployeeToTeam: (data: any) => api.post('/v1/companies/teams/member', data),
  removeEmployeeFromTeam: (data: any) => api.post('/v1/companies/team/removeEmployee', data),

  // Team service auth endpoints (proxied by gateway)
  loginEmployee: (data: any) => api.post('/v1/teams/employee/login', data, { withCredentials: false }),
  logoutEmployee: (data: any) => api.post('/v1/teams/employee/logout', data),
  refreshEmployeeToken: (data: any) => api.post('/v1/teams/employee/refresh', data),
  getEmployeeProfile: () => api.get('/v1/teams/profile'),
};

// Invoices
export const invoiceApi = {
  getAll: (params?: any) => api.get('/v1/invoices', { params }),
  create: (data: any) => api.post('/v1/invoices/create', data),
  getById: (id: string) => api.get(`/v1/invoices/${id}`),
  update: (id: string, data: any) => api.put(`/v1/invoices/${id}`, data),
  delete: (id: string) => api.delete(`/v1/invoices/${id}`),
  send: (id: string, options: { channels?: 'email' | 'whatsapp' | 'both', template?: 'modern' | 'classic' } = {}) =>
    api.post(`/v1/invoices/${id}/send`, options).then(r => r.data),
  download: (id: string) => api.get(`/v1/invoices/${id}/download`),
  recordPayment: (id: string, data: any) => api.post(`/v1/invoices/${id}/payments`, data),
};

// RECURRING INVOICE SERVICE
export const recurringInvoiceApi = {
  getAll: (params?: { status?: string; customerId?: string }) =>
    api.get('/v1/invoices/recurring', { params }),
  create: (data: any) =>
    api.post('/v1/invoices/recurring/create', data),
  getById: (id: string) =>
    api.get(`/v1/invoices/recurring/${id}`),
  update: (id: string, data: any) =>
    api.put(`/v1/invoices/recurring/${id}`, data),
  delete: (id: string) =>
    api.delete(`/v1/invoices/recurring/${id}`),
  toggle: (id: string, action: 'pause' | 'resume') =>
    api.post(`/v1/invoices/recurring/${id}/toggle`, { action }),
  generateNow: (id: string) =>
    api.post(`/v1/invoices/recurring/${id}/generate`),
};

// CUSTOMER SERVICE
export const customerApi = {
  getAll: () => api.get('/v1/companies/customer'),
  create: (data: any) => api.post('/v1/companies/customer/create', data),
  getById: (id: string) => api.get(`/v1/companies/customer/${id}`),
  update: (id: string, data: any) =>
    api.put(`/v1/companies/customer/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/customer/${id}`),
  // Customer detail endpoints (Zoho-style)
  getSummary: (id: string) => api.get(`/v1/companies/customer/${id}/summary`),
  getInvoices: (id: string) => api.get(`/v1/companies/customer/${id}/invoices`),
  getPayments: (id: string) => api.get(`/v1/companies/customer/${id}/payments`),
  getStatement: (id: string, params?: { from?: string; to?: string }) =>
    api.get(`/v1/companies/customer/${id}/statement`, { params }),
  getDocuments: (customerId: string) => api.get(`/v1/companies/customer/${customerId}/documents`),
  downloadStatement: (id: string, params?: { from?: string; to?: string }) =>
    api.get(`/v1/companies/customer/${id}/statement/download`, { params, responseType: 'blob' }),
  emailStatement: (id: string, params?: { from?: string; to?: string }) =>
    api.post(`/v1/companies/customer/${id}/statement/email`, null, { params }),
};


// VENDOR SERVICE
export const vendorApi = {
  getAll: () => api.get('/v1/companies/vendor'),
  create: (data: any) => api.post('/v1/companies/vendor/create', data),
  getById: (id: string) => api.get(`/v1/companies/vendor/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/vendor/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/vendor/${id}`),
  // Vendor detail endpoints (Zoho-style)
  getSummary: (id: string) => api.get(`/v1/companies/vendor/${id}/summary`),
  getTransactions: (id: string) => api.get(`/v1/companies/vendor/${id}/transactions`),
  getPayments: (id: string) => api.get(`/v1/companies/vendor/${id}/payments`),
  getStatement: (id: string, params?: { from?: string; to?: string }) =>
    api.get(`/v1/companies/vendor/${id}/statement`, { params }),
  downloadStatement: (id: string, params?: { from?: string; to?: string }) =>
    api.get(`/v1/companies/vendor/${id}/statement/download`, { params, responseType: 'blob' }),
  emailStatement: (id: string, params?: { from?: string; to?: string }) => api.post(`/v1/companies/vendor/${id}/statement/email`, null, { params }),
  getContracts: (vendorId: string) => api.get(`/v1/companies/vendor/${vendorId}/contracts`),
  getDocuments: (vendorId: string) => api.get(`/v1/companies/vendor/${vendorId}/documents`),
};


// PAYMENT SETTINGS SERVICE
export const paymentSettingsApi = {
  getSettings: () => api.get('/v1/companies/payment-settings'),
  updateSettings: (data: any) => api.put('/v1/companies/payment-settings', data),
  getAllVendorRestrictions: () => api.get('/v1/companies/vendor-payment-restrictions'),
  updateVendorRestrictions: (vendorId: string, data: any) =>
    api.put(`/v1/companies/vendor-payment-restrictions/${vendorId}`, data),
};

// PROJECT SERVICE
export const projectApi = {
  getAll: () => api.get('/v1/projects'),
  getById: (id: string) => api.get(`/v1/projects/${id}`),
  create: (data: any) => api.post('/v1/projects', data),
  update: (id: string, data: any) => api.put(`/v1/projects/${id}`, data),
  delete: (id: string) => api.delete(`/v1/projects/${id}`),
  getProfitability: (id: string) => api.get(`/v1/projects/${id}/profitability`),
};


// BILL SERVICE (Vendor Purchases)
export const billApi = {
  getAll: () => api.get('/v1/companies/bill'),
  create: (data: any) => api.post('/v1/companies/bill/create', data),
  getById: (id: string) => api.get(`/v1/companies/bill/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/bill/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/bill/${id}`),
  recordPayment: (id: string, data: any) => api.post(`/v1/companies/bill/${id}/payment`, data),
  generatePaymentLink: (id: string) => api.post(`/v1/companies/bill/${id}/generate-payment-link`),
};


// EXPENSE SERVICE
export const expenseApi = {
  getAll: (params?: any) => api.get('/v1/companies/expense', { params }),
  create: (data: any) => api.post('/v1/companies/expense/create', data),
  getById: (id: string) => api.get(`/v1/companies/expense/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/expense/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/expense/${id}`),
  approve: (id: string) => api.post(`/v1/companies/expense/${id}/approve`),
  reject: (id: string, data?: { reason?: string }) => api.post(`/v1/companies/expense/${id}/reject`, data || {}),
  getSummary: (params?: { from?: string; to?: string }) => api.get('/v1/companies/expense/summary', { params }),
  // Categories
  getCategories: () => api.get('/v1/companies/expense-category'),
  createCategory: (data: any) => api.post('/v1/companies/expense-category', data),
  updateCategory: (id: string, data: any) => api.put(`/v1/companies/expense-category/${id}`, data),
  deleteCategory: (id: string) => api.delete(`/v1/companies/expense-category/${id}`),
};


// ESTIMATE/QUOTE SERVICE
export const estimateApi = {
  getAll: (params?: any) => api.get('/v1/companies/estimate', { params }),
  create: (data: any) => api.post('/v1/companies/estimate/create', data),
  getById: (id: string) => api.get(`/v1/companies/estimate/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/estimate/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/estimate/${id}`),
  convertToInvoice: (id: string) => api.post(`/v1/companies/estimate/${id}/convert`),
  verify: (id: string) => api.put(`/v1/companies/estimate/${id}/verify`),
  convertToSalesOrder: (id: string) => api.post(`/v1/companies/estimate/${id}/convert-to-so`),
  download: (id: string) => api.get(`/v1/companies/estimate/${id}/pdf`),
};


// PRO-FORMA INVOICE SERVICE
export const proformaApi = {
  getAll: (params?: any) => api.get('/v1/companies/proforma', { params }),
  create: (data: any) => api.post('/v1/companies/proforma/create', data),
  getById: (id: string) => api.get(`/v1/companies/proforma/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/proforma/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/proforma/${id}`),
  convertToInvoice: (id: string) => api.post(`/v1/companies/proforma/${id}/convert`),
  download: (id: string) => api.get(`/v1/companies/proforma/${id}/download`),
  send: (id: string) => api.post(`/v1/companies/proforma/${id}/send`),
};

// TDS (TAX DEDUCTED AT SOURCE) SERVICE
export const gstApi = {
  getAll: (params?: any) => api.get('/v1/gst/reports', { params }),
  generateGSTR1: (data: { companyId: string; period: string }) => api.post('/v1/gst/generate/gstr1', data),
  generateGSTR3B: (data: { companyId: string; period: string }) => api.post('/v1/gst/generate/gstr3b', data),
  getAnalytics: (params: { companyId: string }) => api.get('/v1/gst/analytics', { params }),
  downloadReport: (reportId: string) => api.get(`/v1/gst/download/${reportId}`),
  deleteReport: (reportId: string) => api.delete(`/v1/gst/reports/${reportId}`),
};

export const tdsApi = {
  getSections: () => api.get('/v1/companies/tds/sections'),
  getReport: (params?: any) => api.get('/v1/companies/tds/report', { params }),
  export26Q: (params: { quarter: string; financialYear: string }) =>
    api.get('/v1/companies/tds/export-26q', { params, responseType: 'blob' }),
  export26QExcel: (params: { quarter: string; financialYear: string }) =>
    api.get('/v1/companies/tds/export-excel', { params, responseType: 'blob' }),
  exportReportExcel: (params?: any) =>
    api.get('/v1/companies/tds/export-report-excel', { params, responseType: 'blob' }),
  // --- New Compliance Methods ---
  recordChallan: (data: any) => api.post('/v1/companies/tds/challans', data),
  getChallans: (params?: any) => api.get('/v1/companies/tds/challans', { params }),
  linkToChallan: (data: { challanId: string; transactionIds: string[] }) =>
    api.post('/v1/companies/tds/challans/link', data),
  runDeepScan: () => api.post('/v1/companies/tds/deep-scan'),
};

export const tcsApi = {
  getSections: () => api.get('/v1/companies/tcs/sections'),
  getReport: (params?: any) => api.get('/v1/companies/tcs/report', { params }),
  exportExcel: (params?: any) => api.get('/v1/companies/tcs/export-excel', { params }),
  recordChallan: (data: any) => api.post('/v1/companies/tcs/challans', data),
  runDeepScan: () => api.post('/v1/companies/tcs/deep-scan'),
  generateCertificate: (params: { customerId: string; financialYear?: string; quarter?: string }) =>
    api.get('/v1/companies/tcs/certificate', { params, responseType: 'blob' }),
};

// CREDIT NOTE SERVICE
export const creditNoteApi = {
  getAll: (params?: any) => api.get('/v1/companies/credit-note', { params }),
  create: (data: any) => api.post('/v1/companies/credit-note/create', data),
  getById: (id: string) => api.get(`/v1/companies/credit-note/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/credit-note/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/credit-note/${id}`),
  apply: (id: string, data: any) => api.post(`/v1/companies/credit-note/${id}/apply`, data),
};


// PURCHASE ORDER SERVICE (Enterprise P2P)
export const purchaseOrderApi = {
  getAll: (params?: any) => api.get('/v1/companies/purchase-order', { params }),
  getPayable: (params?: any) => api.get('/v1/companies/purchase-order/payable', { params }),
  create: (data: any) => api.post('/v1/companies/purchase-order/create', data),
  getById: (id: string) => api.get(`/v1/companies/purchase-order/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/purchase-order/${id}`, data),
  delete: (id: string) => api.delete(`/v1/companies/purchase-order/${id}`),

  // Enterprise P2P - Send PO to vendor (changes status to Sent)
  send: (id: string) => api.post(`/v1/companies/purchase-order/${id}/send`),
  // Comments
  getComments: (id: string) => api.get(`/v1/companies/purchase-order/${id}/comments`),
  addComment: (id: string, message: string) => api.post(`/v1/companies/purchase-order/${id}/comments`, { message }),
  // Convert PO to Bill (Enterprise P2P - one-click conversion)
  convertToBill: (id: string) => api.post(`/v1/companies/purchase-order/${id}/convert-to-bill`),
  download: (id: string) => api.get(`/v1/companies/purchase-order/${id}/pdf`),
};



// BILL APPROVAL SERVICE (Enterprise P2P - 3-Way Match)
export const billApprovalApi = {
  getPendingBills: (params?: any) => api.get('/v1/companies/bills/pending', { params }),
  processBill: (billId: string) => api.post(`/v1/companies/bills/${billId}/process`),
  approveBill: (billId: string, data?: { notes?: string }) =>
    api.post(`/v1/companies/bills/${billId}/approve`, data),
  rejectBill: (billId: string, data: { reason: string }) =>
    api.post(`/v1/companies/bills/${billId}/reject`, data),
};


// PRODUCT (ITEM) SERVICE
export const itemApi = {
  getAll: (params?: any) =>
    api.get('/v1/companies/product', { params }),

  create: (data: any) =>
    api.post('/v1/companies/product/create', data),

  getById: (id: string) =>
    api.get(`/v1/companies/product/${id}`),

  update: (id: string, data: any) =>
    api.put(`/v1/companies/product/${id}`, data),

  delete: (id: string) =>
    api.delete(`/v1/companies/product/${id}`),

  // Stock/Inventory Management
  adjustStock: (id: string, data: { adjustmentType: 'add' | 'remove' | 'set'; quantity: number; reason?: string; notes?: string }) =>
    api.post(`/v1/companies/product/${id}/adjust-stock`, data),

  getLowStock: (params?: { threshold?: number }) =>
    api.get('/v1/companies/inventory/low-stock', { params }),

  getInventorySummary: () =>
    api.get('/v1/companies/inventory/summary'),
};


// PRODUCT CATEGORIES
export const categoryApi = {
  getAll: (params?: any) =>
    api.get('/v1/categories', { params }),

  create: (data: any) =>
    api.post('/v1/categories', data),

  getById: (id: string) =>
    api.get(`/v1/categories/${id}`),

  update: (id: string, data: any) =>
    api.put(`/v1/categories/${id}`, data),

  delete: (id: string) =>
    api.delete(`/v1/categories/${id}`),
};

// PRODUCT UNITS
export const unitApi = {
  getAll: (params?: any) =>
    api.get('/v1/units', { params }),

  create: (data: any) =>
    api.post('/v1/units', data),

  getById: (id: string) =>
    api.get(`/v1/units/${id}`),

  update: (id: string, data: any) =>
    api.put(`/v1/units/${id}`, data),

  delete: (id: string) =>
    api.delete(`/v1/units/${id}`),
};

// Transactions
export const transactionApi = {
  getDashboard: () => api.get('/v1/transactions/'),
  getAll: (params?: any) => api.get('/v1/transactions/list', { params }),
  uploadStatement: (file: File, bankAccountId?: string) => {
    const formData = new FormData();
    formData.append('pdf', file);
    if (bankAccountId) {
      formData.append('bankAccountId', bankAccountId);
    }
    return api.post('/v1/transactions/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  }
};

// Reports, Chatbot, Reminder (light wrappers)
export const reportApi = {
  getTrialBalance: () => api.get('/v1/reports/trial-balance'),
  getProfitLoss: (aiAnalysis?: boolean) => api.get('/v1/reports/profit-loss' + (aiAnalysis ? '?aiAnalysis=true' : '')),
  getBalanceSheet: (aiAnalysis?: boolean) => api.get('/v1/reports/balance-sheet' + (aiAnalysis ? '?aiAnalysis=true' : '')),
  getForecast: () => api.get('/v1/reports/forecast/generate'),
  getSingleAcc: (id: any) => api.get(`/v1/reports/ledge/${id}`),
  downloadLedgerPDF: (accountId: string, options?: any) => api.get(`/v1/reports/${accountId}/pdf`, options),
  emailLedgerPDF: (accountId: string) => api.get(`/v1/reports/${accountId}/email`),
  getReportHistory: () => api.get('/v1/reports/history'),
  exportAllReports: (format: 'pdf' | 'excel') => api.get(`/v1/reports/export-all?format=${format}`, format === 'excel' ? { responseType: "blob" } : {}),
  emailAllReports: () => api.post('/v1/reports/email-report'),
  downloadHistoryReport: (historyId: string, isView: boolean = false) => api.get(`/v1/reports/history/${historyId}/download${isView ? '?view=true' : ''}`),
  // AR/AP Aging Reports
  getARAgingReport: () => api.get('/v1/reports/ar-aging'),
  exportARAging: (format: 'pdf' | 'excel') => api.get(`/v1/reports/ar-aging/export?format=${format}`, format === 'excel' ? { responseType: 'blob' } : {}),
  getAPAgingReport: () => api.get('/v1/reports/ap-aging'),
  exportAPAging: (format: 'pdf' | 'excel') => api.get(`/v1/reports/ap-aging/export?format=${format}`, format === 'excel' ? { responseType: 'blob' } : {}),
  // Sales Reports
  getSalesByItem: (params?: { from?: string; to?: string }) => api.get('/v1/reports/sales-by-item', { params }),
  exportSalesByItem: (format: 'pdf' | 'excel', params?: { from?: string; to?: string }) =>
    api.get(`/v1/reports/sales-by-item/export?format=${format}${params?.from ? `&from=${params.from}` : ''}${params?.to ? `&to=${params.to}` : ''}`, format === 'excel' ? { responseType: 'blob' } : {}),
  getSalesByCustomer: (params?: { from?: string; to?: string }) => api.get('/v1/reports/sales-by-customer', { params }),
  exportSalesByCustomer: (format: 'pdf' | 'excel', params?: { from?: string; to?: string }) =>
    api.get(`/v1/reports/sales-by-customer/export?format=${format}${params?.from ? `&from=${params.from}` : ''}${params?.to ? `&to=${params.to}` : ''}`, format === 'excel' ? { responseType: 'blob' } : {}),
  // Cash Flow Statement
  getCashFlowStatement: (params?: { startDate?: string; endDate?: string }) => api.get('/v1/reports/cash-flow', { params }),
  // Customer Balance Summary
  getCustomerBalanceSummary: () => api.get('/v1/reports/customer-balance'),

  // Preferences
  getPreferences: () => api.get('/v1/reports/preferences'),
  updatePreferences: (data: any) => api.patch('/v1/reports/preferences', data),

  // Advanced Analytics
  getComparativeProfitLoss: (params: { currentFrom: string; currentTo: string; previousFrom: string; previousTo: string }) =>
    api.get('/v1/reports/comparative-pl', { params }),
  getCFOBenchmarks: () => api.get('/v1/reports/benchmark-overview'),
};

// ============================================
// PAYMENT FLOW REPORTS API (Real-time Transaction Data)
// ============================================
export const paymentFlowApi = {
  // Summary dashboard with all payment metrics
  getSummary: (params?: { startDate?: string; endDate?: string }) =>
    api.get('/v1/reports/payment-flow/summary', { params }),

  // Customer payments report with filters
  getCustomerPayments: (params?: {
    startDate?: string;
    endDate?: string;
    status?: string;
    customerId?: string;
    gateway?: string;
    method?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) => api.get('/v1/reports/payment-flow/customer-payments', { params }),

  // Vendor payments report with filters
  getVendorPayments: (params?: {
    startDate?: string;
    endDate?: string;
    status?: string;
    vendorId?: string;
    method?: string;
    paymentType?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) => api.get('/v1/reports/payment-flow/vendor-payments', { params }),

  // Bank reconciliation report
  getReconciliation: (params?: {
    startDate?: string;
    endDate?: string;
    bankAccountId?: string;
    isReconciled?: boolean;
    matchedType?: string;
    page?: number;
    limit?: number;
  }) => api.get('/v1/reports/payment-flow/reconciliation', { params }),

  // Cash flow time-series data for charts
  getCashFlow: (params?: {
    startDate?: string;
    endDate?: string;
    period?: 'daily' | 'weekly' | 'monthly';
    bankAccountId?: string;
  }) => api.get('/v1/reports/payment-flow/cash-flow', { params }),

  // Export payment reports
  exportReport: (params: {
    type: 'customer-payments' | 'vendor-payments' | 'cash-flow';
    format?: 'csv' | 'json';
    startDate?: string;
    endDate?: string;
  }) => api.get('/v1/reports/payment-flow/export', { params }),
};

// Bank Reconciliation
export const bankingApi = {
  // Bank Accounts
  getAccounts: () => api.get('/v1/banking/accounts'),
  createAccount: (data: any) => api.post('/v1/banking/accounts', data),
  updateAccount: (id: string, data: any) => api.put(`/v1/banking/accounts/${id}`, data),
  deleteAccount: (id: string) => api.delete(`/v1/banking/accounts/${id}`),

  // Transactions
  getTransactions: (accountId: string, params?: any) => api.get(`/v1/banking/accounts/${accountId}/transactions`, { params }),
  addTransaction: (accountId: string, data: any) => api.post(`/v1/banking/accounts/${accountId}/transactions`, data),
  updateTransaction: (transactionId: string, data: any) => api.put(`/v1/banking/transactions/${transactionId}`, data),
  deleteTransaction: (transactionId: string) => api.delete(`/v1/banking/transactions/${transactionId}`),
  importTransactions: (accountId: string, transactions: any[]) => api.post(`/v1/banking/accounts/${accountId}/transactions/import`, { transactions }),

  // NEW: Import with duplicate detection
  importTransactionsSmart: (accountId: string, transactions: any[]) =>
    api.post(`/v1/banking/accounts/${accountId}/transactions/import-smart`, { transactions }),

  // Reconciliation
  getUnreconciled: (accountId: string) => api.get(`/v1/banking/accounts/${accountId}/unreconciled`),
  getSummary: (accountId: string) => api.get(`/v1/banking/accounts/${accountId}/summary`),
  reconcile: (transactionId: string, data: any) => api.post(`/v1/banking/transactions/${transactionId}/reconcile`, data),
  unreconcile: (transactionId: string) => api.post(`/v1/banking/transactions/${transactionId}/unreconcile`),

  // NEW: Batch operations
  batchReconcile: (data: { transactionIds: string[] }) =>
    api.post('/v1/banking/transactions/batch-reconcile', data),

  // Balance verification
  verifyBalance: (accountId: string, data: { statementBalance: number; statementDate: string }) =>
    api.post(`/v1/banking/accounts/${accountId}/verify-balance`, data),

  // Split transaction
  splitTransaction: (transactionId: string, data: { splits: { amount: number; categoryId?: string; categoryName?: string; description?: string }[] }) =>
    api.post(`/v1/banking/transactions/${transactionId}/split`, data),

  // Magic Reconcile (Combine Rules + AI)
  magicReconcile: (accountId: string, data: { dryRun?: boolean; autoApproveThreshold?: number }) =>
    api.post(`/v1/banking/accounts/${accountId}/magic-reconcile`, data),

  // ============================================
  // AI RECONCILIATION (Enterprise Feature)
  // ============================================

  // AI Reconciliation Status
  getAIStatus: () => api.get('/v1/banking/ai-reconciliation/status'),

  // Get AI match suggestions for a transaction
  getAISuggestions: (transactionId: string, params?: { useAI?: boolean; maxMatches?: number; minConfidence?: number }) =>
    api.get(`/v1/banking/ai-reconciliation/suggestions/${transactionId}`, { params }),

  // Reconcile with AI suggestion
  aiReconcile: (data: { transactionId: string; matchedType: string; matchedId: string }) =>
    api.post('/v1/banking/ai-reconciliation/reconcile', data),

  // Bulk auto-reconcile with AI
  bulkAutoReconcile: (data: { accountId: string; confidenceThreshold?: number; maxTransactions?: number; dryRun?: boolean; useAI?: boolean }) =>
    api.post('/v1/banking/ai-reconciliation/bulk-reconcile', data),

  // Get learned patterns
  getPatterns: () => api.get('/v1/banking/ai-reconciliation/patterns'),

  // ============================================
  // BANKING SETTINGS (Enterprise Feature)
  // ============================================

  // Get banking settings
  getSettings: () => api.get('/v1/banking/settings'),

  // Update banking settings
  updateSettings: (data: {
    autoReconcileEnabled?: boolean;
    autoReconcileThreshold?: number;
    matchToleranceDays?: number;
    matchTolerancePercent?: number;
    syncFrequency?: string;
    notifyOnUnreconciled?: boolean;
    baseCurrency?: string;
  }) => api.put('/v1/banking/settings', data),

  // Get reconciliation stats
  getReconciliationStats: (params?: { days?: number }) =>
    api.get('/v1/banking/settings/stats', { params }),

  // Initialize chart of accounts
  initializeAccounts: () => api.post('/v1/banking/settings/init-accounts'),
};


// Inventory Management
export const inventoryApi = {
  // Warehouses
  getWarehouses: () => api.get('/v1/inventory/warehouses'),
  createWarehouse: (data: any) => api.post('/v1/inventory/warehouses', data),
  updateWarehouse: (id: string, data: any) => api.put(`/v1/inventory/warehouses/${id}`, data),
  deleteWarehouse: (id: string) => api.delete(`/v1/inventory/warehouses/${id}`),

  // Inventory Dashboard
  getOverview: (params?: { warehouseId?: string; lowStock?: boolean; search?: string }) =>
    api.get('/v1/inventory/overview', { params }),
  getLowStockAlerts: () => api.get('/v1/inventory/low-stock'),
  getValuation: (params?: { warehouseId?: string; categoryId?: string }) =>
    api.get('/v1/inventory/valuation', { params }),

  // Stock Adjustments
  adjustStock: (itemId: string, data: { quantity: number; type?: string; notes?: string; warehouseId?: string }) =>
    api.post(`/v1/inventory/items/${itemId}/adjust`, data),
  getStockHistory: (itemId: string, params?: { limit?: number }) =>
    api.get(`/v1/inventory/items/${itemId}/history`, { params }),
  setReorderConfig: (itemId: string, data: { reorderPoint: number; reorderQuantity?: number; preferredVendorId?: string }) =>
    api.put(`/v1/inventory/items/${itemId}/reorder-point`, data),
  bulkSetReorderPoints: (items: { itemId: string; reorderPoint: number }[]) =>
    api.post('/v1/inventory/bulk-reorder-points', { items }),
};

// ============================================
// LOGISTICS SOP (SMF COMPLIANCE)
// ============================================
export const logisticsSopApi = {
  // Gate Pass
  getGatePasses: (params?: any) => api.get('/v1/logistics/gate-passes', { params }),
  createGatePass: (data: any) => api.post('/v1/logistics/gate-passes', data),
  recordGateOut: (id: string, data: any) => api.put(`/v1/logistics/gate-passes/${id}/exit`, data),

  // Loading Advice
  getLoadingAdvices: (params?: any) => api.get('/v1/logistics/loading-advice', { params }),
  getLoadingAdviceById: (id: string) => api.get(`/v1/logistics/loading-advice/${id}`),
  createLoadingAdvice: (data: any) => api.post('/v1/logistics/loading-advice', data),
  verifyLoading: (id: string) => api.put(`/v1/logistics/loading-advice/${id}/verify`),

  // Dispatch Orders
  createDispatchOrder: (data: any) => api.post('/v1/logistics/dispatch-orders', data),
  verifyQuality: (id: string, data: any) => api.put(`/v1/logistics/dispatch-orders/${id}/quality-verify`, data),

  // Quality Verifications (SMF Standard)
  getQualityVerifications: (params?: any) => api.get('/v1/logistics/quality-verifications', { params }),
  createQualityVerification: (data: any) => api.post('/v1/logistics/quality-verifications', data),
};

// ============================================
// PURCHASE QUOTATION (SMF SOP)
// ============================================
export const purchaseQuotationApi = {
  getAll: (params?: any) => api.get('/v1/companies/purchase-quotations', { params }),
  create: (data: any) => api.post('/v1/companies/purchase-quotations', data),
  getById: (id: string) => api.get(`/v1/companies/purchase-quotations/${id}`),
  update: (id: string, data: any) => api.put(`/v1/companies/purchase-quotations/${id}`, data),
  verify: (id: string) => api.patch(`/v1/companies/purchase-quotations/${id}/verify`),
  convertToPO: (id: string) => api.post(`/v1/companies/purchase-quotations/${id}/convert-to-po`),
};

// ============================================
// BROKER MANAGEMENT
// ============================================
export const brokerApi = {
  getAll: (params?: any) => api.get('/v1/brokers', { params }),
  create: (data: any) => api.post('/v1/brokers', data),
  getById: (id: string) => api.get(`/v1/brokers/${id}`),
  update: (id: string, data: any) => api.put(`/v1/brokers/${id}`, data),
  delete: (id: string) => api.delete(`/v1/brokers/${id}`),
};

// ============================================
// QUALITY TESTING
// ============================================
export const qualityApi = {
  getVerifications: (params?: any) => api.get('/v1/quality', { params }),
  createVerification: (data: any) => api.post('/v1/quality', data),
  getById: (id: string) => api.get(`/v1/quality/${id}`),
};



// ============================================
// FINANCIAL INSIGHTS (AI-Powered)
// ============================================

export const insightsApi = {
  // Project Profitability Report
  getProjectProfitability: (projectId: string) =>
    api.get(`/v1/insights/projects/${projectId}/profitability`),

  // Projects Summary
  getProjectsSummary: () =>
    api.get('/v1/insights/projects/summary'),

  // Cash Flow Forecast
  getCashFlowForecast: (days = 30) =>
    api.get('/v1/insights/cash-flow/forecast?days=${days}'),
};

export const journalApi = {
  getVouchers: (params?: any) => api.get('/v1/accounting/journals', { params }),
  getVoucher: (id: string) => api.get(`/v1/accounting/journals/${id}`),
  createVoucher: (data: any) => api.post('/v1/accounting/journals', data),
  voidVoucher: (id: string) => api.delete(`/v1/accounting/journals/${id}`),
};

export const accountApi = {
  getAll: () => api.get('/v1/accounting/accounts'),
  getById: (id: string) => api.get(`/v1/accounting/accounts/${id}`),
};


export const chatbotApi = {
  getQuestions: () => api.get('/v1/chatbot/questions'),
  getSuggestions: () => api.get('/v1/chatbot/suggestions'),
  ask: (data: { question: string }) => api.post('/v1/chatbot', data),

  // Streaming endpoint (returns EventSource URL)
  getStreamUrl: () => `${api.defaults.baseURL}/v1/chatbot/stream`,

  // Function calling
  getFunctions: () => api.get('/v1/chatbot/functions'),
  executeFunction: (data: { functionName: string; args: Record<string, any>; confirmed?: boolean }) =>
    api.post('/v1/chatbot/functions/execute', data),

  // History
  getHistory: (params?: { limit?: number; customerId?: string; vendorId?: string }) => api.get('/v1/chatbot/history', { params }),
  clearHistory: () => api.delete('/v1/chatbot/history'),

  // Analytics
  getAnalytics: (params?: { days?: number }) => api.get('/v1/chatbot/analytics', { params }),

  // Health
  getHealth: () => api.get('/v1/chatbot/health'),
};

export const reminderApi = {
  getPending: () => api.get('/v1/reminders/pending'),
  trigger: (data?: { mode?: 'manual' | 'automatic'; channel?: string; tone?: string; language?: string }) => api.post('/v1/reminders/trigger', data || {}),
  remindInvoice: (invoiceId: string, data?: { channel: string; language?: string; tone?: string }) => api.post(`/v1/reminders/${invoiceId}/remind`, data || {}),
  previewReminder: (invoiceId: string, data: { channel: string; tone?: string; language?: string }) => api.post(`/v1/reminders/${invoiceId}/preview`, data),
  getReminderStatus: (invoiceId: string) => api.get(`/v1/reminders/${invoiceId}/reminder-status`),
  resetReminder: (invoiceId: string) => api.post(`/v1/reminders/${invoiceId}/reset-reminder`),
  createSchedule: (invoiceId: string, data: any) => api.post(`/v1/reminders/${invoiceId}/schedule`, data),
  createMultipleSchedules: (invoiceId: string, data: any) => api.post(`/v1/reminders/${invoiceId}/schedules`, data),
  getSchedules: (invoiceId: string) => api.get(`/v1/reminders/${invoiceId}/schedules`),
  getScheduleById: (scheduleId: string) => api.get(`/v1/reminders/schedules/${scheduleId}`),
  executeSchedule: (scheduleId: string) => api.post(`/v1/reminders/schedules/${scheduleId}/execute`),
  cancelSchedule: (scheduleId: string) => api.delete(`/v1/reminders/schedules/${scheduleId}`),
  deleteAllSchedules: (invoiceId: string) => api.delete(`/v1/reminders/${invoiceId}/schedules`),
  autoSchedule: (invoiceId: string, data: any) => api.post(`/v1/reminders/${invoiceId}/auto-schedule`, data),
  createSchedulePattern: (invoiceId: string, data: any) => api.post(`/v1/reminders/${invoiceId}/schedule-pattern`, data),
  getAvailablePatterns: () => api.get('/v1/reminders/patterns'),

  // Analytics & Suggestions
  getSmartSuggestion: (invoiceId: string) => api.get(`/v1/reminders/analytics/suggestion/${invoiceId}`),
  getAnalyticsDashboard: () => api.get('/v1/reminders/analytics/dashboard'),
  getCustomerProfile: (customerId: string) => api.get(`/v1/reminders/analytics/customer/${customerId}`),

  // Escalation Workflows
  getAllEscalations: () => api.get('/v1/reminders/escalation/all'),
  createEscalation: (invoiceId: string) => api.post(`/v1/reminders/escalation/${invoiceId}`),
  executeEscalationStep: (invoiceId: string) => api.post(`/v1/reminders/escalation/${invoiceId}/execute`),
  getEscalationStatus: (invoiceId: string) => api.get(`/v1/reminders/escalation/${invoiceId}/status`),
  cancelEscalation: (invoiceId: string) => api.post(`/v1/reminders/escalation/${invoiceId}/cancel`),
};

// Fixed Asset Management
export const fixedAssetApi = {
  // CRUD
  getAll: (params?: { status?: string; category?: string }) =>
    api.get('/v1/assets', { params }),
  getById: (id: string) => api.get(`/v1/assets/${id}`),
  create: (data: any) => api.post('/v1/assets', data),
  update: (id: string, data: any) => api.put(`/v1/assets/${id}`, data),
  delete: (id: string) => api.delete(`/v1/assets/${id}`),

  // Depreciation
  runDepreciation: (id: string, data?: { year?: number; month?: number }) =>
    api.post(`/v1/assets/${id}/depreciate`, data || {}),
  runMonthlyDepreciation: (data?: { year?: number; month?: number }) =>
    api.post('/v1/assets/depreciate/all', data || {}),
  getSchedule: (id: string) => api.get(`/v1/assets/${id}/schedule`),

  // Disposal
  dispose: (id: string, data: { disposalPrice?: number; disposalReason?: string; disposalDate?: string }) =>
    api.post(`/v1/assets/${id}/dispose`, data),

  // Reports
  getRegister: (params?: { category?: string; status?: string }) =>
    api.get('/v1/assets/reports/register', { params }),
};



// ---------- EMPLOYEE (team-service) — employee-scoped endpoints (use employeeApi)
export const employeeAuthApi = {
  // Supports login by email (preferred) or employeeId
  login: (data: { employeeId?: string; email?: string; password: string }) =>
    employeeApi.post("/v1/teams/employee/login", data, { withCredentials: false }),
  getProfile: () => employeeApi.get("/v1/teams/profile"),
  getAccess: () => employeeApi.get("/v1/teams/employee/access"),
  logout: () => employeeApi.post("/v1/teams/employee/logout"),
};

// Employee data proxy endpoints (team service provides these)
export const employeeDataApi = {
  customers: {
    getAll: (params?: any) =>
      employeeApi.get("/v1/teams/customers", { params }),
    create: (data: any) =>
      employeeApi.post("/v1/teams/customers", data),
    update: (id: string, data: any) =>
      employeeApi.put(`/v1/teams/customers/${id}`, data),
    delete: (id: string) =>
      employeeApi.delete(`/v1/teams/customers/${id}`),
  },
  products: {
    getAll: (params?: any) =>
      employeeApi.get("/v1/teams/products", { params }),
    create: (data: any) =>
      employeeApi.post("/v1/teams/products", data),
  },
  invoices: {
    getAll: (params?: any) =>
      employeeApi.get("/v1/teams/invoices", { params }),
    create: (data: any) =>
      employeeApi.post("/v1/teams/invoices", data),
  },
  reports: {
    get: (params?: any) =>
      employeeApi.get("/v1/teams/reports", { params }),
    sendEmail: (data?: { email?: string }) =>
      employeeApi.post("/v1/teams/reports/email", data || {}),
  },
};


// Bank (RazorpayX)
export const bankApi = {
  sync: (params?: any) => api.get('/v1/transactions/bank/sync', { params }),
  getBalance: () => api.get('/v1/transactions/bank/balance'),
  getPayouts: (params?: any) => api.get('/v1/transactions/bank/payouts', { params }),
  createPayout: (data: any) => api.post('/v1/transactions/bank/payouts', data),
  createContact: (data: any) => api.post('/v1/transactions/bank/contacts', data),
  createFundAccount: (data: any) => api.post('/v1/transactions/bank/fund-accounts', data),
};


// Subscription Management
export const subscriptionApi = {
  getCurrent: () => api.get('/v1/subscriptions/current'),
  getStatus: () => api.get('/v1/subscriptions/status'),
  getHistory: () => api.get('/v1/subscriptions/history'),
  createTrial: (data: { companyId: string; planType?: string }) =>
    api.post('/v1/subscriptions/trial', data),
  upgrade: (data: { planId: string }) =>
    api.post('/v1/subscriptions/upgrade', data),
  cancel: (data: { reason?: string; cancelImmediately?: boolean }) =>
    api.post('/v1/subscriptions/cancel', data),
  getUsage: () => api.get('/v1/subscriptions/usage'),
};

// Subscription Plans
export const planApi = {
  getAll: () => api.get('/v1/plans'),
  getById: (id: string) => api.get(`/v1/plans/${id}`),
};

// Billing / Payments
export const billingApi = {
  createOrder: (data: { planId: string; amount: number; companyId?: string }) =>
    api.post('/v1/billing/create-order', data),
  verifyPayment: (data: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    companyId?: string;
    planId?: string;      // Primary - plan ID from database
    planType?: string;    // Fallback - plan type for backwards compatibility
  }) => api.post('/v1/billing/verify-payment', data),
  downloadInvoice: (invoiceId: string) =>
    api.get(`/v1/billing/invoices/${invoiceId}/download`),
  getInvoices: () => api.get('/v1/billing/invoices'),
  activateTrial: (data: { planType: string; companyId: string; companyName?: string }) =>
    api.post('/v1/subscriptions/trial', data),
};

// ============================================
// CUSTOMER CONTRACT API (Admin Management)
// ============================================
export const contractApi = {
  getAll: (params?: { customerId?: string; vendorId?: string; status?: string; search?: string; page?: number; limit?: number }) =>
    api.get('/v1/contracts', { params }),
  getStats: (params?: { customerId?: string; vendorId?: string }) => api.get('/v1/contracts/stats', { params }),
  getById: (id: string) => api.get(`/v1/contracts/${id}`),
  create: (data: any) => api.post('/v1/contracts', data),
  update: (id: string, data: any) => api.put(`/v1/contracts/${id}`, data),
  delete: (id: string) => api.delete(`/v1/contracts/${id}`),
  sendForAcknowledgment: (id: string) => api.post(`/v1/contracts/${id}/send`),
  uploadDocument: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('document', file);
    return api.post(`/v1/contracts/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  activate: (id: string) => api.post(`/v1/contracts/${id}/activate`),
  terminate: (id: string, reason?: string) => api.post(`/v1/contracts/${id}/terminate`, { reason }),
  getDownloadUrl: (id: string) => api.get(`/v1/contracts/${id}/download`),
};

// ============================================
// ADMIN TICKET API (Support Tickets Management)
// ============================================
export const ticketApi = {
  getAll: (params?: { customerId?: string; status?: string; priority?: string; page?: number; limit?: number }) =>
    api.get('/v1/tickets', { params }),
  getStats: () => api.get('/v1/tickets/stats'),
  getById: (id: string) => api.get(`/v1/tickets/${id}`),
  addReply: (id: string, message: string) => api.post(`/v1/tickets/${id}/reply`, { message }),
  updateStatus: (id: string, status: string) => api.patch(`/v1/tickets/${id}/status`, { status }),
};

// ============================================
// ADMIN DOCUMENT API (Customer Documents Management)
// ============================================
export const documentApi = {
  getAll: (params?: { customerId?: string; status?: string; documentType?: string; page?: number; limit?: number }) =>
    api.get('/v1/documents', { params }),
  getStats: () => api.get('/v1/documents/stats'),
  getById: (id: string) => api.get(`/v1/documents/${id}`),
  approve: (id: string) => api.post(`/v1/documents/${id}/approve`),
  reject: (id: string, reason?: string) => api.post(`/v1/documents/${id}/reject`, { reason }),
  getDownloadUrl: (id: string) => api.get(`/v1/documents/${id}/download`),
};

// ============================================
// ADMIN VENDOR DOCUMENT API (Vendor Documents Management)
// ============================================
export const vendorDocumentApi = {
  getAll: (params?: { vendorId?: string; status?: string; fileType?: string; page?: number; limit?: number }) =>
    api.get('/v1/companies/vendor-documents', { params }),
  getStats: () => api.get('/v1/companies/vendor-documents/pending-summary'),
  getById: (id: string) => api.get(`/v1/companies/vendor-documents/${id}`),
  approve: (id: string, reviewNotes?: string) => api.post(`/v1/companies/vendor-documents/${id}/approve`, { reviewNotes }),
  reject: (id: string, reason?: string) => api.post(`/v1/companies/vendor-documents/${id}/reject`, { reason }),
  getDownloadUrl: (id: string) => api.get(`/v1/companies/vendor-documents/${id}/download`),
};

// ============================================
// ADMIN PAYMENT API (Payment Management)
// ============================================
export const paymentApi = {
  getAll: (params?: { customerId?: string; status?: string; page?: number; limit?: number }) =>
    api.get('/v1/payments', { params }),
  getStats: () => api.get('/v1/payments/stats'),
  approve: (id: string, data?: { paymentMethod?: string; referenceNumber?: string; notes?: string }) =>
    api.post(`/v1/payments/${id}/approve`, data),
  reject: (id: string, reason?: string) =>
    api.post(`/v1/payments/${id}/reject`, { reason }),

  // Record manual/cash payment for an invoice or sales order advance
  recordManual: (data: {
    invoiceId?: string;
    salesOrderId?: string;
    customerId?: string;
    type?: 'INVOICE_PAYMENT' | 'ADVANCE_DEPOSIT';
    amount: number;
    method?: string;
    transactionId?: string;
    notes?: string;
    paidAt?: string;
  }) => api.post('/v1/payments/record', data),

  // Get pending sales orders for advance payments
  getPendingOrders: () => api.get('/v1/sales-orders', { params: { status: 'Confirmed,Processing' } }),

  // Get payments for a specific invoice
  getInvoicePayments: (invoiceId: string) =>
    api.get(`/v1/invoices/${invoiceId}/payments`),
};

// ============================================
// ADMIN VENDOR PAYMENT API (Simplified - No Approval)
// ============================================
export const vendorPaymentApi = {
  getAll: (params?: { vendorId?: string; status?: string; purchaseOrderId?: string; page?: number; limit?: number }) =>
    api.get('/v1/companies/vendor-payments', { params }),
  getStats: () => api.get('/v1/companies/vendor-payments/stats'),
  getById: (id: string) => api.get(`/v1/companies/vendor-payments/${id}`),
  create: (data: {
    vendorId: string;
    amount: number;
    method: string;
    referenceNumber?: string;
    bankName?: string;
    chequeNumber?: string;
    chequeDate?: string;
    paymentDate?: string;
    purchaseOrderId?: string;
    notes?: string;
  }) => api.post('/v1/companies/vendor-payments', data),
  cancel: (id: string, reason?: string) =>
    api.post(`/v1/companies/vendor-payments/${id}/cancel`, { reason }),
};

// ============================================
// ADMIN VENDOR BILL SUBMISSION API
// ============================================
export const vendorBillSubmissionApi = {
  getAll: (params?: { vendorId?: string; status?: string; page?: number; limit?: number }) =>
    api.get('/v1/companies/vendor-bill-submissions', { params }),
  getStats: () => api.get('/v1/companies/vendor-bill-submissions/stats'),
  approve: (id: string, data?: { notes?: string }) =>
    api.post(`/v1/companies/vendor-bill-submissions/${id}/approve`, data || {}),
  reject: (id: string, reason?: string) =>
    api.post(`/v1/companies/vendor-bill-submissions/${id}/reject`, { reason }),
};





// CUSTOMER PORTAL API (Admin endpoints - uses main api with admin auth)
export const customerPortalApi = {
  // Admin endpoints (requires company auth)
  createAccess: (data: { customerId: string; email: string; password: string }) =>
    api.post('/v1/customer-portal/admin/access', data),
  getAllAccesses: () =>
    api.get('/v1/customer-portal/admin/access'),
  toggleAccess: (id: string) =>
    api.post(`/v1/customer-portal/admin/access/${id}/toggle`),
  deleteAccess: (id: string) =>
    api.delete(`/v1/customer-portal/admin/access/${id}`),
  togglePaymentPermission: (id: string) =>
    api.post(`/v1/customer-portal/admin/access/${id}/toggle-payment`),
};

// VENDOR PORTAL API (Admin endpoints - uses main api with admin auth)
export const vendorPortalApi = {
  // Admin endpoints (requires company auth)
  createAccess: (data: { vendorId: string; email: string; password: string }) =>
    api.post('/v1/vendor-portal/admin/access', data),
  getAllAccesses: () =>
    api.get('/v1/vendor-portal/admin/access'),
  toggleAccess: (id: string) =>
    api.post(`/v1/vendor-portal/admin/access/${id}/toggle`),
  deleteAccess: (id: string) =>
    api.delete(`/v1/vendor-portal/admin/access/${id}`),
};

// ============================================
// CUSTOMER PORTAL APIs (uses dedicated portalApi instance)
// ============================================
import portalApi from './portal-api';
// Customer portal auth - uses portalApi for clean separation
export const portalAuthApi = {
  login: (data: { email: string; password: string; companyId: string }) =>
    portalApi.post('/v1/customer-portal/auth/login', data),
};




// ============================================
// SALES ORDERS API
// ============================================
export const salesOrderApi = {
  getAll: (params?: { status?: string; customerId?: string; page?: number; limit?: number }) =>
    api.get('/v1/sales-orders', { params }),
  create: (data: any) => api.post('/v1/sales-orders', data),
  getById: (id: string) => api.get(`/v1/sales-orders/${id}`),
  update: (id: string, data: any) => api.put(`/v1/sales-orders/${id}`, data),
  delete: (id: string) => api.delete(`/v1/sales-orders/${id}`),
  confirm: (id: string) => api.post(`/v1/sales-orders/${id}/confirm`),
  convertToInvoice: (id: string, data?: any) => api.post(`/v1/sales-orders/${id}/convert-to-invoice`, data),
  getSummary: () => api.get('/v1/sales-orders/summary'),
  download: (id: string) => api.get(`/v1/sales-orders/${id}/pdf`),
};

// ============================================
// BUDGETS API
// ============================================
export const budgetApi = {
  getAll: (params?: { status?: string; fiscalYear?: number; page?: number; limit?: number }) =>
    api.get('/v1/budgets', { params }),
  create: (data: any) => api.post('/v1/budgets', data),
  getById: (id: string) => api.get(`/v1/budgets/${id}`),
  update: (id: string, data: any) => api.put(`/v1/budgets/${id}`, data),
  delete: (id: string) => api.delete(`/v1/budgets/${id}`),
  activate: (id: string) => api.post(`/v1/budgets/${id}/activate`),
  addItem: (id: string, data: any) => api.post(`/v1/budgets/${id}/items`, data),
  updateItem: (id: string, itemId: string, data: any) => api.put(`/v1/budgets/${id}/items/${itemId}`, data),
  getVsActual: (id: string, params?: { startDate?: string; endDate?: string }) =>
    api.get(`/v1/budgets/${id}/vs-actual`, { params }),
  getAlerts: () => api.get('/v1/budgets/alerts'),

  // NEW: Forecasting and analytics
  getForecast: (id: string) => api.get(`/v1/budgets/${id}/forecast`),
  getMonthlyBreakdown: (id: string) => api.get(`/v1/budgets/${id}/monthly`),
  clone: (id: string, data: { name?: string; fiscalYear?: string; startDate?: string; endDate?: string; adjustmentPercent?: number }) =>
    api.post(`/v1/budgets/${id}/clone`, data),
};


// ============================================
// TIME TRACKING API
// ============================================
export const timeTrackingApi = {
  getAll: (params?: { projectId?: string; customerId?: string; startDate?: string; endDate?: string; page?: number }) =>
    api.get('/v1/time-entries', { params }),
  create: (data: any) => api.post('/v1/time-entries', data),
  getById: (id: string) => api.get(`/v1/time-entries/${id}`),
  update: (id: string, data: any) => api.put(`/v1/time-entries/${id}`, data),
  delete: (id: string) => api.delete(`/v1/time-entries/${id}`),
  // Timer operations
  getRunningTimer: () => api.get('/v1/time-entries/timer/running'),
  startTimer: (data: any) => api.post('/v1/time-entries/timer/start', data),
  stopTimer: (id: string) => api.post(`/v1/time-entries/timer/${id}/stop`),
  // Reports
  getByProject: (params?: { startDate?: string; endDate?: string }) =>
    api.get('/v1/time-entries/reports/by-project', { params }),
};

// ============================================
// AUDIT LOGS API
// ============================================
export const auditLogApi = {
  getAll: (params?: { action?: string; resource?: string; startDate?: string; endDate?: string; page?: number; limit?: number }) =>
    api.get('/v1/audit-logs', { params }),
  getById: (id: string) => api.get(`/v1/audit-logs/${id}`),
  getSummary: (days?: number) => api.get('/v1/audit-logs/summary', { params: { days } }),
  getActionTypes: () => api.get('/v1/audit-logs/action-types'),
  getUserActivity: (userId: string, params?: any) => api.get(`/v1/audit-logs/user/${userId}`, { params }),
};

// ============================================
// VENDOR CREDITS API (Debit Notes)
// ============================================
export const vendorCreditApi = {
  getAll: (params?: { status?: string; vendorId?: string; page?: number; limit?: number }) =>
    api.get('/v1/vendor-credits', { params }),
  create: (data: any) => api.post('/v1/vendor-credits', data),
  getById: (id: string) => api.get(`/v1/vendor-credits/${id}`),
  applyToBill: (id: string, data: { billId: string; amount: number }) =>
    api.post(`/v1/vendor-credits/${id}/apply`, data),
  void: (id: string) => api.post(`/v1/vendor-credits/${id}/void`),
  getSummary: () => api.get('/v1/vendor-credits/summary'),
  download: (id: string) => api.get(`/v1/vendor-credits/download/${id}`),
};

export const debitNoteApi = vendorCreditApi;


// ============================================
// BANK RULES API
// ============================================
export const bankRuleApi = {
  getAll: (params?: { isActive?: boolean }) => api.get('/v1/bank-rules', { params }),
  create: (data: any) => api.post('/v1/bank-rules', data),
  getById: (id: string) => api.get(`/v1/bank-rules/${id}`),
  update: (id: string, data: any) => api.put(`/v1/bank-rules/${id}`, data),
  delete: (id: string) => api.delete(`/v1/bank-rules/${id}`),
  toggle: (id: string) => api.post(`/v1/bank-rules/${id}/toggle`),
  apply: (data: { transactionDescription: string; transactionAmount?: number; transactionType?: string }) =>
    api.post('/v1/bank-rules/apply', data),
};

// ============================================
// BATCH / SERIAL INVENTORY API
// ============================================
export const batchSerialApi = {
  // Summary
  getSummary: () => api.get('/v1/inventory/summary'),
  // Batches
  getBatches: (params?: { itemId?: string; status?: string; expiringSoon?: boolean; page?: number }) =>
    api.get('/v1/inventory/batches', { params }),
  createBatch: (data: any) => api.post('/v1/inventory/batches', data),
  getBatch: (id: string) => api.get(`/v1/inventory/batches/${id}`),
  updateBatchQuantity: (id: string, data: { quantityChange: number; reason?: string }) =>
    api.patch(`/v1/inventory/batches/${id}/quantity`, data),
  // Serial Numbers
  getSerials: (params?: { itemId?: string; status?: string; page?: number }) =>
    api.get('/v1/inventory/serials', { params }),
  createSerials: (data: { itemId: string; serialNumbers: string[]; warehouseId?: string }) =>
    api.post('/v1/inventory/serials', data),
  getSerial: (id: string) => api.get(`/v1/inventory/serials/${id}`),
  updateSerialStatus: (id: string, data: { status: string; customerId?: string; invoiceId?: string }) =>
    api.patch(`/v1/inventory/serials/${id}/status`, data),
};

// ============================================
// GOODS RECEIPT API
// ============================================
export const goodsReceiptApi = {
  getAll: (params?: { vendorId?: string; purchaseOrderId?: string; status?: string; page?: number }) =>
    api.get('/v1/goods-receipts', { params }),
  create: (data: any) => api.post('/v1/goods-receipts', data),
  getById: (id: string) => api.get(`/v1/goods-receipts/${id}`),
  markAsInspected: (id: string) => api.post(`/v1/goods-receipts/${id}/inspect`),
  getThreeWayMatch: (purchaseOrderId: string) => api.get(`/v1/goods-receipts/match/${purchaseOrderId}`),
};

// ============================================
// CUSTOMER INSIGHTS API
// ============================================
export const customerInsightApi = {
  getAll: (params?: { segment?: string; minLifetimeValue?: number; page?: number }) =>
    api.get('/v1/customer-insights', { params }),
  getById: (customerId: string) => api.get(`/v1/customer-insights/${customerId}`),
  calculate: (customerId: string) => api.post(`/v1/customer-insights/${customerId}/calculate`),
  batchCalculate: () => api.post('/v1/customer-insights/batch-calculate'),
  getSegments: () => api.get('/v1/customer-insights/segments'),
  getAtRisk: (threshold?: number) => api.get('/v1/customer-insights/at-risk', { params: { threshold } }),
};

// ============================================
// VENDOR INSIGHTS API
// ============================================
export const vendorInsightApi = {
  getById: (vendorId: string) => api.get(`/v1/vendor-insights/${vendorId}`),
  calculate: (vendorId: string) => api.post(`/v1/vendor-insights/${vendorId}/calculate`),
};

// ============================================
// TWO-FACTOR AUTHENTICATION API
// ============================================
export const twoFactorApi = {
  getStatus: () => api.get('/v1/2fa/status'),
  setup: () => api.post('/v1/2fa/setup'),
  verify: (token: string) => api.post('/v1/2fa/verify', { token }),
  validate: (data: { userId: string; token?: string; backupCode?: string }) =>
    api.post('/v1/2fa/validate', data),
  disable: (token: string) => api.post('/v1/2fa/disable', { token }),
  regenerateBackupCodes: (token: string) => api.post('/v1/2fa/backup-codes/regenerate', { token }),
};

// ============================================
// EXPORT & BULK ACTIONS API
// ============================================
export const exportApi = {
  // Excel Exports
  invoices: (params?: { status?: string; startDate?: string; endDate?: string; ids?: string }) =>
    api.get('/v1/export/invoices', { params, responseType: 'blob' }),
  customers: () => api.get('/v1/export/customers', { responseType: 'blob' }),
  transactions: (params?: { type?: string; startDate?: string; endDate?: string }) =>
    api.get('/v1/export/transactions', { params, responseType: 'blob' }),
};

export const bulkActionApi = {
  // Bulk Invoice Actions
  sendInvoices: (invoiceIds: string[]) => api.post('/v1/export/invoices/bulk/send', { invoiceIds }),
  deleteInvoices: (invoiceIds: string[]) => api.post('/v1/export/invoices/bulk/delete', { invoiceIds }),
  sendReminders: (invoiceIds: string[]) => api.post('/v1/export/invoices/bulk/remind', { invoiceIds }),
};

// ============================================
// MEDIA UPLOAD API
// ============================================
export const mediaApi = {
  // Upload company logo
  uploadCompanyLogo: (file: File) => {
    const formData = new FormData();
    formData.append('logo', file);
    return api.post('/v1/media/company/logo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  // Upload company banner
  uploadCompanyBanner: (file: File) => {
    const formData = new FormData();
    formData.append('banner', file);
    return api.post('/v1/media/company/banner', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Upload vendor image
  uploadVendorImage: (vendorId: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post(`/v1/media/vendor/${vendorId}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Upload customer image
  uploadCustomerImage: (customerId: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post(`/v1/media/customer/${customerId}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Upload employee image
  uploadEmployeeImage: (employeeId: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post(`/v1/media/employee/${employeeId}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Delete media
  deleteMedia: (url: string) => api.delete('/v1/media/delete', { data: { url } }),
};

// ============================================
// LOGISTICS & SHIPMENT TRACKING API
// ============================================
export const logisticsApi = {
  // Shipments
  getShipments: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    type?: string;
    priority?: string;
    carrierId?: string;
    customerId?: string;
    vendorId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) => api.get('/v1/logistics/shipments', { params }),

  createShipment: (data: any) => api.post('/v1/logistics/shipments', data),
  getShipment: (id: string) => api.get(`/v1/logistics/shipments/${id}`),
  updateShipment: (id: string, data: any) => api.put(`/v1/logistics/shipments/${id}`, data),
  deleteShipment: (id: string) => api.delete(`/v1/logistics/shipments/${id}`),

  // Status & Events
  updateStatus: (id: string, data: {
    status: string;
    location?: string;
    city?: string;
    state?: string;
    pincode?: string;
    description?: string;
    remarks?: string;
    carrierStatus?: string;
    carrierCode?: string;
    carrierMessage?: string;
    eventTime?: string;
    deliveredTo?: string;
    deliveryOtp?: string;
    failureReason?: string;
  }) => api.post(`/v1/logistics/shipments/${id}/status`, data),

  addEvent: (id: string, data: {
    eventType?: string;
    status?: string;
    location?: string;
    city?: string;
    state?: string;
    pincode?: string;
    description?: string;
    remarks?: string;
    carrierStatus?: string;
    eventTime?: string;
    metadata?: any;
  }) => api.post(`/v1/logistics/shipments/${id}/events`, data),

  getTimeline: (id: string) => api.get(`/v1/logistics/shipments/${id}/timeline`),

  // Documents
  generateLabel: (id: string) => api.get(`/v1/logistics/shipments/${id}/label`),

  // Real-Time Location Tracking
  getCurrentLocations: (params?: { status?: string; limit?: number }) =>
    api.get('/v1/logistics/shipments/locations', { params }),
  updateLocation: (id: string, data: {
    latitude: number;
    longitude: number;
    heading?: number;
    speed?: number;
    altitude?: number;
    accuracy?: number;
    deviceId?: string;
    battery?: number;
    source?: string;
    address?: string;
    city?: string;
    state?: string;
  }) => api.post(`/v1/logistics/shipments/${id}/location`, data),
  getLocationHistory: (id: string, params?: { limit?: number; since?: string }) =>
    api.get(`/v1/logistics/shipments/${id}/locations`, { params }),
  stopTracking: (id: string) =>
    api.post(`/v1/logistics/shipments/${id}/stop-tracking`),

  // Bulk Operations
  bulkUpdateStatus: (data: { shipmentIds: string[]; status: string; description?: string }) =>
    api.post('/v1/logistics/shipments/bulk/status', data),

  // Create from Orders
  createFromSalesOrder: (salesOrderId: string, data?: any) =>
    api.post(`/v1/logistics/shipments/from-sales-order/${salesOrderId}`, data || {}),
  createFromPurchaseOrder: (purchaseOrderId: string, data?: any) =>
    api.post(`/v1/logistics/shipments/from-purchase-order/${purchaseOrderId}`, data || {}),

  // Dashboard
  getSummary: (params?: { startDate?: string; endDate?: string }) =>
    api.get('/v1/logistics/shipments/summary', { params }),

  // Carriers
  getCarriers: (params?: { isActive?: boolean; type?: string }) =>
    api.get('/v1/logistics/carriers', { params }),
  createCarrier: (data: any) => api.post('/v1/logistics/carriers', data),
  getCarrier: (id: string) => api.get(`/v1/logistics/carriers/${id}`),
  updateCarrier: (id: string, data: any) => api.put(`/v1/logistics/carriers/${id}`, data),
  deleteCarrier: (id: string) => api.delete(`/v1/logistics/carriers/${id}`),
  setDefaultCarrier: (id: string) => api.post(`/v1/logistics/carriers/${id}/default`),
  toggleCarrierStatus: (id: string) => api.post(`/v1/logistics/carriers/${id}/toggle-status`),

  // Carrier Utilities
  checkServiceability: (params: { destPincode: string; originPincode?: string; carrierId?: string }) =>
    api.get('/v1/logistics/carriers/serviceability', { params }),
  getRateEstimate: (params: { carrierId: string; weight: number; originPincode?: string; destPincode?: string; isCOD?: boolean }) =>
    api.get('/v1/logistics/carriers/rate-estimate', { params }),
  getCarrierStats: (params?: { carrierId?: string; startDate?: string; endDate?: string }) =>
    api.get('/v1/logistics/carriers/stats', { params }),

  // Rate Shopping
  compareRates: (params: {
    weight: number;
    originPincode?: string;
    destPincode?: string;
    length?: number;
    width?: number;
    height?: number;
    isCOD?: boolean;
    codAmount?: number;
    declaredValue?: number;
  }) => api.get('/v1/logistics/rates/compare', { params }),
  getCarrierQuote: (carrierId: string, params: {
    weight: number;
    length?: number;
    width?: number;
    height?: number;
    isCOD?: boolean;
    codAmount?: number;
    declaredValue?: number;
  }) => api.get(`/v1/logistics/rates/${carrierId}`, { params }),

  // ============================================
  // DRIVER MANAGEMENT (OWN FLEET)
  // ============================================

  // Driver CRUD
  getDrivers: (params?: {
    status?: string;
    vehicleType?: string;
    isActive?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) => api.get('/v1/logistics/drivers', { params }),

  createDriver: (data: {
    name: string;
    phone: string;
    email?: string;
    password?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    maxCapacity?: number;
    shiftStart?: string;
    shiftEnd?: string;
    licenseNumber?: string;
    licenseExpiry?: string;
  }) => api.post('/v1/logistics/drivers', data),

  getDriver: (id: string) => api.get(`/v1/logistics/drivers/${id}`),
  updateDriver: (id: string, data: any) => api.put(`/v1/logistics/drivers/${id}`, data),
  deleteDriver: (id: string) => api.delete(`/v1/logistics/drivers/${id}`),

  // Driver Status & Location
  updateDriverStatus: (id: string, status: string) =>
    api.post(`/v1/logistics/drivers/${id}/status`, { status }),

  updateDriverLocation: (id: string, data: {
    latitude: number;
    longitude: number;
    heading?: number;
    speed?: number;
    accuracy?: number;
    battery?: number;
  }) => api.post(`/v1/logistics/drivers/${id}/location`, data),

  // Available Drivers
  getAvailableDrivers: (params?: { vehicleType?: string; maxLoad?: number }) =>
    api.get('/v1/logistics/drivers/available', { params }),

  // Driver Stats
  getDriverStats: () => api.get('/v1/logistics/drivers/stats'),

  // Driver Assignment
  assignDriver: (shipmentId: string, driverId: string) =>
    api.post(`/v1/logistics/shipments/${shipmentId}/assign-driver`, { driverId }),

  unassignDriver: (shipmentId: string) =>
    api.post(`/v1/logistics/shipments/${shipmentId}/unassign-driver`),

  // =====================
  // DELIVERY SLOTS
  // =====================
  getDeliverySlots: (params?: { isActive?: boolean; type?: string }) =>
    api.get('/v1/logistics/delivery-slots', { params }),

  getDeliverySlot: (id: string) =>
    api.get(`/v1/logistics/delivery-slots/${id}`),

  createDeliverySlot: (data: {
    name: string;
    displayName?: string;
    startTime: string;
    endTime: string;
    type?: string;
    maxCapacity?: number;
    surcharge?: number;
    availableDays?: string[];
    isActive?: boolean;
  }) => api.post('/v1/logistics/delivery-slots', data),

  updateDeliverySlot: (id: string, data: Record<string, any>) =>
    api.put(`/v1/logistics/delivery-slots/${id}`, data),

  deleteDeliverySlot: (id: string) =>
    api.delete(`/v1/logistics/delivery-slots/${id}`),

  toggleDeliverySlot: (id: string) =>
    api.post(`/v1/logistics/delivery-slots/${id}/toggle`),

  getAvailableSlots: (params: { date: string; warehouseId?: string }) =>
    api.get('/v1/logistics/delivery-slots/available', { params }),

  getDeliverySlotStats: () =>
    api.get('/v1/logistics/delivery-slots/stats'),

  // =====================
  // PROOF OF DELIVERY (POD)
  // =====================
  generateDeliveryOtp: (shipmentId: string) =>
    api.post(`/v1/logistics/pod/${shipmentId}/otp/generate`),

  verifyDeliveryOtp: (shipmentId: string, otp: string) =>
    api.post(`/v1/logistics/pod/${shipmentId}/otp/verify`, { otp }),

  uploadProofOfDelivery: (shipmentId: string, data: {
    photoUrl?: string;
    signatureUrl?: string;
    deliveredTo?: string;
    notes?: string;
    latitude?: number;
    longitude?: number;
  }) => api.post(`/v1/logistics/pod/${shipmentId}/pod`, data),

  getProofOfDelivery: (shipmentId: string) =>
    api.get(`/v1/logistics/pod/${shipmentId}/pod`),

  completeDeliveryWithPod: (shipmentId: string, data: {
    otp?: string;
    photoUrl?: string;
    signatureUrl?: string;
    deliveredTo?: string;
    notes?: string;
    latitude?: number;
    longitude?: number;
    skipOtpVerification?: boolean;
  }) => api.post(`/v1/logistics/pod/${shipmentId}/complete`, data),

  markDeliveryFailed: (shipmentId: string, data: {
    reason: string;
    photoUrl?: string;
    latitude?: number;
    longitude?: number;
    reschedule?: boolean;
  }) => api.post(`/v1/logistics/pod/${shipmentId}/failed`, data),

  submitDeliveryRating: (shipmentId: string, data: {
    rating: number;
    feedback?: string;
  }) => api.post(`/v1/logistics/pod/${shipmentId}/rating`, data),

  // =====================
  // DISPATCH / AUTO-ASSIGN
  // =====================
  getDispatchQueue: (params?: { status?: string; priority?: string; limit?: number }) =>
    api.get('/v1/logistics/dispatch/queue', { params }),

  getDispatchStats: (date?: string) =>
    api.get('/v1/logistics/dispatch/stats', { params: { date } }),

  getDriverScores: (shipmentId: string) =>
    api.get(`/v1/logistics/dispatch/scores/${shipmentId}`),

  getDriverRoute: (driverId: string) =>
    api.get(`/v1/logistics/dispatch/route/${driverId}`),

  calculateETA: (params: {
    originLat: number;
    originLng: number;
    destLat: number;
    destLng: number;
  }) => api.get('/v1/logistics/dispatch/eta', { params }),

  autoAssignShipment: (shipmentId: string, options?: {
    minScore?: number;
    preferredVehicleType?: string;
    maxDistanceKm?: number;
  }) => api.post(`/v1/logistics/dispatch/auto-assign/${shipmentId}`, options),

  batchDispatchShipments: (data: {
    shipmentIds: string[];
    options?: { minScore?: number };
  }) => api.post('/v1/logistics/dispatch/batch', data),

  reassignShipment: (shipmentId: string, data: {
    driverId: string;
    reason?: string;
  }) => api.post(`/v1/logistics/dispatch/reassign/${shipmentId}`, data),

  // =====================
  // ANALYTICS
  // =====================
  getAnalyticsDashboard: (params?: { startDate?: string; endDate?: string }) =>
    api.get('/v1/logistics/analytics/overview', { params }),

  getDeliveryMetrics: (params?: { startDate?: string; endDate?: string }) =>
    api.get('/v1/logistics/analytics/delivery', { params }),

  getDriverScorecards: (params?: { startDate?: string; endDate?: string; limit?: number }) =>
    api.get('/v1/logistics/analytics/drivers', { params }),

  getCostAnalytics: (params?: { startDate?: string; endDate?: string; groupBy?: string }) =>
    api.get('/v1/logistics/analytics/costs', { params }),

  getVolumeTrends: (params?: { startDate?: string; endDate?: string; groupBy?: string }) =>
    api.get('/v1/logistics/analytics/trends', { params }),

  // =====================
  // CARRIER INTEGRATION
  // =====================
  testCarrierConnection: (id: string) =>
    api.post(`/v1/logistics/carriers/${id}/test-connection`),

  pushToCarrier: (shipmentId: string) =>
    api.post(`/v1/logistics/shipments/${shipmentId}/push-to-carrier`),

  syncTrackingFromCarrier: (shipmentId: string) =>
    api.post(`/v1/logistics/shipments/${shipmentId}/sync-tracking`),

  // =====================
  // MANIFESTS
  // =====================
  getManifests: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    carrierId?: string;
    startDate?: string;
    endDate?: string;
  }) => api.get('/v1/logistics/manifests', { params }),

  createManifest: (data: {
    carrierId: string;
    notes?: string;
    pickupLocation?: string;
    pickupPhone?: string;
  }) => api.post('/v1/logistics/manifests', data),

  getManifest: (id: string) => api.get(`/v1/logistics/manifests/${id}`),
  getManifestDownloadUrl: (id: string) => api.get(`/v1/logistics/manifests/${id}/download`),

  addShipmentsToManifest: (id: string, shipmentIds: string[]) =>
    api.post(`/v1/logistics/manifests/${id}/shipments`, { shipmentIds }),

  removeShipmentFromManifest: (id: string, shipmentId: string) =>
    api.delete(`/v1/logistics/manifests/${id}/shipments/${shipmentId}`),

  closeManifest: (id: string) =>
    api.post(`/v1/logistics/manifests/${id}/close`),

  scheduleManifestPickup: (id: string, data: {
    scheduledDate: string;
    timeSlot?: string;
    pickupLocation?: string;
    pickupPhone?: string;
  }) => api.post(`/v1/logistics/manifests/${id}/schedule-pickup`, data),

  markManifestHandover: (id: string, data: {
    handoverPerson?: string;
    handoverNotes?: string;
  }) => api.post(`/v1/logistics/manifests/${id}/handover`, data),

  getOpenManifest: (carrierId: string) =>
    api.get(`/v1/logistics/manifests/open/${carrierId}`),

  getManifestStats: () => api.get('/v1/logistics/manifests/stats'),

  // =====================
  // RETURNS
  // =====================
  getReturns: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    type?: string;
    customerId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }) => api.get('/v1/logistics/returns', { params }),

  createReturn: (data: {
    type: string;
    reason?: string;
    reasonCategory?: string;
    originalShipmentId?: string;
    salesOrderId?: string;
    invoiceId?: string;
    customerId?: string;
    carrierId?: string;
    pickupName?: string;
    pickupPhone?: string;
    pickupAddressLine1?: string;
    pickupAddressLine2?: string;
    pickupCity?: string;
    pickupState?: string;
    pickupPincode?: string;
    customerPhotos?: string[];
    notes?: string;
  }) => api.post('/v1/logistics/returns', data),

  getReturn: (id: string) => api.get(`/v1/logistics/returns/${id}`),

  approveReturn: (id: string, notes?: string) =>
    api.post(`/v1/logistics/returns/${id}/approve`, { notes }),

  rejectReturn: (id: string, data: { reason: string }) =>
    api.post(`/v1/logistics/returns/${id}/reject`, data),

  scheduleReturnPickup: (id: string, data: {
    scheduledDate: string;
    timeSlot?: string;
    carrierId?: string;
  }) => api.post(`/v1/logistics/returns/${id}/schedule-pickup`, data),

  createReturnShipment: (id: string, data?: {
    carrierId?: string;
  }) => api.post(`/v1/logistics/returns/${id}/create-shipment`, data),

  markReturnReceived: (id: string, data: {
    receivedBy?: string;
    notes?: string;
  }) => api.post(`/v1/logistics/returns/${id}/received`, data),

  updateReturnQC: (id: string, data: {
    qcStatus: string;
    qcNotes?: string;
    qcPhotos?: string[];
  }) => api.post(`/v1/logistics/returns/${id}/qc`, data),

  processReturnResolution: (id: string, data: {
    resolution: string;
    refundAmount?: number;
    exchangeShipmentId?: string;
    notes?: string;
  }) => api.post(`/v1/logistics/returns/${id}/resolution`, data),

  getReturnStats: () => api.get('/v1/logistics/returns/stats'),
};

// =====================
// DRIVER APP API (Mobile App)
// =====================
export const driverAppApi = {
  // Auth
  login: (data: { phone: string; pin: string; deviceId?: string; fcmToken?: string }) =>
    api.post('/v1/driver-app/auth/login', data),

  logout: () => api.post('/v1/driver-app/auth/logout'),

  getProfile: () => api.get('/v1/driver-app/auth/profile'),

  updateProfile: (data: { name?: string; email?: string; photoUrl?: string }) =>
    api.put('/v1/driver-app/auth/profile', data),

  changePin: (data: { currentPin: string; newPin: string }) =>
    api.post('/v1/driver-app/auth/change-pin', data),

  // Tasks
  getTasks: (params?: { status?: string; date?: string }) =>
    api.get('/v1/driver-app/tasks', { params }),

  getDailySummary: () => api.get('/v1/driver-app/tasks/summary'),

  getTaskById: (id: string) => api.get(`/v1/driver-app/tasks/${id}`),

  updateTaskStatus: (id: string, data: { status: string; remarks?: string; latitude?: number; longitude?: number }) =>
    api.put(`/v1/driver-app/tasks/${id}/status`, data),

  startNavigation: (id: string, data: { type: 'pickup' | 'delivery' }) =>
    api.post(`/v1/driver-app/tasks/${id}/navigate`, data),

  // Location
  updateLocation: (data: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    heading?: number;
    speed?: number;
    battery?: number;
    isBackground?: boolean;
  }) => api.post('/v1/driver-app/location', data),

  batchUpdateLocations: (locations: any[]) =>
    api.post('/v1/driver-app/location/batch', { locations }),

  toggleLocationSharing: (enabled: boolean) =>
    api.post('/v1/driver-app/location/toggle', { enabled }),

  getLocationHistory: (params?: { date?: string; limit?: number }) =>
    api.get('/v1/driver-app/location/history', { params }),

  reportArrival: (data: { shipmentId: string; type: 'pickup' | 'delivery'; latitude?: number; longitude?: number }) =>
    api.post('/v1/driver-app/location/arrival', data),

  // POD
  requestOtp: (shipmentId: string) =>
    api.post(`/v1/driver-app/pod/${shipmentId}/otp/request`),

  verifyOtp: (shipmentId: string, otp: string) =>
    api.post(`/v1/driver-app/pod/${shipmentId}/otp/verify`, { otp }),

  uploadPod: (shipmentId: string, data: {
    photoUrl?: string;
    signatureUrl?: string;
    deliveredTo?: string;
    latitude?: number;
    longitude?: number;
  }) => api.post(`/v1/driver-app/pod/${shipmentId}/upload`, data),

  completeDelivery: (shipmentId: string, data: {
    otp?: string;
    photoUrl?: string;
    signatureUrl?: string;
    deliveredTo?: string;
    notes?: string;
    latitude?: number;
    longitude?: number;
    codCollected?: number;
  }) => api.post(`/v1/driver-app/pod/${shipmentId}/complete`, data),

  reportFailed: (shipmentId: string, data: {
    reason: string;
    photoUrl?: string;
    latitude?: number;
    longitude?: number;
    canReschedule?: boolean;
  }) => api.post(`/v1/driver-app/pod/${shipmentId}/failed`, data),
};

// Import
// Import
export const importApi = {
  getHistory: () => api.get('/v1/companies/import/history'),
  preview: (data: any) => api.post('/v1/companies/import/preview', data),
  execute: (data: any) => api.post('/v1/companies/import/execute', data),
  rollback: (batchId: string) => api.post(`/v1/companies/import/rollback/${batchId}`),
  parseTally: (xml: string) => api.post('/v1/companies/import/parse-tally', { xml }),
  getTemplate: (dataType: string) => api.get(`/v1/companies/import/template/${dataType}`),
  getBatch: (batchId: string) => api.get(`/v1/companies/import/batch/${batchId}`)
};

export default {
  authApi,
  companyApi,
  dashboardApi,
  accountingApi,
  notificationApi,
  whatsappApi,
  teamApi,
  invoiceApi,
  recurringInvoiceApi,
  customerApi,
  vendorApi,
  billApi,
  expenseApi,
  estimateApi,
  creditNoteApi,
  debitNoteApi,
  purchaseOrderApi,
  billApprovalApi,
  itemApi,
  journalApi,
  chatbotApi,
  reminderApi,
  fixedAssetApi,
  employeeAuthApi,
  employeeDataApi,
  bankApi,
  subscriptionApi,
  planApi,
  billingApi,
  contractApi,
  ticketApi,
  documentApi,
  vendorDocumentApi,
  paymentApi,
  vendorPaymentApi,
  vendorBillSubmissionApi,
  customerPortalApi,
  vendorPortalApi,
  portalAuthApi,
  salesOrderApi,
  budgetApi,
  timeTrackingApi,
  auditLogApi,
  vendorCreditApi,
  bankRuleApi,
  batchSerialApi,
  goodsReceiptApi,
  customerInsightApi,
  vendorInsightApi,
  twoFactorApi,
  exportApi,
  bulkActionApi,
  mediaApi,
  logisticsApi,
  driverAppApi,
  importApi,
  accountApi,
  proformaApi,
  tdsApi,
  gst: gstApi,
};

