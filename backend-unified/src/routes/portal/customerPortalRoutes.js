import express from "express";
import multer from "multer";
import {
    // Admin endpoints
    createPortalAccess,
    getAllPortalAccesses,
    togglePortalAccess,
    togglePaymentPermission,
    deletePortalAccess,
    // Auth endpoints
    portalLogin,
    portalLogout,
    // Customer-facing endpoints
    getPortalProfile,
    getPortalInvoices,
    getPortalInvoice,
    getPortalPayments,
    getPortalStatement,
    getPortalEstimates,
    getPortalEstimate,
    getPortalDashboard
} from "../../controllers/customerPortal/customerPortalController.js";

import {
    getCustomerProfile,
    updateContactInfo,
    updateAddress,
    changePassword,
    updatePreferences
} from "../../controllers/customerPortal/profileController.js";

import {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
} from "../../controllers/customerPortal/notificationController.js";

import {
    getUploadUrl,
    confirmUpload,
    uploadDocument,
    getDocuments,
    getDocumentById,
    deleteDocument,
    getDocumentDownloadUrl
} from "../../controllers/customerPortal/documentController.js";

import {
    createTicket,
    getTickets,
    getTicketById,
    addReply,
    closeTicket,
    getTicketStats
} from "../../controllers/customerPortal/ticketController.js";

import {
    getCreditNotes,
    getCreditNoteById,
    getCreditSummary
} from "../../controllers/customerPortal/creditNotesController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";
import { portalAuth } from "../../middleware/portal/portalAuthMiddleware.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { loginRateLimiter, sensitiveRateLimiter } from "../../common/middleware/rateLimiter.js";
import { auditMiddleware } from "../../common/middleware/auditMiddleware.js";

const router = express.Router();

// ============================================
// MULTER SETUP FOR FILE UPLOADS (memory storage for S3)
// ============================================
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only PDF, JPG, and PNG files are allowed"));
        }
    }
});

// ============================================
// ADMIN ENDPOINTS (Company admin manages portal access)
// Requires unifiedAuth since this route is mounted before the global unifiedAuth
// ============================================
router.post("/admin/access", unifiedAuth, tenantAuth, requirePermission("customer", "edit"), createPortalAccess);
router.get("/admin/access", unifiedAuth, tenantAuth, requirePermission("customer", "view"), getAllPortalAccesses);
router.post("/admin/access/:id/toggle", unifiedAuth, tenantAuth, requirePermission("customer", "edit"), togglePortalAccess);
router.post("/admin/access/:id/toggle-payment", unifiedAuth, tenantAuth, requirePermission("customer", "edit"), togglePaymentPermission);
router.delete("/admin/access/:id", unifiedAuth, tenantAuth, requirePermission("customer", "delete"), deletePortalAccess);

// ============================================
// PUBLIC AUTH ENDPOINTS (Customer login/logout)
// ============================================
// PUBLIC AUTH ENDPOINTS (Customer login/logout)
// ============================================
router.post("/auth/login", loginRateLimiter, portalLogin);
router.post("/auth/logout", portalLogout);

// ============================================
// CUSTOMER-FACING ENDPOINTS (Require portal auth)
// ============================================
router.use(portalAuth);
router.use(auditMiddleware);

router.get("/profile", getPortalProfile);
router.get("/dashboard", getPortalDashboard);
router.get("/invoices", getPortalInvoices);
router.get("/invoices/:id", getPortalInvoice);
router.get("/payments", getPortalPayments);
router.get("/statement", getPortalStatement);
router.get("/estimates", getPortalEstimates);
router.get("/estimates/:id", getPortalEstimate);

// ============================================
// INVOICE SELF-SERVICE (Promise, Snooze, Dispute)
// ============================================
import {
    createPaymentPromiseController,
    snoozeReminderController,
    raiseDisputeController,
    getInvoiceSelfServiceStatusController,
} from "../../controllers/reminder/selfServiceController.js";

router.get("/invoices/:invoiceId/self-service", getInvoiceSelfServiceStatusController);
router.post("/invoices/:invoiceId/promise", createPaymentPromiseController);
router.post("/invoices/:invoiceId/snooze", snoozeReminderController);
router.post("/invoices/:invoiceId/dispute", raiseDisputeController);

// ============================================
// PROFILE MANAGEMENT
// ============================================
router.get("/profile/full", getCustomerProfile);
router.put("/profile/contact", sensitiveRateLimiter, updateContactInfo);
router.put("/profile/address", sensitiveRateLimiter, updateAddress);
router.post("/profile/change-password", sensitiveRateLimiter, changePassword);
router.put("/profile/preferences", updatePreferences);

// ============================================
// NOTIFICATIONS
// ============================================
router.get("/notifications", getNotifications);
router.get("/notifications/unread-count", getUnreadCount);
router.post("/notifications/:id/read", markAsRead);
router.post("/notifications/read-all", markAllAsRead);
router.delete("/notifications/:id", deleteNotification);

// ============================================
// DOCUMENT UPLOAD (S3 Pre-signed URLs)
// ============================================
router.post("/documents/upload-url", getUploadUrl);
router.post("/documents/:id/confirm", confirmUpload);
router.post("/documents", upload.single("file"), uploadDocument);
router.get("/documents", getDocuments);
router.get("/documents/:id", getDocumentById);
router.get("/documents/:id/download", getDocumentDownloadUrl);
router.delete("/documents/:id", deleteDocument);

// ============================================
// SUPPORT TICKETS
// ============================================
router.post("/tickets", createTicket);
router.get("/tickets", getTickets);
router.get("/tickets/stats", getTicketStats);
router.get("/tickets/:id", getTicketById);
router.post("/tickets/:id/reply", addReply);
router.post("/tickets/:id/close", closeTicket);

// ============================================
// CREDIT NOTES
// ============================================
router.get("/credit-notes", getCreditNotes);
router.get("/credit-notes/summary", getCreditSummary);
router.get("/credit-notes/:id", getCreditNoteById);

// ============================================
// SHIPMENTS (Tracking)
// ============================================
import {
    getCustomerShipments,
    getShipmentById,
    getShipmentsSummary
} from "../../controllers/customerPortal/shipmentController.js";

router.get("/shipments", getCustomerShipments);
router.get("/shipments/summary", getShipmentsSummary);
router.get("/shipments/:id", getShipmentById);

// ============================================
// CONTRACTS
// ============================================
import {
    getCustomerContracts,
    getContractDetails,
    getContractSummary,
    acknowledgeContract,
    getContractDocumentUrl
} from "../../controllers/customerPortal/contractController.js";

import {
    initiatePayment,
    verifyPayment,
    getPaymentStatus,
    submitPaymentConfirmation
} from "../../controllers/customerPortal/portalPaymentController.js";

router.get("/contracts", getCustomerContracts);
router.get("/contracts/summary", getContractSummary);
router.get("/contracts/:id", getContractDetails);
router.get("/contracts/:id/download", getContractDocumentUrl);
router.post("/contracts/:id/acknowledge", acknowledgeContract);

// ============================================
// ONLINE PAYMENTS
// ============================================
// ONLINE PAYMENTS
// ============================================
router.post("/payments/initiate/:invoiceId", sensitiveRateLimiter, initiatePayment);
router.post("/payments/verify", sensitiveRateLimiter, verifyPayment);
router.get("/payments/:id/status", getPaymentStatus);

// ============================================
// OFFLINE PAYMENT CONFIRMATION (Cash, Bank Transfer, UPI)
// ============================================
// OFFLINE PAYMENT CONFIRMATION (Cash, Bank Transfer, UPI)
// ============================================
router.post("/payments/submit", sensitiveRateLimiter, submitPaymentConfirmation);

export default router;
