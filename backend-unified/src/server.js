import express from "express"; 
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
dotenv.config();

import { validateEnv, getEnvSummary } from "./config/validateEnv.js";
validateEnv();
import userRoutes from "./routes/user/userRoutes.js";
import companyRoutes from "./routes/company/Company.js";
import employeeRoutes from "./routes/company/Employee.js";
import customerRoutes from "./routes/company/customerRoutes.js";
import itemRoutes from "./routes/company/itemRoutes.js";
import vendorRoutes from "./routes/company/vendorRoutes.js";
import billRoutes from "./routes/company/billRoutes.js";
import expenseRoutes from "./routes/company/expenseRoutes.js";
import estimateRoutes from "./routes/estimate/estimateRoutes.js";
import proformaRoutes from "./routes/proforma/proformaRoutes.js";
import tdsRoutes from "./routes/tax/tdsRoutes.js";
import tcsRoutes from "./routes/tax/tcsRoutes.js";
import creditNoteRoutes from "./routes/creditNote/creditNoteRoutes.js";
import purchaseOrderRoutes from "./routes/purchaseOrder/purchaseOrderRoutes.js";
import purchaseQuotationRoutes from "./routes/purchaseQuotation/purchaseQuotationRoutes.js";
import contractRoutes from "./routes/company/contractRoutes.js";
import ticketRoutes from "./routes/company/ticketRoutes.js";
import documentRoutes from "./routes/company/documentRoutes.js";
import paymentAdminRoutes from "./routes/company/paymentAdminRoutes.js";
import paymentSettingsRoutes from "./routes/company/paymentSettingsRoutes.js";
import salesOrderRoutes from "./routes/salesOrder/salesOrderRoutes.js";
import budgetRoutes from "./routes/budget/budgetRoutes.js";
import timeTrackingRoutes from "./routes/timeTracking/timeTrackingRoutes.js";
import auditLogRoutes from "./routes/admin/auditLogRoutes.js";
import dashboardRoutes from "./routes/dashboard/dashboardRoutes.js";
import categoryRoutes from "./routes/product/categoryRoutes.js";
import unitRoutes from "./routes/product/unitRoutes.js";
import { publicTeamRouter, protectedTeamRouter } from "./routes/team/teamRoutes.js";
import teamDataRoutes from "./routes/team/teamDataRoutes.js";
import attendanceRoutes from "./routes/team/attendanceRoutes.js";
import invoiceRoutes from "./routes/invoice/invoiceRoutes.js";
import recurringInvoiceRoutes from "./routes/invoice/recurringInvoiceRoutes.js";
import paymentRoutes from "./routes/invoice/paymentRoutes.js";
import aaRoutes from "./routes/transaction/aaRoutes.js";
import bankRoutes from "./routes/transaction/bankRoutes.js";
import uploadPdfRoutes from "./routes/transaction/uploadpdfTransaction.js";
import reportRoutes from "./routes/report/reportRoutes.js";
import forecastRoutes from "./routes/report/forecastRoutes.js";
import singleAccRoutes from "./routes/report/singleAccRoute.js";
import reminderRoutes from "./routes/reminder/reminderRoutes.js";
import chatbotRoutes from "./routes/chatbot/chatbotRoutes.js";
import gstRoutes from "./routes/gst-ai/gstRoutes.js";
import paymentReportRoutes from "./routes/report/paymentReportRoutes.js";
import dailyDigestRoutes from "./routes/gst-ai/dailyDigestRoutes.js";
import notificationRoutes from "./routes/notification/notificationRoutes.js";
import { initializeSocketIO } from "./services/notification/socketService.js";
import { initializeLogisticsSocket } from "./services/logistics/logisticsSocketService.js";
import { createServer } from "http";
import { DailyDigestService } from "./services/gst-ai/DailyDigestService.js";
import cron from "node-cron";
import adminRoutes from './routes/admin/adminRoutes.js';
import subscriptionRoutes from './routes/admin/subscriptionRoutes.js';
import userSubscriptionRoutes from './routes/admin/userSubscriptionRoutes.js';
import planRoutes from './routes/admin/planRoutes.js';
import adminPlanRoutes from './routes/admin/adminPlanRoutes.js';
import accountingSyncRoutes from './routes/admin/accountingSyncRoutes.js';
import companyAccountingRoutes from './routes/company/accountingSyncRoutes.js';
import adminCompanyRoutes from './routes/admin/companyRoutes.js';
import enquiryRoutes from './routes/admin/enquiryRoutes.js';
import reviewRoutes from './routes/admin/reviewRoutes.js';
import billingRoutes from './routes/admin/billingRoutes.js';
import customerPortalRoutes from './routes/portal/customerPortalRoutes.js';
import vendorPortalRoutes from './routes/vendorPortal/vendorPortalRoutes.js';
import bankReconciliationRoutes from './routes/banking/bankReconciliationRoutes.js';
import bankRuleRoutes from './routes/banking/bankRuleRoutes.js';
import aiReconciliationRoutes from './routes/banking/aiReconciliationRoutes.js';
import financialInsightsRoutes from './routes/banking/financialInsightsRoutes.js';
import vendorCreditRoutes from './routes/vendorCredit/vendorCreditRoutes.js';
import batchSerialRoutes from './routes/inventory/batchSerialRoutes.js';
import goodsReceiptRoutes from './routes/inventory/goodsReceiptRoutes.js';
import inventoryRoutes from './routes/inventory/inventoryRoutes.js';
import customerInsightRoutes from './routes/analytics/customerInsightRoutes.js';
import vendorInsightRoutes from './routes/analytics/vendorInsightRoutes.js';
import twoFactorRoutes from './routes/auth/twoFactorRoutes.js';
import exportRoutes from './routes/export/exportRoutes.js';
import importRoutes from './routes/import/importRoutes.js';
import mediaRoutes from './routes/media/mediaRoutes.js';
import currencyRoutes from './routes/currency/currencyRoutes.js';
import journalRoutes from './routes/accounting/journalRoutes.js';
import accountRoutes from './routes/accounting/accountRoutes.js';
import brokerRoutes from './routes/broker/brokerRoutes.js';
import qualityRoutes from './routes/quality/qualityRoutes.js';


// PHASE 2: Re-enable logistics
import logisticsRoutes from './routes/logistics/logisticsRoutes.js';
import webhookRoutes from './routes/logistics/webhookRoutes.js';
import razorpayXWebhookRoutes from './routes/company/razorpayXWebhookRoutes.js';
import publicVendorPaymentRoutes from './routes/public/vendorPaymentRoutes.js';
import { errorHandler } from "./common/middleware/errorHandler.js";
import { unifiedAuth } from "./common/middleware/authMiddleware.js";
import { auditMiddleware } from "./common/middleware/auditMiddleware.js";
import prisma from "./utils/prisma.js";
import { createLogger } from "./common/middleware/logger.js";
const logger = createLogger("server");
import "./cron/admin/subscriptionRenewalChecker.js";
import "./cron/admin/trialExpirationChecker.js";
import "./cron/admin/paymentRetryHandler.js";
import "./cron/gst-ai/dailyDigestSender.js";
import "./cron/invoice/recurringInvoiceCron.js";
import "./cron/documents/documentExpiryCron.js";
import "./cron/budget/budgetAlertCron.js"; // NEW: Budget threshold alert emails
import "./cron/approval/approvalReminderCron.js"; // NEW: Approval reminders
import { predictiveAlertsJob } from "./services/gst-ai/PredictiveAlertsJob.js";
import { startReminderJobWithCron } from "./services/reminder/reminderJobService.js";

predictiveAlertsJob.start();
import UnitService from "./services/product/UnitService.js";
import compression from "compression";
import rateLimit from "express-rate-limit";

startReminderJobWithCron("*/5 * * * *", "Asia/Kolkata");

// Seed standard units at startup (idempotent)
UnitService.seedStandardUnits()
    .then(() => logger.info("Standard units check/seed completed"))
    .catch(err => logger.error("Standard units seed failed", { error: err.message }));

// ===== Production: Start Job Queue Service =====
import jobQueueService from "./services/queue/JobQueueService.js";
import cacheService from "./services/cache/CacheService.js";

// Start background job processing (PDF generation, emails, etc.)
jobQueueService.startProcessing(5000); // Check every 5 seconds
logger.info("Job queue service started - processing PDF generation and email jobs");

// Schedule daily cleanup of old jobs (keep last 7 days)
cron.schedule('0 2 * * *', () => {
    jobQueueService.cleanupOldJobs(7);
    cacheService.cleanupExpired();
    logger.info("Daily cleanup: Old jobs and expired cache entries removed");
});


const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT;
const io = initializeSocketIO(httpServer);
// PHASE 2: Re-enable logistics socket
// initializeLogisticsSocket();



const corsOptions = {
    origin: process.env.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Company-Id", "X-Tenant-Id"],
    maxAge: 86400, // Cache preflight response for 24 hours
};

app.use(cors(corsOptions));

// Production Security & Performance Hardening
app.use(compression()); // Gzip compression for all responses

// Global Rate Limiter: 100 requests per minute per IP
const globalLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100,
    message: { success: false, message: "Too many requests. Please try again later." },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use(globalLimiter);

// AI Chatbot Rate Limiter: 20 requests per minute (More restricted)
const chatbotLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    message: { success: false, message: "Chatbot limit reached. Please wait a moment." },
});
app.use("/v1/chatbot", chatbotLimiter);


// Helmet for security headers
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false,
}));


app.use(express.json({
    limit: "50mb",
    verify: (req, res, buf) => {
        req.rawBody = buf;
    }
}));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(cookieParser());

// Request logging (development only)
if (process.env.NODE_ENV !== "production") {
    app.use(morgan("dev"));
}


app.get("/health", async (req, res) => {
    try {
        // Check database connectivity
        await prisma.$queryRaw`SELECT 1`;
        res.status(200).json({
            status: "healthy",
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            database: "connected",
        });
    } catch (error) {
        res.status(503).json({
            status: "unhealthy",
            timestamp: new Date().toISOString(),
            database: "disconnected",
            error: error.message,
        });
    }
});


// User Authentication
app.use("/v1/auth", userRoutes);
// Payment webhooks (must be before auth middleware)
app.use("/v1/payment", paymentRoutes);
// Account Aggregator webhooks
app.use("/v1/aa/webhook", aaRoutes);
// Logistics carrier webhooks (public, no auth)
app.use("/v1/webhooks", webhookRoutes);
// RazorpayX Webhooks (public, signature verification in controller)
app.use("/v1/webhooks/razorpayx", razorpayXWebhookRoutes);
// Public Vendor Payment Routes
app.use("/v1/vendor-payments", publicVendorPaymentRoutes);
// Final POST URL: /v1/teams/employee/login
app.use("/v1/teams", publicTeamRouter);



app.use('/v1/admin', adminRoutes);
app.use('/v1/admin', subscriptionRoutes);
app.use('/v1/admin', adminCompanyRoutes);
app.use('/v1/admin/plans', adminPlanRoutes);

// API Routes - User-facing (subscription/billing)
app.use('/v1/subscriptions', userSubscriptionRoutes);
app.use('/v1/plans', planRoutes);
app.use('/v1/billing', billingRoutes);

// API Routes - Public
app.use('/v1/enquiries', enquiryRoutes);
app.use('/v1/reviews', reviewRoutes);

// Customer Portal (Has its own auth middleware - portalAuth)
// Placed before unifiedAuth so login/logout are public
app.use("/v1/customer-portal", customerPortalRoutes);

// Vendor Portal (Has its own auth middleware - vendorPortalAuth)
// Placed before unifiedAuth so login/logout are public
app.use("/v1/vendor-portal", vendorPortalRoutes);

// Media Upload (Has specific auth per endpoint - portalAuth, vendorPortalAuth, or unifiedAuth)
// Placed before unifiedAuth so portal profile image uploads work
app.use("/v1/media", mediaRoutes);

// Driver Mobile App API (Has its own auth middleware - driverAuth)
// Placed before unifiedAuth for driver-specific authentication
import driverAppRoutes from './routes/driverApp/index.js';
app.use("/v1/driver-app", driverAppRoutes);

// WhatsApp Webhook (Has its own signature verification - Public)
import whatsappRoutes from './routes/whatsapp/whatsappRoutes.js';
app.use("/v1/whatsapp", whatsappRoutes);



// ============================================
// PROTECTED ROUTES (Auth Required)
// ============================================

// Apply unified auth to all routes below
app.use(unifiedAuth);

// Apply audit logging for CRUD operations
app.use(auditMiddleware);

// Company Management
app.use("/v1/companies", companyRoutes);
app.use("/v1/companies", employeeRoutes);
app.use("/v1/companies", customerRoutes);
app.use("/v1/companies", itemRoutes);
app.use("/v1/companies", vendorRoutes);
app.use("/v1/companies", billRoutes);
app.use("/v1/companies", expenseRoutes);
app.use("/v1/companies", estimateRoutes);
app.use("/v1/companies", proformaRoutes);
app.use("/v1/companies", tdsRoutes);
app.use("/v1/companies/tcs", tcsRoutes);
app.use("/v1/companies", creditNoteRoutes);
app.use("/v1/companies", purchaseOrderRoutes);
app.use("/v1/companies/purchase-quotations", purchaseQuotationRoutes);
app.use("/v1/companies", paymentSettingsRoutes);
app.use("/v1/companies/import", importRoutes);

// Customer Contracts
app.use("/v1/contracts", contractRoutes);

// Admin Ticket Management
app.use("/v1/tickets", ticketRoutes);

// Admin Document Management
app.use("/v1/documents", documentRoutes);

// Admin Payment Management
app.use("/v1/payments", paymentAdminRoutes);

// Dashboard
app.use("/v1/dashboard", dashboardRoutes);

// Accounting
app.use("/v1/accounting/journals", journalRoutes);
app.use("/v1/accounting/accounts", accountRoutes);
app.use("/v1/accounting", companyAccountingRoutes);



// Team Management (protected)
app.use("/v1/teams", protectedTeamRouter);
app.use("/v1/teams", teamDataRoutes);  // Data routes for employees (customers, products, invoices)
app.use("/v1/team-data", teamDataRoutes);  // Legacy mount point
app.use("/v1/attendance", attendanceRoutes);

// Invoice & Bills (recurring routes FIRST to prevent /:id from catching /recurring)
app.use("/v1/invoices", recurringInvoiceRoutes);
app.use("/v1/invoices", invoiceRoutes);

// Sales Orders
app.use("/v1/sales-orders", salesOrderRoutes);

// Budgets
app.use("/v1/budgets", budgetRoutes);

// Time Tracking
app.use("/v1/time-entries", timeTrackingRoutes);

// Audit Logs
app.use("/v1/audit-logs", auditLogRoutes);

// Product Categories
app.use("/v1/categories", categoryRoutes);
app.use("/v1/units", unitRoutes);

// Transactions
app.use("/v1/transactions/aa", aaRoutes);
app.use("/v1/transactions/bank", bankRoutes);
app.use("/v1/transactions", uploadPdfRoutes);

// Reports
app.use("/v1/reports", reportRoutes);
app.use("/v1/reports", forecastRoutes);
app.use("/v1/reports", paymentReportRoutes);
app.use("/v1/account", singleAccRoutes);

// Reminders
app.use("/v1/reminders", reminderRoutes);

// AI Features
app.use("/v1/chatbot", chatbotRoutes);

app.use("/v1/gst", gstRoutes);
app.use("/v1/daily-digest", dailyDigestRoutes);

// Notifications
app.use("/v1/notifications", notificationRoutes);

// Bank Reconciliation
app.use("/v1/banking", bankReconciliationRoutes);
app.use("/v1/bank-rules", bankRuleRoutes);
app.use("/v1/banking/ai-reconciliation", aiReconciliationRoutes);
app.use("/v1/insights", financialInsightsRoutes);

// Vendor Credits
app.use("/v1/vendor-credits", vendorCreditRoutes);

// Inventory Tracking
app.use("/v1/inventory", inventoryRoutes);
app.use("/v1/inventory", batchSerialRoutes);
app.use("/v1/goods-receipts", goodsReceiptRoutes);

// Logistics & Shipment Tracking
// PHASE 2: Re-enable logistics routes
app.use("/v1/logistics", logisticsRoutes);

// Analytics
app.use("/v1/customer-insights", customerInsightRoutes);
app.use("/v1/vendor-insights", vendorInsightRoutes);

// Export & Bulk Actions
app.use("/v1/export", exportRoutes);

// Currency Operations (Multi-currency support)
app.use("/v1/currency", currencyRoutes);

// Two-Factor Authentication (public validate route)
app.use("/v1/2fa", twoFactorRoutes);

// Admin Accounting Sync (deep scan, auto-reconciliation)
app.use("/v1/admin", accountingSyncRoutes);

// Broker Management
app.use("/v1/brokers", brokerRoutes);

// Quality Testing
app.use("/v1/quality", qualityRoutes);

// 404 Handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
});


// Global Error Handler
app.use(errorHandler);

// ============================================
// GRACEFUL SHUTDOWN
// ============================================

const gracefulShutdown = async (signal) => {
    logger.warn(`${signal} received. Shutting down gracefully...`);

    try {
        // Stop job queue processing
        jobQueueService.stopProcessing();
        logger.info("Job queue processing stopped");

        const { whatsAppMultiDeviceService } = await import("./services/whatsapp/WhatsAppMultiDeviceService.js");
        await whatsAppMultiDeviceService.destroyAll().catch(() => { });

        await prisma.$disconnect();
        logger.info("Database connection closed");
        process.exit(0);
    } catch (error) {
        logger.error("Error during shutdown:", error);
        process.exit(1);
    }
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// ============================================
// START SERVER
// ============================================


const startServer = async () => {
    try {
        // Verify database connection
        await prisma.$connect();
        logger.info("Database connected successfully");

        // Restore WhatsApp Sessions
        const { whatsAppMultiDeviceService } = await import("./services/whatsapp/WhatsAppMultiDeviceService.js");
        whatsAppMultiDeviceService.initAllLinkedSessions().catch(err =>
            logger.error("Failed to restore WhatsApp sessions", { error: err.message })
        );

        httpServer.listen(PORT, () => {
            logger.info(`

        Health: ${process.env.FRONTEND_URL}/health
        Socket.IO: Enabled for real-time notifications`)
        });
    } catch (error) {
        logger.error("Failed to start server:", error);
        process.exit(1);
    }
};

startServer();

export default app;
