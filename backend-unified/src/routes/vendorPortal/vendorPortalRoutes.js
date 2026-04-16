import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
    // Admin endpoints
    createVendorPortalAccess,
    getAllVendorPortalAccesses,
    toggleVendorPortalAccess,
    deleteVendorPortalAccess,
    // Auth endpoints
    vendorPortalLogin,
    vendorPortalLogout,
    // Vendor-facing endpoints
    getVendorPortalProfile,
    getVendorPortalDashboard,
    getVendorPortalPurchaseOrders,
    getVendorPortalPurchaseOrder,
    getVendorPortalTransactions,
    getVendorPortalStatement,
    downloadVendorPortalStatement
} from "../../controllers/vendorPortal/vendorPortalController.js";

import {
    acceptPurchaseOrder,
    declinePurchaseOrder,
    addPOComment,
    getPOComments
} from "../../controllers/vendorPortal/poWorkflowController.js";

import {
    uploadDocument,
    getVendorDocuments,
    getDocumentDetails,
    deleteDocument,
    getDocumentDownloadUrl
} from "../../controllers/vendorPortal/documentController.js";

import {
    getVendorNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
} from "../../controllers/vendorPortal/notificationController.js";

import {
    getVendorProfile,
    updateContactInfo,
    updateAddress,
    updateTaxInfo,
    updateBankingInfo,
    changePassword
} from "../../controllers/vendorPortal/profileController.js";

import {
    submitBill,
    getBillSubmissions,
    getBillDetails,
    updateBillSubmission,
    deleteBillSubmission
} from "../../controllers/vendorPortal/billSubmissionController.js";

import {
    createDeliveryNote,
    getDeliveryNotes,
    getDeliveryNoteDetails,
    updateDeliveryNote,
    deleteDeliveryNote,
    getDeliverySummary
} from "../../controllers/vendorPortal/deliveryNoteController.js";

import {
    getContracts,
    getContractDetails,
    getContractSummary,
    acknowledgeContract,
    getContractDocumentUrl
} from "../../controllers/vendorPortal/contractController.js";

import {
    getPOTrendData,
    getPOStatusDistribution,
    getDashboardAnalytics
} from "../../controllers/vendorPortal/analyticsController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";
import { vendorPortalAuth } from "../../middleware/vendorPortal/vendorPortalAuthMiddleware.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { loginRateLimiter, sensitiveRateLimiter } from "../../common/middleware/rateLimiter.js";
import { auditMiddleware } from "../../common/middleware/auditMiddleware.js";

const router = express.Router();

// ============================================
// MULTER SETUP FOR FILE UPLOADS (memory storage for S3)
// ============================================
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            "application/pdf",
            "image/jpeg", "image/png", "image/jpg",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only PDF, images, Word, and Excel files are allowed"), false);
        }
    },
});

// Aliases for backward compatibility
const uploadMemory = upload;
const uploadDocumentS3 = upload;


// ============================================
// ADMIN ENDPOINTS (Company admin manages vendor portal access)
// ============================================
router.post("/admin/access", unifiedAuth, tenantAuth, requirePermission("vendor", "edit"), createVendorPortalAccess);
router.get("/admin/access", unifiedAuth, tenantAuth, requirePermission("vendor", "view"), getAllVendorPortalAccesses);
router.post("/admin/access/:id/toggle", unifiedAuth, tenantAuth, requirePermission("vendor", "edit"), toggleVendorPortalAccess);
router.delete("/admin/access/:id", unifiedAuth, tenantAuth, requirePermission("vendor", "delete"), deleteVendorPortalAccess);

// ============================================
// PUBLIC AUTH ENDPOINTS (Vendor login/logout)
// ============================================
// PUBLIC AUTH ENDPOINTS (Vendor login/logout)
// ============================================
router.post("/auth/login", loginRateLimiter, vendorPortalLogin);
router.post("/auth/logout", vendorPortalLogout);

// ============================================
// VENDOR-FACING ENDPOINTS (Require vendor portal auth)
// ============================================
router.use(vendorPortalAuth);
router.use(auditMiddleware);

// Basic endpoints
router.get("/profile", getVendorPortalProfile);
router.get("/dashboard", getVendorPortalDashboard);
router.get("/purchase-orders", getVendorPortalPurchaseOrders);
router.get("/purchase-orders/:id", getVendorPortalPurchaseOrder);
router.get("/transactions", getVendorPortalTransactions);
router.get("/statement", getVendorPortalStatement);
router.get("/statement/download", downloadVendorPortalStatement);

// ============================================
// PO WORKFLOW (Accept/Decline)
// ============================================
// PO WORKFLOW (Accept/Decline)
// ============================================
router.post("/purchase-orders/:id/accept", sensitiveRateLimiter, acceptPurchaseOrder);
router.post("/purchase-orders/:id/decline", sensitiveRateLimiter, declinePurchaseOrder);
router.post("/purchase-orders/:id/comments", addPOComment);
router.get("/purchase-orders/:id/comments", getPOComments);

// ============================================
// DOCUMENT UPLOAD
// ============================================
router.post("/documents/upload", uploadDocumentS3.single("file"), uploadDocument);
router.get("/documents", getVendorDocuments);
router.get("/documents/:id", getDocumentDetails);
router.get("/documents/:id/download", getDocumentDownloadUrl);
router.delete("/documents/:id", deleteDocument);

// ============================================
// NOTIFICATIONS
// ============================================
router.get("/notifications", getVendorNotifications);
router.get("/notifications/unread-count", getUnreadCount);
router.post("/notifications/:id/read", markAsRead);
router.post("/notifications/read-all", markAllAsRead);
router.delete("/notifications/:id", deleteNotification);

// ============================================
// PROFILE MANAGEMENT
// ============================================
router.get("/profile/full", getVendorProfile);
router.put("/profile/contact", sensitiveRateLimiter, updateContactInfo);
router.put("/profile/address", sensitiveRateLimiter, updateAddress);
router.put("/profile/tax", sensitiveRateLimiter, updateTaxInfo);
router.put("/profile/banking", sensitiveRateLimiter, updateBankingInfo);
router.post("/profile/change-password", sensitiveRateLimiter, changePassword);
router.post("/profile/image", uploadMemory.single("image"), async (req, res) => {
    // Import and use media controller
    const { uploadVendorPortalImage } = await import("../../controllers/media/mediaController.js");
    return uploadVendorPortalImage(req, res);
});

// ============================================
// BILL ACKNOWLEDGEMENT (AwaitingApproval Flow)
// ============================================
import {
    getAwaitingBills,
    acknowledgeBill,
    disputeBill,
    batchAcknowledgeBills,
    getRecentActivity
} from "../../controllers/vendorPortal/billAcknowledgementController.js";

router.get("/bills/awaiting", getAwaitingBills);
router.get("/bills/recent-activity", getRecentActivity);
router.post("/bills/:id/acknowledge", acknowledgeBill);
router.post("/bills/:id/dispute", disputeBill);
router.post("/bills/batch-acknowledge", batchAcknowledgeBills);

// ============================================
// BILL SUBMISSION (Vendor submits bills for approval)
// ============================================
router.post("/bills/submit", upload.array("attachments", 5), submitBill);
router.get("/bills", getBillSubmissions);
router.get("/bills/:id", getBillDetails);
router.put("/bills/:id", updateBillSubmission);
router.delete("/bills/:id", deleteBillSubmission);

// ============================================
// DELIVERY NOTES (GRN Tracking)
// ============================================
router.post("/delivery-notes", createDeliveryNote);
router.get("/delivery-notes", getDeliveryNotes);
router.get("/delivery-notes/:id", getDeliveryNoteDetails);
router.put("/delivery-notes/:id", updateDeliveryNote);
router.delete("/delivery-notes/:id", deleteDeliveryNote);
router.get("/purchase-orders/:purchaseOrderId/delivery-summary", getDeliverySummary);

// ============================================
// CONTRACTS
// ============================================
router.get("/contracts", getContracts);
router.get("/contracts/summary", getContractSummary);
router.get("/contracts/:id", getContractDetails);
router.get("/contracts/:id/download", getContractDocumentUrl);
router.post("/contracts/:id/acknowledge", acknowledgeContract);

// ============================================
// ANALYTICS
// ============================================
router.get("/analytics/po-trend", getPOTrendData);
router.get("/analytics/po-status", getPOStatusDistribution);
router.get("/analytics/dashboard", getDashboardAnalytics);

// ============================================
// SHIPMENTS (Inbound Tracking)
// ============================================
import {
    getVendorShipments,
    getShipmentById,
    getShipmentsSummary,
    createInboundShipment,
    updateShipmentStatus
} from "../../controllers/vendorPortal/shipmentController.js";

router.get("/shipments", getVendorShipments);
router.get("/shipments/summary", getShipmentsSummary);
router.get("/shipments/:id", getShipmentById);
router.post("/shipments", createInboundShipment);
router.put("/shipments/:id/status", updateShipmentStatus);

// ============================================
// PAYMENTS (Admin Approval Workflow)
// ============================================
import {
    recordPayment,
    getPayments as getVendorPayments,
    getPaymentDetails as getVendorPaymentDetails,
    uploadReceipt,
    cancelPayment,
    getPaymentStats as getVendorPaymentStats
} from "../../controllers/vendorPortal/vendorPaymentController.js";

router.post("/payments", recordPayment);
router.get("/payments", getVendorPayments);
router.get("/payments/stats", getVendorPaymentStats);
router.get("/payments/:id", getVendorPaymentDetails);
router.post("/payments/:id/receipt", uploadDocumentS3.single("receipt"), uploadReceipt);
router.post("/payments/:id/cancel", cancelPayment);



export default router;



