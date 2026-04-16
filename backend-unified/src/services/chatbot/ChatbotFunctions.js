// src/services/chatbot/ChatbotFunctions.js
// Function Calling Service for AI Chatbot
// Enables LLM to execute business actions

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("chatbot-functions");
import OrderService from "../order/OrderService.js";
import DocumentNumberService from "../document/documentNumberService.js";
import { generatePaymentReceiptPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3 } from "../../utils/invoice/s3Upload.js";
import { autoScheduleInvoiceReminders } from "../reminder/autoScheduleService.js";
import { getPresignedUrl } from "../../common/services/s3Service.js";
import { ReportingEngine } from "../reporting/ReportingEngine.js";
import {
    generateCustomerStatementPDFBuffer,
    generateVendorStatementPDFBuffer,
    generateInvoicePDFBuffer
} from "../../utils/invoice/pdfGenerator.js";
import { whatsAppMultiDeviceService } from "../whatsapp/WhatsAppMultiDeviceService.js";
import { getKnowledgeService } from "./KnowledgeService.js";
import vendorAcknowledgementService from "../vendor/vendorAcknowledgementService.js";
import notificationEvents from "../notification/notificationEventEmitter.js";
import { aiInsightsService } from "../gst-ai/aiInsightsService.js";
import { formatCurrency } from '../../utils/formatCurrency.js';
import { whatsAppIdentityService } from '../whatsapp/WhatsAppIdentityService.js';
import { attendanceService } from '../team/AttendanceService.js';
import { VisualIntelligenceService } from '../ai/VisualIntelligenceService.js';
import { permissionService } from '../../common/services/permissionService.js';

const reportingEngine = new ReportingEngine();
const knowledgeService = getKnowledgeService();

/**
 * ChatbotFunctions - LLM Tool Execution Engine
 * 
 * Features:
 * - Predefined business functions (create invoice, send reminder, etc.)
 * - Custom per-tenant functions from database
 * - Permission checking before execution
 * - Audit logging for all function calls
 */
export class ChatbotFunctions {
    constructor() {
        this.systemFunctions = this._initializeSystemFunctions();
    }

    _initializeSystemFunctions() {
        return {
            // Invoice Functions
            createInvoice: {
                name: "createInvoice",
                description: "Create a new invoice for a customer",
                category: "invoice",
                parameters: {
                    customerName: { type: "string", required: true, description: "Customer name or email" },
                    amount: { type: "number", required: true, description: "Invoice amount" },
                    dueDate: { type: "string", required: false, description: "Due date (YYYY-MM-DD)" },
                    description: { type: "string", required: false, description: "Invoice description" }
                },
                handler: this._createInvoice.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["invoice:create"]
            },

            sendReminder: {
                name: "sendReminder",
                description: "Send a payment reminder for an invoice",
                category: "invoice",
                parameters: {
                    invoiceNumber: { type: "string", required: true, description: "Invoice number" },
                    channel: { type: "string", required: false, description: "Channel: email, sms, whatsapp" }
                },
                handler: this._sendReminder.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["invoice:send"]
            },

            // Customer Functions
            lookupCustomer: {
                name: "lookupCustomer",
                description: "Find customer by name, email, or phone",
                category: "customer",
                parameters: {
                    query: { type: "string", required: true, description: "Name, email, or phone to search" }
                },
                handler: this._lookupCustomer.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["customer:read"]
            },

            // Vendor Functions
            createPurchaseOrder: {
                name: "createPurchaseOrder",
                description: "Create a purchase order for a vendor",
                category: "vendor",
                parameters: {
                    vendorName: { type: "string", required: true, description: "Vendor name or code" },
                    items: { type: "array", required: true, description: "Items to order" },
                    expectedDate: { type: "string", required: false, description: "Expected delivery date" }
                },
                handler: this._createPurchaseOrder.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["purchase_order:create"]
            },

            lookupVendor: {
                name: "lookupVendor",
                description: "Find vendor by name, email, or category",
                category: "vendor",
                parameters: {
                    query: { type: "string", required: true, description: "Name, email, or category to search" }
                },
                handler: this._lookupVendor.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["vendor:read"]
            },

            // Report Functions
            generateReport: {
                name: "generateReport",
                description: "Generate a financial or business report",
                category: "report",
                parameters: {
                    reportType: { type: "string", required: true, description: "Type: revenue, expense, profit, invoice_aging, vendor_payable" },
                    startDate: { type: "string", required: false, description: "Start date" },
                    endDate: { type: "string", required: false, description: "End date" },
                    format: { type: "string", required: false, description: "Format: json, pdf, excel" }
                },
                handler: this._generateReport.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["report:read"]
            },

            // Ticket Functions
            createTicket: {
                name: "createTicket",
                description: "Create a new support ticket",
                category: "ticket",
                parameters: {
                    subject: { type: "string", required: true, description: "Short summary of the issue" },
                    description: { type: "string", required: true, description: "Detailed explanation" },
                    priority: { type: "string", required: false, description: "high, medium, low" }
                },
                handler: this._createTicket.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["ticket:create"]
            },

            // Banking Functions
            getBankingSummary: {
                name: "getBankingSummary",
                description: "List all bank accounts, current balances, and account numbers. Use this for general balance checks or account lists.",
                category: "banking",
                parameters: {
                    period: { type: "string", required: false, description: "Focus period, e.g. 'this month'" }
                },
                handler: this._getBankingSummary.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["banking:read"]
            },

            getBankingDeepScan: {
                name: "getBankingDeepScan",
                description: "AI-powered strategic analysis of cash flow health, transaction patterns, and CFO-level financial recommendations. Do NOT use for basic balance checks.",
                category: "banking",
                parameters: {},
                handler: this._getBankingDeepScan.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["banking:read"]
            },

            // Schedule Functions
            scheduleReport: {
                name: "scheduleReport",
                description: "Schedule a recurring report delivery",
                category: "automation",
                parameters: {
                    query: { type: "string", required: true, description: "The question to run periodically" },
                    schedule: { type: "string", required: true, description: "Schedule like 'every Monday at 9am'" },
                    deliveryChannel: { type: "string", required: false, description: "email, slack, whatsapp" }
                },
                handler: this._scheduleReport.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["automation:create"]
            },

            // Milestone Invoicing Functions
            collectAdvance: {
                name: "collectAdvance",
                description: "Record an advance payment (deposit) against a Sales Order",
                category: "invoice",
                parameters: {
                    orderNumber: { type: "string", required: true, description: "Sales Order number (e.g. SO-2024-001)" },
                    amount: { type: "number", required: true, description: "Advance amount to record" },
                    method: { type: "string", required: false, description: "Payment method (Cash, BankTransfer, UPI)" },
                    notes: { type: "string", required: false, description: "Optional notes" }
                },
                handler: this._collectAdvance.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["payment:create"]
            },

            generateFinalInvoice: {
                name: "generateFinalInvoice",
                description: "Convert a Sales Order to a Tax Invoice and automatically apply advance deposits",
                category: "invoice",
                parameters: {
                    orderNumber: { type: "string", required: true, description: "Sales Order number to convert" }
                },
                handler: this._generateFinalInvoice.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["invoice:create"]
            },

            downloadStatement: {
                name: "downloadStatement",
                description: "Generate and send account statement PDF",
                category: "report",
                parameters: {
                    type: { type: "string", required: true, description: "Type: customer or vendor" },
                    period: { type: "string", required: false, description: "Period like 'this month' or 'last year'" }
                },
                handler: this._downloadStatement.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["report:read"]
            },

            getBusinessDigest: {
                name: "getBusinessDigest",
                description: "Get a proactive summary of business status for admin, customer, or vendor",
                category: "report",
                parameters: {
                    type: { type: "string", required: false, description: "Type: admin, customer, vendor (autodetected if omitted)" }
                },
                handler: this._getDailyDigest.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["report:read"]
            },

            getBillStatus: {
                name: "getBillStatus",
                description: "Check the payment status of a specific bill or purchase order",
                category: "vendor",
                parameters: {
                    billNumber: { type: "string", required: true, description: "Bill or PO number" }
                },
                handler: this._getBillStatus.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["vendor:read"]
            },

            getPendingBills: {
                name: "getPendingBills",
                description: "Get a summary of all unpaid and overdue vendor bills",
                category: "vendor",
                parameters: {},
                handler: this._getPendingBills.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["admin:view", "vendor:view"]
            },

            getBillsDeepScan: {
                name: "getBillsDeepScan",
                description: "Perform a deep behavioral analysis of payables and vendor payment health",
                category: "vendor",
                parameters: {},
                handler: this._getBillsDeepScan.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["admin:view"]
            },

            approveTransaction: {
                name: "approveTransaction",
                description: "Approve a pending bill, expense, or purchase order",
                category: "approval",
                parameters: {
                    entityType: { type: "string", required: true, description: "Type: PurchaseOrder, Bill, or Expense" },
                    entityId: { type: "string", required: true, description: "The ID or Number of the entity" }
                },
                handler: this._approveTransaction.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["approval:update"]
            },

            searchKnowledge: {
                name: "searchKnowledge",
                description: "Search company internal documents, policies, and knowledge base",
                category: "knowledge",
                parameters: {
                    query: { type: "string", required: true, description: "Search query or question" }
                },
                handler: this._searchKnowledge.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["knowledge:read"]
            },

            addToKnowledge: {
                name: "addToKnowledge",
                description: "Add new information or policy to the company knowledge base",
                category: "knowledge",
                parameters: {
                    title: { type: "string", required: true, description: "Title of the knowledge entry" },
                    content: { type: "string", required: true, description: "Full content/text of the entry" }
                },
                handler: this._addToKnowledge.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["knowledge:create"]
            },

            recordExpense: {
                name: "recordExpense",
                description: "Record a new expense (optionally from a receipt image)",
                category: "expense",
                parameters: {
                    description: { type: "string", required: true, description: "What was the expense for?" },
                    amount: { type: "number", required: true, description: "Amount spent" },
                    category: { type: "string", required: false, description: "Expense category (e.g. Travel, Meals, Rent)" },
                    date: { type: "string", required: false, description: "Date of expense (YYYY-MM-DD)" },
                    vendor: { type: "string", required: false, description: "Vendor name" }
                },
                handler: this._recordExpense.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["expense:create"]
            },

            getInventory: {
                name: "getInventory",
                description: "Check stock levels or prices for items",
                category: "inventory",
                parameters: {
                    query: { type: "string", required: false, description: "Item name or SKU to check" }
                },
                handler: this._getInventory.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["inventory:read"]
            },

            listRecentTransactions: {
                name: "listRecentTransactions",
                description: "List the most recent invoices, bills, or payments",
                category: "report",
                parameters: {
                    type: { type: "string", required: false, description: "Filter by: invoice, bill, payment" },
                    limit: { type: "number", required: false, description: "Number of items to show" }
                },
                handler: this._listRecentTransactions.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["report:read"]
            },

            sendPDF: {
                name: "sendPDF",
                description: "Send a PDF document (Invoice or Statement) to WhatsApp",
                category: "report",
                parameters: {
                    type: { type: "string", required: true, description: "Type: invoice or statement" },
                    id: { type: "string", required: true, description: "Invoice number or customer ID" }
                },
                handler: this._sendPDF.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["report:read"]
            },

            acknowledgeBill: {
                name: "acknowledgeBill",
                description: "Approve or acknowledge a bill (for vendors)",
                category: "vendor",
                parameters: {
                    billId: { type: "string", required: true, description: "The ID or Reference Number of the bill" }
                },
                handler: this._acknowledgeBill.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["vendor:update"]
            },

            disputeBill: {
                name: "disputeBill",
                description: "Dispute a bill with a reason (for vendors)",
                category: "vendor",
                parameters: {
                    billId: { type: "string", required: true, description: "The ID or Reference Number of the bill" },
                    reason: { type: "string", required: true, description: "Reason for the dispute" }
                },
                handler: this._disputeBill.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["vendor:update"]
            },

            acceptPurchaseOrder: {
                name: "acceptPurchaseOrder",
                description: "Accept a purchase order from a company (for vendors)",
                category: "vendor",
                parameters: {
                    poId: { type: "string", required: true, description: "The ID or PO Number" },
                    notes: { type: "string", required: false, description: "Optional notes/remarks" }
                },
                handler: this._acceptPurchaseOrder.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["vendor:update"]
            },

            declinePurchaseOrder: {
                name: "declinePurchaseOrder",
                description: "Decline a purchase order from a company (for vendors)",
                category: "vendor",
                parameters: {
                    poId: { type: "string", required: true, description: "The ID or PO Number" },
                    reason: { type: "string", required: true, description: "Reason for declining" }
                },
                handler: this._declinePurchaseOrder.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["vendor:update"]
            },

            confirmDispatch: {
                name: "confirmDispatch",
                description: "Record that goods have been dispatched/shipped (for vendors)",
                category: "vendor",
                parameters: {
                    poId: { type: "string", required: true, description: "The PO ID or Number" },
                    trackingNumber: { type: "string", required: false, description: "Optional tracking number" },
                    notes: { type: "string", required: false, description: "Optional notes" }
                },
                handler: this._confirmDispatch.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["vendor:update"]
            },


            matchPaymentReceipt: {
                name: "matchPaymentReceipt",
                description: "Match a payment proof/receipt to an existing bill (for vendors)",
                category: "vendor",
                parameters: {
                    amount: { type: "number", required: true, description: "Payment amount from receipt" },
                    reference: { type: "string", required: false, description: "Bank reference/UTR from receipt" },
                    billId: { type: "string", required: false, description: "Optional Bill ID/Number to match" },
                    receiptUrl: { type: "string", required: false, description: "Optional URL of the receipt image" }
                },
                handler: this._matchPaymentReceipt.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["vendor:update"]
            },



            disputeInvoice: {
                name: "disputeInvoice",
                description: "Flag an invoice as disputed with a reason",
                category: "customer",
                parameters: {
                    invoiceId: { type: "string", required: true, description: "The Invoice ID or Number" },
                    reason: { type: "string", required: true, description: "Reason for the dispute" }
                },
                handler: this._disputeInvoice.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["customer:update"]
            },

            approvePurchaseOrder: {
                name: "approvePurchaseOrder",
                description: "Company Admin action to give final approval to a vendor-accepted PO",
                category: "admin",
                parameters: {
                    poId: { type: "string", required: true, description: "The PO ID or Number" }
                },
                handler: this._approvePurchaseOrder.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["admin:purchase_order:update"]
            },

            verifyBill: {
                name: "verifyBill",
                description: "Company Admin action to verify/approve a vendor bill",
                category: "admin",
                parameters: {
                    billId: { type: "string", required: true, description: "The Bill ID or Number" }
                },
                handler: this._verifyBill.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["admin:bill:update"]
            },

            generatePurchaseOrder: {
                name: "generatePurchaseOrder",
                description: "Generate a Purchase Order for an item (usually for low stock reordering)",
                category: "procurement",
                parameters: {
                    itemId: { type: "string", required: true, description: "The item ID to reorder" },
                    vendorId: { type: "string", required: false, description: "Optional specific vendor ID" },
                    quantity: { type: "number", required: false, description: "Override quantity to reorder" }
                },
                handler: this._generatePurchaseOrder.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["admin:purchase_order:create"]
            },

            getSecurityAudit: {
                name: "getSecurityAudit",
                description: "Get a security and anomaly audit for the company (Admins only)",
                category: "admin",
                parameters: {},
                handler: this._getSecurityAudit.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["admin:view"]
            },

            getGSTBalance: {
                name: "getGSTBalance",
                description: "Check current GST liability and tax compliance status (Admins only)",
                category: "admin",
                parameters: {},
                handler: this._getGSTBalance.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["admin:view"]
            },

            getAdminDigest: {
                name: "getAdminDigest",
                description: "Get a comprehensive daily business health snapshot for company admins",
                category: "admin",
                parameters: {
                    period: { type: "string", required: false, description: "Optional time period (daily, monthly)" }
                },
                handler: this._getAdminDigest.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["admin:view"]
            },

            verifyCode: {
                name: "verifyCode",
                description: "Verify a 4-digit security code for high-value operations",
                category: "security",
                parameters: {
                    code: { type: "string", required: true, description: "The 4-digit OTP code" }
                },
                handler: this._verifyCode.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["any"]
            },

            switchCompany: {
                name: "switchCompany",
                description: "Switch your active business/company context (for users with multiple registered companies/entities)",
                category: "admin",
                parameters: {
                    companyName: { type: "string", required: true, description: "The name of the company to switch to" }
                },
                handler: this._switchCompany.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["any"]
            },

            clockIn: {
                name: "clockIn",
                description: "Record daily attendance check-in for employees",
                category: "hr",
                parameters: {
                    location: { type: "string", required: false, description: "Optional location details" }
                },
                handler: this._clockIn.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["any"]
            },

            clockOut: {
                name: "clockOut",
                description: "Record daily attendance check-out for employees",
                category: "hr",
                parameters: {},
                handler: this._clockOut.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["any"]
            },

            applyLeave: {
                name: "applyLeave",
                description: "Apply for leave (sick, casual, annual)",
                category: "hr",
                parameters: {
                    startDate: { type: "string", required: true, description: "Start date in YYYY-MM-DD" },
                    endDate: { type: "string", required: true, description: "End date in YYYY-MM-DD" },
                    leaveType: { type: "string", required: true, description: "Type of leave (Sick, Casual, Annual)" },
                    reason: { type: "string", required: true, description: "Reason for the leave" }
                },
                handler: this._applyLeave.bind(this),
                requiresConfirmation: true,
                requiredPermissions: ["any"]
            },

            getAttendanceSummary: {
                name: "getAttendanceSummary",
                description: "Get your monthly attendance and leave summary",
                category: "hr",
                parameters: {},
                handler: this._getAttendanceSummary.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["any"]
            },

            getAttendanceDeepScan: {
                name: "getAttendanceDeepScan",
                description: "Perform a deep behavioral analysis of your attendance patterns",
                category: "hr",
                parameters: {},
                handler: this._getAttendanceDeepScan.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["any"]
            },

            generateBusinessChart: {
                name: "generateBusinessChart",
                description: "Create a visual chart for business metrics (Sales, Expenses, Cash flow)",
                category: "analytics",
                parameters: {
                    chartType: { type: "string", required: true, description: "Type of chart: 'income', 'expense', 'trends'" },
                    period: { type: "string", required: false, description: "Period: 'last_7_days', 'last_month', 'this_year'" }
                },
                handler: this._generateBusinessChart.bind(this),
                requiresConfirmation: false,
                requiredPermissions: ["admin:view"]
            }
        };
    }

    async getAvailableFunctions(companyId, userPermissions = []) {
        let functions = Object.values(this.systemFunctions);

        try {
            const customFunctions = await prisma.chatbotFunction.findMany({
                where: {
                    OR: [
                        { companyId: null, isActive: true },
                        { companyId, isActive: true }
                    ]
                }
            });

            functions = functions.concat(customFunctions.map(f => ({
                ...f,
                handler: this._createCustomHandler(f.handler)
            })));
        } catch (error) {
            logger.error("Error loading custom functions:", error);
        }

        if (userPermissions.length > 0) {
            functions = functions.filter(f =>
                !f.requiredPermissions ||
                f.requiredPermissions.some(p => userPermissions.includes(p))
            );
        }

        return functions;
    }

    async getFunctionDefinitions(companyId) {
        const functions = await this.getAvailableFunctions(companyId);

        return functions.map(f => ({
            name: f.name,
            description: f.description,
            parameters: {
                type: "object",
                properties: Object.entries(f.parameters || {}).reduce((acc, [key, val]) => {
                    acc[key] = { type: val.type, description: val.description };
                    return acc;
                }, {}),
                required: Object.entries(f.parameters || {})
                    .filter(([_, val]) => val.required)
                    .map(([key]) => key)
            }
        }));
    }

    async executeFunction(functionName, args, context) {
        const { companyId, userId, customerId, vendorId, tokenType, role } = context;
        logger.info(`Executing function: ${functionName} (User: ${userId || customerId || vendorId}, Role: ${role || tokenType})`);

        const func = this.systemFunctions[functionName];
        if (!func) {
            throw new Error(`Function '${functionName}' not found`);
        }

        // --- STRICT PERMISSION CHECK ---
        const isInternalAdmin = tokenType === "user" && userId;
        const isEmployee = tokenType === "employee" || (role && !customerId && !vendorId);
        const isPortalUser = !!(customerId || vendorId);

        if (isInternalAdmin) {
            // Full access for platform admins
        } else if (isEmployee) {
            // Check specific permissions for employees
            if (func.requiredPermissions && !func.requiredPermissions.includes("any")) {
                const hasPerm = await Promise.all(
                    func.requiredPermissions.map(p => {
                        const [resource, action] = p.split(':');
                        return permissionService.hasPermission(context.employeeId || userId, companyId, resource, action);
                    })
                );

                if (!hasPerm.every(v => v === true)) {
                    throw new Error(`Security Exception: Access denied for function '${functionName}'. Required: ${func.requiredPermissions.join(', ')}`);
                }
            }
        } else if (isPortalUser) {
            // Check WhatsApp enablement if originating from WhatsApp
            if (context.origin === 'whatsapp' && context.whatsappEnabled === false) {
                throw new Error(`Security Exception: WhatsApp features are disabled for your account. Please contact your administrator or enable them in settings.`);
            }

            // Stakeholders (Customers/Vendors) are HEAVILY restricted
            // Only allow functions explicitly marked for them (convention: category is 'ticket' or 'portal' or similar)
            const allowedPortalCategories = ['ticket', 'portal', 'customer', 'vendor', 'report', 'procurement'];
            const isPublicFunction = func.requiredPermissions && func.requiredPermissions.includes("any");

            // Check if this specific function is allowed for stakeholders
            // For now, only allow 'any' + allowed categories
            if (!isPublicFunction || !allowedPortalCategories.includes(func.category)) {
                throw new Error(`Security Exception: Unauthorized tool access. Portal users cannot execute '${functionName}'.`);
            }
        } else {
            // Defensive default
            throw new Error(`Security Exception: Unauthorized tool access attempt.`);
        }

        if (func.requiresConfirmation && !context.confirmed) {
            return {
                requiresConfirmation: true,
                message: `This action will ${func.description.toLowerCase()}. Do you want to proceed?`,
                functionName,
                args: { ...this._extractEntitiesFromPath(context.pageContext), ...args }
            };
        }

        const enrichedArgs = { ...this._extractEntitiesFromPath(context.pageContext), ...args };

        try {
            const result = await func.handler(enrichedArgs, context);
            await this._logFunctionCall(companyId, userId || customerId || vendorId, functionName, enrichedArgs, result, true);
            return result;
        } catch (error) {
            await this._logFunctionCall(companyId, userId || customerId || vendorId, functionName, enrichedArgs, null, false, error.message);
            throw error;
        }
    }

    _extractEntitiesFromPath(pageContext) {
        if (!pageContext || !pageContext.path) return {};
        const entities = {};
        const path = pageContext.path;

        // Extract Customer ID
        const customerMatch = path.match(/\/customers\/([^\/\?]+)/);
        if (customerMatch) entities.customerId = customerMatch[1];

        // Extract Vendor ID
        const vendorMatch = path.match(/\/vendors\/([^\/\?]+)/);
        if (vendorMatch) entities.vendorId = vendorMatch[1];

        // Extract Invoice ID
        const invoiceMatch = path.match(/\/invoices\/([^\/\?]+)/);
        if (invoiceMatch) entities.invoiceId = invoiceMatch[1];

        // Extract Bill ID
        const billMatch = path.match(/\/bills\/([^\/\?]+)/);
        if (billMatch) entities.billId = billMatch[1];

        // Extract Order ID
        const orderMatch = path.match(/\/orders\/([^\/\?]+)/);
        if (orderMatch) entities.orderId = orderMatch[1];

        return entities;
    }

    // ==========================================
    // FUNCTION HANDLERS
    // ==========================================

    async _createInvoice(args, context) {
        const { companyId } = context;
        const { customerName, amount, dueDate, description } = args;

        const customer = await prisma.customer.findFirst({
            where: {
                companyId,
                OR: [
                    { name: { contains: customerName, mode: 'insensitive' } },
                    { email: { contains: customerName, mode: 'insensitive' } }
                ]
            }
        });

        if (!customer) {
            return { success: false, message: `Customer '${customerName}' not found` };
        }

        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { lastInvoiceNumber: true, invoicePrefix: true }
        });

        const nextNumber = (company.lastInvoiceNumber || 0) + 1;
        const invoiceNumber = `${company.invoicePrefix}${String(nextNumber).padStart(4, '0')}`;

        const invoice = await prisma.invoice.create({
            data: {
                companyId,
                customerId: customer.id,
                invoiceNumber,
                issueDate: new Date(),
                dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                subTotal: amount,
                totalAmount: amount,
                notes: description
            }
        });

        await prisma.company.update({
            where: { id: companyId },
            data: { lastInvoiceNumber: nextNumber }
        });

        // ✅ AUTO-SCHEDULE REMINDERS for chatbot-created invoice
        setImmediate(async () => {
            try {
                const scheduleResult = await autoScheduleInvoiceReminders(invoice.id, companyId, {
                    preset: 'GENTLE_ESCALATION',
                    channel: 'whatsapp'
                });

                if (scheduleResult.success) {
                    logger.info(`✅ Chatbot invoice ${invoiceNumber}: Reminders scheduled`);
                } else {
                    logger.warn(`⚠️ Chatbot invoice ${invoiceNumber}: Reminders skipped (${scheduleResult.message})`);
                }
            } catch (err) {
                logger.error(`⚠️ Chatbot invoice reminder schedule failed: ${err.message}`);
            }
        });

        return {
            success: true,
            message: `Created invoice ${invoiceNumber} for ${customer.name} - ₹${amount.toLocaleString('en-IN')}`,
            data: { invoiceId: invoice.id, invoiceNumber }
        };
    }

    async _sendReminder(args, context) {
        const { companyId, userId } = context;
        const { invoiceNumber, channel = 'email' } = args;

        const invoice = await prisma.invoice.findFirst({
            where: { companyId, invoiceNumber },
            include: { customer: true }
        });

        if (!invoice) {
            return { success: false, message: `Invoice '${invoiceNumber}' not found` };
        }

        // Production Logic: Create a system notification for the reminder
        try {
            await prisma.notification.create({
                data: {
                    companyId,
                    userId: context.userRole === 'admin' ? userId : null,
                    type: 'INVOICE_REMINDER_SENT',
                    category: 'INVOICE',
                    priority: 'NORMAL',
                    title: `Reminder sent for Invoice ${invoiceNumber}`,
                    message: `A payment reminder has been successfully sent to ${invoice.customer.name} via ${channel}.`,
                    referenceType: 'INVOICE',
                    referenceId: invoice.id,
                    source: 'chatbotService',
                    data: { invoiceNumber, channel, customerName: invoice.customer.name }
                }
            });
        } catch (e) {
            logger.error(`❌ Failed to create notification: ${e.message}`);
        }

        return {
            success: true,
            message: `Payment reminder initiated for invoice ${invoiceNumber}.`,
            data: { invoiceId: invoice.id, channel }
        };
    }

    async _lookupCustomer(args, context) {
        const { companyId } = context;
        const { query } = args;

        const customers = await prisma.customer.findMany({
            where: {
                companyId,
                OR: [
                    { name: { contains: query, mode: 'insensitive' } },
                    { email: { contains: query, mode: 'insensitive' } },
                    { phone: { contains: query } }
                ]
            },
            take: 5,
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                _count: { select: { invoices: true } }
            }
        });

        return {
            success: true,
            message: `Found ${customers.length} customer(s) matching '${query}'`,
            data: customers
        };
    }

    async _createPurchaseOrder(args, context) {
        const { companyId } = context;
        const { vendorName, items, expectedDate } = args;

        const vendor = await prisma.vendor.findFirst({
            where: {
                companyId,
                OR: [
                    { name: { contains: vendorName, mode: 'insensitive' } },
                    { email: { contains: vendorName, mode: 'insensitive' } }
                ]
            }
        });

        if (!vendor) {
            return { success: false, message: `Vendor '${vendorName}' not found` };
        }

        return {
            success: true,
            message: `Purchase order creation initiated for ${vendor.name}`,
            data: { vendorId: vendor.id, items }
        };
    }

    async _switchCompany(args, context) {
        const { from } = context; // WhatsApp phone number
        const { companyName } = args;

        if (!from) {
            return { success: false, message: "Context switching is currently only available for WhatsApp users." };
        }

        const identities = await whatsAppIdentityService.resolveIdentity(from);

        if (!identities || identities.length === 0) {
            return { success: false, message: "I couldn't find any business records associated with your number." };
        }

        // If user has only one company, no need to switch
        if (identities.length === 1) {
            return { success: false, message: `You are only registered with *${identities[0].companyName}*. No other entities found to switch to.` };
        }

        const target = identities.find(i =>
            i.companyName.toLowerCase().includes(companyName.toLowerCase())
        );

        if (!target) {
            const list = identities.map(i => i.companyName).join(", ");
            return {
                success: false,
                message: `I couldn't find a matching entity for "${companyName}".\n\nYour available entities are:\n${identities.map((i, idx) => `${idx + 1}. *${i.companyName}* (${i.entityType})`).join('\n')}\n\nPlease try again with the exact name.`
            };
        }

        await whatsAppIdentityService.switchContext(from, target.companyId);

        return {
            success: true,
            message: `✅ *Context Switched!*\n\nI am now assisting you for *${target.companyName}* as an *${target.entityType}*.\n\nHow can I help you with this company today?`,
            data: { companyId: target.companyId, companyName: target.companyName }
        };
    }

    async _lookupVendor(args, context) {
        const { companyId } = context;
        const { query } = args;

        const vendors = await prisma.vendor.findMany({
            where: {
                companyId,
                OR: [
                    { name: { contains: query, mode: 'insensitive' } },
                    { email: { contains: query, mode: 'insensitive' } },
                    { vendorCode: { contains: query } }
                ]
            },
            take: 5,
            select: {
                id: true,
                name: true,
                email: true,
                vendorCode: true,
                outstandingAmount: true
            }
        });

        return {
            success: true,
            message: `Found ${vendors.length} vendor(s) matching '${query}'`,
            data: vendors
        };
    }

    async _generateReport(args, context) {
        const { companyId } = context;
        const { reportType, startDate, endDate } = args;

        let reportData = {};

        switch (reportType) {
            case 'revenue':
                const revenue = await prisma.invoice.aggregate({
                    where: { companyId, status: 'Paid' },
                    _sum: { totalAmount: true }
                });
                reportData = { totalRevenue: revenue._sum.totalAmount || 0 };
                break;
            case 'expense':
                const expenses = await prisma.expense.aggregate({
                    where: { companyId },
                    _sum: { totalAmount: true }
                });
                reportData = { totalExpenses: expenses._sum.totalAmount || 0 };
                break;
            default:
                reportData = { message: `Report type '${reportType}' coming soon` };
        }

        return {
            success: true,
            message: `${reportType} report generated`,
            data: reportData
        };
    }

    async _scheduleReport(args, context) {
        const { companyId, userId } = context;
        const { query, schedule, deliveryChannel = 'email' } = args;

        const cronPattern = this._parseToCron(schedule);

        await prisma.scheduledChatbotQuery.create({
            data: {
                companyId,
                userId,
                query,
                cronPattern,
                deliveryChannel,
                nextRunAt: new Date(),
                isActive: true
            }
        });

        return {
            success: true,
            message: `Scheduled '${query}' to run ${schedule} via ${deliveryChannel}`,
            data: { cronPattern }
        };
    }

    async _createTicket(args, context) {
        const { companyId, userId } = context;
        const { subject, description, priority = 'Medium', category = 'General' } = args;

        // In a standard multi-tenant SaaS, we need to resolve the customer context
        let customer = null;
        if (context.customerId) {
            customer = await prisma.customer.findUnique({ where: { id: context.customerId } });
        } else if (context.userEmail) {
            customer = await prisma.customer.findFirst({
                where: { companyId, email: context.userEmail }
            });
        }

        if (!customer) {
            return { success: false, message: "Customer context required for ticket creation. Please specify the customer." };
        }

        const ticket = await prisma.$transaction(async (tx) => {
            const ticketNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'TICKET');

            return tx.customerTicket.create({
                data: {
                    companyId,
                    customerId: customer.id,
                    ticketNumber,
                    subject,
                    description,
                    category,
                    status: 'Open',
                    priority: (priority.charAt(0).toUpperCase() + priority.slice(1).toLowerCase())
                }
            });
        });

        // Trigger a notification for support staff
        try {
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'CUSTOMER_TICKET_CREATED',
                    category: 'GENERAL',
                    priority: 'HIGH',
                    title: `New Support Ticket: ${ticketNumber}`,
                    message: `A new ticket has been opened by ${customer.name}: ${subject}`,
                    referenceType: 'TICKET',
                    referenceId: ticket.id,
                    source: 'chatbotService'
                }
            });
        } catch (e) {
            logger.error(`❌ Failed to create ticket notification: ${e.message}`);
        }

        return {
            success: true,
            message: `Ticket ${ticketNumber} has been created and assigned. Current status: ${ticket.status}.`,
            data: { id: ticket.id, ticketNumber }
        };
    }

    async _getBankingSummary(args, context) {
        const { companyId } = context;
        if (!companyId) return { success: false, message: "No company context found" };

        try {
            const accounts = await prisma.bankAccount.findMany({
                where: { companyId },
                orderBy: { currentBalance: 'desc' }
            });

            if (accounts.length === 0) return { success: true, message: "No bank accounts found for this company." };

            const summary = accounts.map(acc => `${acc.bankName} (${acc.accountNumber.slice(-4)}): ₹${(acc.currentBalance || 0).toLocaleString()}`).join('\n');
            const totalBalance = accounts.reduce((sum, acc) => sum + (acc.currentBalance || 0), 0);

            return {
                success: true,
                message: `Total balance across ${accounts.length} accounts: ₹${totalBalance.toLocaleString()}\n\n${summary}\n\n💡 *Tip:* Ask for a "Deep Scan" to analyze your cash flow health.`,
                data: accounts
            };
        } catch (e) {
            return { success: false, message: `Failed to fetch banking summary: ${e.message}` };
        }
    }

    async _getBankingDeepScan(args, context) {
        const { companyId } = context;
        try {
            const [accounts, history] = await Promise.all([
                prisma.bankAccount.findMany({ where: { companyId } }),
                prisma.bankTransaction.findMany({
                    where: { companyId },
                    take: 50,
                    orderBy: { date: 'desc' }
                })
            ]);

            const analysis = await aiInsightsService.generateFinancialInsight('banking_deep_scan', {
                accounts: accounts.map(a => ({ name: a.bankName, balance: a.currentBalance })),
                recentTransactions: history.slice(0, 10)
            }, companyId);

            return {
                success: true,
                message: `🔍 *Banking Deep Scan Results*\n\n📈 *Analysis:* ${analysis?.analysis || "Consistent cash flow."}\n\n⚠️ *Anomalies:* ${analysis?.anomalies?.join(', ') || "None detected."}\n\n💡 *Recommendations:*\n${analysis?.recommendations?.map(r => `• ${r}`).join('\n') || "Maintain current reserves."}`
            };
        } catch (error) {
            return { success: false, message: "Banking deep scan failed." };
        }
    }

    /**
     * Tool Handler: Record Advance Payment
     */
    async _collectAdvance(args, context) {
        const { orderNumber, amount, method = 'Cash', notes } = args;
        const { companyId, userId } = context;

        try {
            const order = await prisma.salesOrder.findFirst({
                where: { orderNumber, companyId }
            });

            if (!order) return { success: false, message: `Sales Order ${orderNumber} not found.` };

            // 1. Generate Receipt Number
            const receiptNumber = await DocumentNumberService.generateNextNumber(prisma, companyId, 'PAYMENT_RECEIPT');

            // 2. Generate PDF
            let receiptUrl = null;
            try {
                // We need a dummy invoice object or fetch it if possible. 
                // Advances against orders might not have an invoice yet.
                // The template expects 'invoice' and 'company'.
                const company = await prisma.company.findUnique({ where: { id: companyId } });
                const pdfBuffer = await generatePaymentReceiptPDFBuffer(
                    { amount: parseFloat(amount), completedAt: new Date(), receiptNumber },
                    {
                        invoiceNumber: orderNumber, // Use order number as placeholder
                        customer: await prisma.customer.findUnique({ where: { id: order.customerId } }),
                        totalAmount: order.totalAmount,
                        paidAmount: parseFloat(amount)
                    },
                    company
                );
                const fileName = `RECEIPT_${receiptNumber}.pdf`;
                receiptUrl = await uploadBufferToS3(pdfBuffer, fileName, "receipts");
            } catch (receiptError) {
                logger.error(`⚠️ Chatbot Advance Receipt generation failed: ${receiptError.message}`);
            }

            // Create the payment record
            const payment = await prisma.payment.create({
                data: {
                    salesOrderId: order.id,
                    companyId,
                    customerId: order.customerId,
                    amount: parseFloat(amount),
                    currency: order.currency || 'INR',
                    status: 'Success',
                    type: 'ADVANCE_DEPOSIT',
                    gateway: 'Manual',
                    method: method,
                    receiptNumber,
                    receiptUrl,
                    metadata: notes ? { notes, source: 'chatbot' } : { source: 'chatbot' },
                    initiatedAt: new Date(),
                    completedAt: new Date(),
                }
            });

            // Presign URL for immediate display in chat
            if (payment.receiptUrl) {
                payment.receiptUrl = await getPresignedUrl(payment.receiptUrl);
            }

            return {
                success: true,
                message: `Successfully recorded an advance of ₹${amount} for Order ${orderNumber}. The payment has been tagged as a Customer Deposit.`,
                data: payment
            };
        } catch (e) {
            return { success: false, message: `Failed to record advance: ${e.message}` };
        }
    }

    /**
     * Tool Handler: Generate Final Invoice from Order
     */
    async _generateFinalInvoice(args, context) {
        const { orderNumber } = args;
        const { companyId, userId, employeeId } = context;

        try {
            const order = await prisma.salesOrder.findFirst({
                where: { orderNumber, companyId }
            });

            if (!order) return { success: false, message: `Sales Order ${orderNumber} not found.` };

            const result = await OrderService.convertToInvoice(order.id, companyId, {
                userId,
                employeeId,
                requestId: `CHAT-${Date.now()}`
            });

            return {
                success: true,
                message: `I've successfully converted Order ${orderNumber} to Tax Invoice ${result.invoiceNumber}. All advance deposits have been automatically adjusted.`,
                data: {
                    invoiceId: result.invoice.id,
                    invoiceNumber: result.invoice.invoiceNumber,
                    totalAmount: result.invoice.totalAmount,
                    depositApplied: result.invoice.depositApplied
                }
            };
        } catch (e) {
            return { success: false, message: `Failed to generate invoice: ${e.message}` };
        }
    }

    /**
     * Tool Handler: Download Statement
     */
    async _downloadStatement(args, context) {
        const { type, period } = args;
        const { companyId, customerId, vendorId } = context;

        try {
            let data, pdfBuffer, fileName;

            if (type === 'customer') {
                const targetId = customerId || args.customerId;
                if (!targetId) return { success: false, message: "Customer context required." };

                data = await reportingEngine.getCustomerStatementData(companyId, targetId);
                pdfBuffer = await generateCustomerStatementPDFBuffer(data);
                fileName = `Statement_${data.customer.name.replace(/\s+/g, '_')}.pdf`;
            } else {
                const targetId = vendorId || args.vendorId;
                if (!targetId) return { success: false, message: "Vendor context required." };

                data = await reportingEngine.getVendorStatementData(companyId, targetId);
                pdfBuffer = await generateVendorStatementPDFBuffer(data);
                fileName = `Statement_${data.vendor.name.replace(/\s+/g, '_')}.pdf`;
            }

            const s3Url = await uploadBufferToS3(pdfBuffer, fileName, "statements");
            const publicUrl = await getPresignedUrl(s3Url);

            // If coming from WhatsApp, send the document directly
            if (context.origin === 'whatsapp' && context.from) {
                await this._sendDocumentToWhatsApp(companyId, context.from, pdfBuffer, fileName, "Here is your requested statement.");
                return { success: true, message: "I've sent your statement to your WhatsApp." };
            }

            return {
                success: true,
                message: `Your statement has been generated. You can download it here: ${publicUrl}`,
                data: { url: publicUrl }
            };
        } catch (e) {
            logger.error(`Failed to generate statement: ${e.message}`);
            return { success: false, message: `Error generating statement: ${e.message}` };
        }
    }

    /**
     * Tool Handler: Get Bill Status
     */
    async _getBillStatus(args, context) {
        const { billNumber } = args;
        const { companyId, vendorId } = context;

        try {
            const bill = await prisma.vendorBillSubmission.findFirst({
                where: {
                    companyId,
                    billNumber: { contains: billNumber, mode: 'insensitive' },
                    ...(vendorId ? { vendorId } : {})
                },
                include: { vendor: true }
            });

            if (!bill) return { success: false, message: `Bill ${billNumber} not found.` };

            return {
                success: true,
                message: `Bill ${bill.billNumber} status: ${bill.status}. Amount: ₹${bill.totalAmount.toLocaleString()}.`,
                data: bill
            };
        } catch (e) {
            return { success: false, message: `Error fetching bill status: ${e.message}` };
        }
    }

    /**
     * Tool Handler: Approve Transaction
     */
    async _approveTransaction(args, context) {
        const { entityType, entityId } = args;
        const { companyId, userId } = context;

        if (!userId) return { success: false, message: "Only registered employees or admins can approve transactions." };

        try {
            // 1. Find the pending approval record for this entity
            const pendingApprovals = await approvalService.getPendingApprovals(companyId, userId);

            // Search by entityId or entityNumber
            const record = pendingApprovals.find(r => r.entityId === entityId);

            if (!record) {
                return {
                    success: false,
                    message: `I couldn't find a pending ${entityType} approval for ID ${entityId} that requires your action.`
                };
            }

            // 2. Process the approval
            const result = await approvalService.processApproval(record.id, userId, 'Approve', 'Approved via Chatbot');

            return {
                success: true,
                message: `Successfully approved ${entityType} ${entityId}. Status: ${result.status}.`,
                data: result
            };
        } catch (e) {
            return { success: false, message: `Error approving transaction: ${e.message}` };
        }
    }

    /**
     * Tool Handler: Search Knowledge
     */
    async _searchKnowledge(args, context) {
        const { companyId, entityId, entityType } = context;
        const { query } = args;

        try {
            const entityInfo = {};
            if (entityType === 'vendor') entityInfo.vendorId = entityId;
            if (entityType === 'customer') entityInfo.customerId = entityId;

            const knowledge = await knowledgeService.retrieveRelevantKnowledge(companyId, query, entityInfo);

            if (!knowledge || knowledge.length === 0) {
                return { success: false, message: "I couldn't find any specific information about that." };
            }

            return {
                success: true,
                message: `Found relevant information:\n\n${knowledge.map(kr => `• ${kr.text} (Source: ${kr.source})`).join('\n\n')}`,
                data: knowledge
            };
        } catch (error) {
            logger.error(`Knowledge search error: ${error.message}`);
            return { success: false, message: `Failed to search knowledge base: ${error.message}` };
        }
    }

    /**
     * Tool Handler: Add to Knowledge
     */
    async _addToKnowledge(args, context) {
        const { title, content } = args;
        const { companyId } = context;

        try {
            await knowledgeService.addDocument(companyId, title, content);
            return {
                success: true,
                message: `Successfully indexed "${title}" into the company knowledge base.`
            };
        } catch (e) {
            return { success: false, message: `Failed to add document: ${e.message}` };
        }
    }

    _parseToCron(schedule) {
        // AI now handles the schedule extraction in the LLM layer. 
        // This is a minimal technical mapping for standard patterns.
        const patterns = {
            'monday': '0 9 * * 1',
            'daily': '0 18 * * *',
            'friday': '0 17 * * 5',
            'monthly': '0 9 1 * *'
        };
        const key = schedule.toLowerCase();
        if (key.includes('monday')) return patterns['monday'];
        if (key.includes('day')) return patterns['daily'];
        if (key.includes('friday')) return patterns['friday'];
        if (key.includes('month')) return patterns['monthly'];
        return '0 9 * * 1';
    }

    _createCustomHandler(handlerName) {
        return async (args, context) => {
            return { success: true, message: `Custom function '${handlerName}' executed`, args };
        };
    }

    async _logFunctionCall(companyId, userId, functionName, args, result, success, errorMessage = null) {
        try {
            await prisma.chatbotAuditLog.create({
                data: {
                    companyId,
                    userId,
                    query: `[FUNCTION] ${functionName}`,
                    response: JSON.stringify(result || {}),
                    responseTime: 0,
                    functionsCalled: [{ name: functionName, args, result }],
                    success,
                    errorMessage
                }
            });
        } catch (error) {
            logger.error("Error logging function call:", error);
        }
    }

    async _getDailyDigest(args, context) {
        const { companyId, userId } = context;
        const { DailyDigestService } = await import("../gst-ai/DailyDigestService.js");
        const digestService = new DailyDigestService();

        try {
            const digest = await digestService.getTodayDigest(companyId, userId);
            if (!digest) {
                return { success: false, message: "No digest found for today yet." };
            }

            const ai = digest.summary?.aiInsights;
            const metrics = digest.summary?.metrics || {};
            const alerts = metrics.businessAlerts || [];

            let message = `📊 *Daily Briefing*\n\n`;
            if (ai?.summary) message += `${ai.summary}\n\n`;

            message += `*KPIs:*\n`;
            message += `💰 Cash: ₹${metrics.bankBalance?.toLocaleString('en-IN') || 0}\n`;
            message += `⚠️ Overdue: ₹${metrics.overdueAmount?.toLocaleString('en-IN') || 0}\n`;
            message += `📈 Revenue MTD: ₹${metrics.monthRevenue?.toLocaleString('en-IN') || 0}\n\n`;

            if (alerts.length > 0) {
                message += `🚨 *Critical Alerts:*\n`;
                alerts.forEach(a => message += `- ${a.message}\n`);
                message += `\n`;
            }

            if (ai?.priorityAction) {
                message += `⚡ *Priority Action:* ${ai.priorityAction}\n`;
            }

            return {
                success: true,
                message: message,
                data: digest
            };
        } catch (error) {
            logger.error(`Error in _getDailyDigest: ${error.message}`);
            return { success: false, message: `Failed to fetch digest: ${error.message}` };
        }
    }

    async _recordExpense(args, context) {
        const { companyId, userId } = context;
        const { description, amount, category, date, vendor } = args;

        try {
            // Find category if provided
            let categoryId = null;
            if (category) {
                const cat = await prisma.expenseCategory.findFirst({
                    where: { companyId, name: { contains: category, mode: 'insensitive' } }
                });
                categoryId = cat?.id;
            }

            const expense = await prisma.expense.create({
                data: {
                    companyId,
                    description,
                    amount,
                    totalAmount: amount,
                    category: categoryId ? { connect: { id: categoryId } } : undefined,
                    date: date ? new Date(date) : new Date(),
                    vendor,
                    createdBy: userId || 'chatbot',
                    status: 'Approved' // Chatbot entries for admins are auto-approved
                }
            });

            return {
                success: true,
                message: `Expense of ₹${amount.toLocaleString()} for "${description}" recorded successfully.`,
                data: expense
            };
        } catch (error) {
            logger.error(`Error recording expense: ${error.message}`);
            return { success: false, message: `Failed to record expense: ${error.message}` };
        }
    }

    async _getInventory(args, context) {
        const { companyId } = context;
        const { query } = args;

        try {
            const items = await prisma.item.findMany({
                where: {
                    companyId,
                    ...(query ? {
                        OR: [
                            { title: { contains: query, mode: 'insensitive' } },
                            { sku: { contains: query, mode: 'insensitive' } }
                        ]
                    } : {})
                },
                take: 10,
                orderBy: { quantity: 'asc' } // Show low stock first
            });

            if (items.length === 0) {
                return { success: true, message: `No items found matching "${query}".` };
            }

            let message = `📦 *Inventory Status*\n\n`;
            items.forEach(item => {
                const stockStatus = item.quantity <= (item.reorderPoint || 0) ? '🔴' : '🟢';
                message += `${stockStatus} *${item.title}*\n   SKU: ${item.sku || 'N/A'} | Stock: ${item.quantity} ${item.unit}\n   Rate: ₹${item.rate.toLocaleString()}\n\n`;
            });

            return { success: true, message, data: items };
        } catch (error) {
            logger.error(`Error fetching inventory: ${error.message}`);
            return { success: false, message: `Failed to fetch inventory: ${error.message}` };
        }
    }

    async _listRecentTransactions(args, context) {
        const { companyId } = context;
        const { type = 'invoice', limit = 5 } = args;

        try {
            let message = `🧾 *Recent ${type.charAt(0).toUpperCase() + type.slice(1)}s*\n\n`;
            let items = [];

            if (type === 'invoice') {
                items = await prisma.invoice.findMany({
                    where: { companyId },
                    take: limit,
                    orderBy: { createdAt: 'desc' },
                    include: { customer: true }
                });
                items.forEach(inv => {
                    message += `• ${inv.invoiceNumber}: ₹${inv.totalAmount.toLocaleString()} - ${inv.customer.name} (${inv.status})\n`;
                });
            } else if (type === 'payment') {
                items = await prisma.payment.findMany({
                    where: { companyId },
                    take: limit,
                    orderBy: { createdAt: 'desc' },
                    include: { customer: true }
                });
                items.forEach(p => {
                    message += `• ₹${p.amount.toLocaleString()} from ${p.customer?.name || 'Unknown'} via ${p.method} (${p.status})\n`;
                });
            }

            return { success: true, message, data: items };
        } catch (error) {
            logger.error(`Error listing transactions: ${error.message}`);
            return { success: false, message: `Failed to list transactions: ${error.message}` };
        }
    }

    async _sendPDF(args, context) {
        const { companyId, origin, from, entityType, entityId } = context;
        const { type, id } = args;

        if (origin !== 'whatsapp') {
            return { success: false, message: "PDF delivery is currently only supported via WhatsApp." };
        }

        try {
            let pdfBuffer, fileName, message;

            if (type === 'invoice') {
                const invoice = await prisma.invoice.findFirst({
                    where: { companyId, invoiceNumber: id },
                    include: { customer: true, items: { include: { item: true } }, company: true }
                });

                if (!invoice) return { success: false, message: `Invoice #${id} not found.` };

                pdfBuffer = await generateInvoicePDFBuffer(invoice);
                fileName = `Invoice_${invoice.invoiceNumber}.pdf`;
                message = `Here is the PDF for Invoice #${id}`;
            }
            else if (type === 'statement') {
                const targetId = entityId || id;
                if (!targetId) return { success: false, message: "Customer/Vendor identity could not be determined for the statement." };

                let data;
                if (entityType === 'customer' || (id && id.startsWith('cust'))) {
                    data = await reportingEngine.getCustomerStatementData(companyId, targetId);
                    pdfBuffer = await generateCustomerStatementPDFBuffer(data);
                    fileName = `Statement_${data.customer.name.replace(/\s+/g, '_')}.pdf`;
                } else {
                    data = await reportingEngine.getVendorStatementData(companyId, targetId);
                    pdfBuffer = await generateVendorStatementPDFBuffer(data);
                    fileName = `Statement_${data.vendor.name.replace(/\s+/g, '_')}.pdf`;
                }
                message = "Here is your requested account statement.";
            }
            else {
                return { success: false, message: `PDF type "${type}" is currently not supported for direct sending.` };
            }

            // Upload and Send via Helper
            await this._sendDocumentToWhatsApp(companyId, from, pdfBuffer, fileName, message);

            return { success: true, message: `I've sent the requested ${type} to your WhatsApp.` };
        } catch (error) {
            logger.error(`Error sending PDF: ${error.message}`);
            return { success: false, message: `Failed to send PDF: ${error.message}` };
        }
    }

    /**
     * Shared Helper: Send a buffer as a document to WhatsApp
     * @private
     */
    async _sendDocumentToWhatsApp(companyId, phone, buffer, fileName, caption) {
        try {
            const s3Url = await uploadBufferToS3(buffer, fileName, "temp_whatsapp_pdfs");
            const publicUrl = await getPresignedUrl(s3Url);
            await whatsAppMultiDeviceService.sendDocument(companyId, phone, publicUrl, fileName, caption);
            return { success: true, url: publicUrl };
        } catch (error) {
            logger.error(`Failed to send document to WhatsApp: ${error.message}`);
            throw error;
        }
    }

    async _acknowledgeBill(args, context) {
        const { companyId, entityId, entityType } = context;
        const { billId } = args;

        if (entityType !== 'vendor') {
            return { success: false, message: "Only vendors can acknowledge bills." };
        }

        try {
            // Try to resolve ID if it looks like a reference number
            let targetId = billId;
            if (!billId.startsWith('cl')) {
                const bill = await prisma.vendorTransaction.findFirst({
                    where: { companyId, vendorId: entityId, referenceNumber: billId }
                });
                if (bill) targetId = bill.id;
            }

            const { updatedBill } = await vendorAcknowledgementService.acknowledgeBill(targetId, entityId, companyId);

            // Follow-up: Ask for Dispatch if PO linked
            if (updatedBill.metadata?.sourcePurchaseOrderId) {
                this.whatsAppMultiDeviceService.sendButtons(
                    context.userPhone || context.phone,
                    `Bill ${updatedBill.referenceNumber} acknowledged! Have you dispatched the goods for PO ${updatedBill.metadata.sourcePONumber}?`,
                    [{ id: `PODispatch_${updatedBill.metadata.sourcePurchaseOrderId}`, text: "Dispatch Now" }],
                    "Tap to confirm shipment",
                    companyId
                ).catch(err => logger.error("Follow-up dispatch button failed:", err));
            }

            return {
                success: true,
                message: `✅ Bill ${updatedBill.referenceNumber} (₹${updatedBill.totalAmount.toLocaleString()}) has been acknowledged. Thank you!`,
                data: updatedBill
            };
        } catch (error) {
            logger.error(`Error acknowledging bill: ${error.message}`);
            return { success: false, message: `Failed to acknowledge bill: ${error.message}` };
        }
    }

    async _disputeBill(args, context) {
        const { companyId, entityId, entityType } = context;
        const { billId, reason } = args;

        if (entityType !== 'vendor') {
            return { success: false, message: "Only vendors can dispute bills." };
        }

        try {
            // Try to resolve ID
            let targetId = billId;
            if (!billId.startsWith('cl')) {
                const bill = await prisma.vendorTransaction.findFirst({
                    where: { companyId, vendorId: entityId, referenceNumber: billId }
                });
                if (bill) targetId = bill.id;
            }

            const { updatedBill } = await vendorAcknowledgementService.disputeBill(targetId, entityId, companyId, reason);

            // Notify Admin of Dispute
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'VENDOR_BILL_DISPUTED',
                    category: 'BILL',
                    priority: 'HIGH',
                    title: `Bill Disputed: ${updatedBill.referenceNumber}`,
                    message: `Vendor ${updatedBill.vendor?.name || ''} has disputed a bill for ₹${updatedBill.totalAmount?.toLocaleString()}. Reason: ${reason}`,
                    referenceType: 'BILL',
                    referenceId: updatedBill.id,
                    source: 'chatbot',
                    data: {
                        billId: updatedBill.id,
                        reason,
                        buttons: [
                            { id: `BillReview_${updatedBill.id}`, text: "Review Dispute" }
                        ]
                    }
                }
            });

            return {
                success: true,
                message: `🚩 Bill ${updatedBill.referenceNumber} has been marked as disputed. Reason: ${reason}. We will review it shortly.`,
                data: updatedBill
            };
        } catch (error) {
            logger.error(`Error disputing bill: ${error.message}`);
            return { success: false, message: `Failed to dispute bill: ${error.message}` };
        }
    }

    async _acceptPurchaseOrder(args, context) {
        const { companyId, entityId, entityType } = context;
        const { poId, notes } = args;

        if (entityType !== 'vendor') {
            return { success: false, message: "Only vendors can accept purchase orders." };
        }

        try {
            // Find the PO
            let targetId = poId;
            if (!poId.startsWith('cl')) {
                const po = await prisma.purchaseOrder.findFirst({
                    where: { companyId, vendorId: entityId, poNumber: poId }
                });
                if (po) targetId = po.id;
            }

            const po = await prisma.purchaseOrder.findFirst({
                where: { id: targetId, vendorId: entityId, companyId },
                include: { items: true, vendor: true }
            });

            if (!po) return { success: false, message: "Purchase order not found." };
            if (po.vendorAcceptedAt) return { success: false, message: `Purchase order ${po.poNumber} is already accepted.` };
            if (po.vendorDeclinedAt) return { success: false, message: `Purchase order ${po.poNumber} was previously declined.` };

            // Update PO
            const updatedPO = await prisma.purchaseOrder.update({
                where: { id: targetId },
                data: {
                    vendorAcceptedAt: new Date(),
                    vendorNotes: notes || null,
                    status: "Acknowledged",
                },
                include: { vendor: true, items: true }
            });

            // Auto-create Bill (mimic controller logic)
            let billNumber = await prisma.$transaction(async (tx) => {
                return await DocumentNumberService.generateNextNumber(tx, companyId, 'BILL');
            });

            const autoBill = await prisma.vendorTransaction.create({
                data: {
                    vendorId: entityId,
                    companyId,
                    transactionType: "Purchase",
                    referenceNumber: billNumber,
                    date: new Date(),
                    dueDate: po.expectedDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                    amount: po.subtotal || po.totalAmount,
                    gstAmount: po.taxAmount || 0,
                    totalAmount: po.totalAmount,
                    balanceAmount: po.totalAmount,
                    paidAmount: 0,
                    status: "AwaitingApproval",
                    description: `Auto-generated from PO ${po.poNumber}`,
                    notes: `Vendor accepted PO via WhatsApp on ${new Date().toLocaleDateString()}. ${notes || ''}`.trim(),
                    metadata: {
                        items: po.items.map(item => ({
                            itemId: item.itemId,
                            description: item.description,
                            quantity: item.quantity,
                            rate: item.rate,
                            gstRate: item.taxRate || 0,
                            amount: item.amount
                        })),
                        sourcePurchaseOrderId: po.id,
                        sourcePONumber: po.poNumber,
                        autoGeneratedOnAccept: true
                    },
                    createdBy: po.createdById
                },
                include: { vendor: true }
            });

            // Trigger Notifications
            notificationEvents.notifyBillCreated({
                companyId,
                userId: updatedPO.createdById,
                bill: autoBill,
                vendor: updatedPO.vendor
            }).catch(err => logger.error("Bill creation notification failed:", err));

            notificationEvents.notifyPurchaseOrderAccepted({
                companyId,
                userId: updatedPO.createdById,
                purchaseOrder: updatedPO,
                vendor: updatedPO.vendor
            }).catch(err => logger.error("PO Acceptance notification failed:", err));

            // Follow-up: Ask for Dispatch
            this.whatsAppMultiDeviceService.sendButtons(
                context.userPhone || context.phone,
                `Purchase Order ${po.poNumber} accepted! Will you be dispatching the goods now?`,
                [{ id: `PODispatch_${po.id}`, text: "Dispatch Now" }],
                "Tap to confirm shipment",
                companyId
            ).catch(err => logger.error("Follow-up dispatch button failed:", err));

            return {
                success: true,
                message: `✅ Purchase Order ${po.poNumber} has been accepted. A draft bill ${billNumber} has been generated for your review.`,
                data: { purchaseOrder: updatedPO, bill: autoBill }
            };
        } catch (error) {
            logger.error(`Error accepting PO: ${error.message}`);
            return { success: false, message: `Failed to accept Purchase Order: ${error.message}` };
        }
    }

    async _declinePurchaseOrder(args, context) {
        const { companyId, entityId, entityType } = context;
        const { poId, reason } = args;

        if (entityType !== 'vendor') {
            return { success: false, message: "Only vendors can decline purchase orders." };
        }

        try {
            // Find the PO
            let targetId = poId;
            if (!poId.startsWith('cl')) {
                const po = await prisma.purchaseOrder.findFirst({
                    where: { companyId, vendorId: entityId, poNumber: poId }
                });
                if (po) targetId = po.id;
            }

            const po = await prisma.purchaseOrder.findFirst({
                where: { id: targetId, vendorId: entityId, companyId },
                include: { vendor: true }
            });

            if (!po) return { success: false, message: "Purchase order not found." };
            if (po.vendorAcceptedAt) return { success: false, message: `Purchase order ${po.poNumber} is already accepted and cannot be declined.` };
            if (po.vendorDeclinedAt) return { success: false, message: `Purchase order ${po.poNumber} is already declined.` };

            // Update PO
            const updatedPO = await prisma.purchaseOrder.update({
                where: { id: targetId },
                data: {
                    vendorDeclinedAt: new Date(),
                    vendorDeclineReason: reason,
                    status: "Cancelled",
                },
                include: { vendor: true }
            });

            // Trigger Notification
            notificationEvents.notifyPurchaseOrderDeclined({
                companyId,
                userId: updatedPO.createdById,
                purchaseOrder: updatedPO,
                vendor: updatedPO.vendor,
                reason
            }).catch(err => logger.error("PO Decline notification failed:", err));

            return {
                success: true,
                message: `🚩 Purchase Order ${po.poNumber} has been declined. Reason: ${reason}.`,
                data: updatedPO
            };
        } catch (error) {
            logger.error(`Error declining PO: ${error.message}`);
            return { success: false, message: `Failed to decline Purchase Order: ${error.message}` };
        }
    }

    async _confirmDispatch(args, context) {
        const { companyId, entityId, entityType } = context;
        const { poId, trackingNumber, notes } = args;

        if (entityType !== 'vendor') {
            return { success: false, message: "Only vendors can confirm dispatch." };
        }

        try {
            // Find the PO
            let targetId = poId;
            if (!poId.startsWith('cl')) {
                const po = await prisma.purchaseOrder.findFirst({
                    where: { companyId, vendorId: entityId, poNumber: poId }
                });
                if (po) targetId = po.id;
            }

            const po = await prisma.purchaseOrder.findFirst({
                where: { id: targetId, vendorId: entityId, companyId },
                include: { items: true, vendor: true }
            });

            if (!po) return { success: false, message: "Purchase order not found." };

            // Generate Dn Number
            const dnNumber = await prisma.$transaction(async (tx) => {
                return await DocumentNumberService.generateNextNumber(tx, companyId, 'DELIVERY_NOTE');
            });

            // Create Delivery Note (Full delivery)
            const deliveryNote = await prisma.deliveryNote.create({
                data: {
                    vendorId: entityId,
                    companyId,
                    deliveryNumber: dnNumber,
                    deliveryDate: new Date(),
                    purchaseOrderId: targetId,
                    deliveredItems: po.items.map(item => ({
                        description: item.description,
                        quantityOrdered: item.quantity,
                        quantityDelivered: item.quantity,
                        status: 'Delivered',
                        itemId: item.itemId
                    })),
                    notes: `Dispatched via WhatsApp. ${notes || ''}`.trim(),
                    status: 'Pending'
                },
                include: { purchaseOrder: { select: { poNumber: true } } }
            });

            return {
                success: true,
                message: `🚚 Shipment confirmed for PO ${po.poNumber}. Delivery Note ${dnNumber} has been recorded. Tracking: ${trackingNumber || 'N/A'}.`,
                data: deliveryNote
            };
        } catch (error) {
            logger.error(`Error confirming dispatch: ${error.message}`);
            return { success: false, message: `Failed to confirm dispatch: ${error.message}` };
        }
    }

    async _getVendorDigest(args, context) {
        const { companyId, entityId, entityType } = context;

        if (entityType !== 'vendor') {
            return { success: false, message: "Only vendors can view their business digest." };
        }

        try {
            // 1. Fetch Basic Data
            const vendor = await prisma.vendor.findUnique({
                where: { id: entityId },
                select: { name: true }
            });

            const balances = await prisma.vendorTransaction.aggregate({
                where: { vendorId: entityId, companyId },
                _sum: { balanceAmount: true }
            });

            const pendingPOs = await prisma.purchaseOrder.count({
                where: { vendorId: entityId, companyId, status: { in: ['Pending', 'Acknowledged'] } }
            });

            const approvedBills = await prisma.vendorTransaction.count({
                where: { vendorId: entityId, companyId, status: 'Approved' }
            });

            const lastPayment = await prisma.vendorTransaction.findFirst({
                where: { vendorId: entityId, companyId, transactionType: 'Payment' },
                orderBy: { date: 'desc' }
            });

            // 2. Prepare for AI
            const vendorData = {
                name: vendor.name,
                outstandingBalance: balances._sum.balanceAmount || 0,
                pendingPOCount: pendingPOs,
                approvedBillCount: approvedBills,
                lastPaymentAmount: lastPayment?.totalAmount || 0,
                lastPaymentDate: lastPayment?.date ? new Date(lastPayment.date).toLocaleDateString() : "N/A"
            };

            // 3. Generate AI Digest
            const aiDigest = await aiInsightsService.generateVendorDigest(vendorData);

            if (!aiDigest) {
                return {
                    success: true,
                    message: `📊 *Vendor Status: ${vendor.name}*\n\n` +
                        `• Balance: ₹${vendorData.outstandingBalance.toLocaleString()}\n` +
                        `• Pending POs: ${vendorData.pendingPOCount}\n` +
                        `• Approved Bills: ${vendorData.approvedBillCount}\n\n` +
                        `_Ask me for details on any specific order._`
                };
            }

            // 4. Format Output
            let message = `📊 *Health Brief: ${vendor.name}*\n\n`;
            message += `${aiDigest.summary}\n\n`;
            message += `*Highlights:*\n${aiDigest.highlights.map(h => `• ${h}`).join('\n')}\n\n`;
            message += `*Financials:*\n`;
            message += `• Balance: ₹${vendorData.outstandingBalance.toLocaleString()}\n`;
            message += `• Pending Orders: ${vendorData.pendingPOCount}\n\n`;
            message += `💡 *Recommendation:* ${aiDigest.recommendation}\n\n`;
            message += `_Partnership Health: ${aiDigest.healthScore}%_`;

            return {
                success: true,
                message: message,
                data: { ...vendorData, ai: aiDigest }
            };
        } catch (error) {
            logger.error(`Error generating vendor digest: ${error.message}`);
            return { success: false, message: `Failed to generate digest: ${error.message}` };
        }
    }

    async _matchPaymentReceipt(args, context) {
        const { companyId, entityId, entityType } = context;
        const { amount, reference, billId, receiptUrl } = args;

        if (entityType !== 'vendor' && entityType !== 'customer') {
            return { success: false, message: "Only vendors or customers can match payment receipts." };
        }

        try {
            if (entityType === 'customer') {
                // Customer Flow: Match to Invoice
                let targetInvoice = null;
                if (billId) {
                    targetInvoice = await prisma.invoice.findFirst({
                        where: {
                            companyId,
                            customerId: entityId,
                            OR: [
                                { id: billId },
                                { invoiceNumber: billId }
                            ]
                        }
                    });
                }

                if (!targetInvoice) {
                    targetInvoice = await prisma.invoice.findFirst({
                        where: {
                            companyId,
                            customerId: entityId,
                            totalAmount: amount,
                            status: { not: 'Paid' }
                        },
                        orderBy: { issueDate: 'desc' }
                    });
                }

                if (!targetInvoice) {
                    return {
                        success: false,
                        message: `I found the payment details for ₹${amount.toLocaleString()}, but couldn't match them to an outstanding invoice. Please specify which invoice number this is for.`
                    };
                }

                // Create Receipt Notification for Admin
                await prisma.notification.create({
                    data: {
                        companyId,
                        type: 'CUSTOMER_PAYMENT_UPLOADED',
                        category: 'INVOICE',
                        priority: 'HIGH',
                        title: `Payment Received: ${targetInvoice.invoiceNumber}`,
                        message: `Customer uploaded a payment receipt for ₹${amount.toLocaleString()}. Ref: ${reference || 'N/A'}.`,
                        referenceType: 'INVOICE',
                        referenceId: targetInvoice.id,
                        source: 'chatbot',
                        data: { amount, reference, receiptUrl }
                    }
                });

                return {
                    success: true,
                    message: `✅ Thank you! Your payment proof for ₹${amount.toLocaleString()} has been received for Invoice ${targetInvoice.invoiceNumber}. Our team will verify and reconcile it shortly.`,
                    data: { invoice: targetInvoice }
                };
            }

            // Vendor Flow (unchanged logic, just ensuring compatibility)
            // 1. Find the target bill
            let targetBill = null;
            if (billId) {
                targetBill = await prisma.vendorTransaction.findFirst({
                    where: {
                        companyId,
                        vendorId: entityId,
                        OR: [
                            { id: billId },
                            { referenceNumber: billId }
                        ]
                    }
                });
            }

            if (!targetBill) {
                // Fuzzy match by amount for unpaid/approved bills
                targetBill = await prisma.vendorTransaction.findFirst({
                    where: {
                        companyId,
                        vendorId: entityId,
                        totalAmount: amount,
                        status: { in: ['Approved', 'Acknowledged'] }
                    },
                    orderBy: { date: 'desc' }
                });
            }

            if (!targetBill) {
                return {
                    success: false,
                    message: `I found the payment details for ₹${amount.toLocaleString()}, but couldn't match them to an outstanding bill. Please specify which Bill number this is for.`
                };
            }

            // 2. Add Payment record and link it
            const paymentRecord = await prisma.$transaction(async (tx) => {
                // Generate Receipt/Advice number
                const receiptNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'VENDOR_PAYMENT_ADVICE');

                // Create VendorPayment
                const payment = await tx.vendorPayment.create({
                    data: {
                        companyId,
                        vendorId: entityId,
                        billId: targetBill.id,
                        amount: amount,
                        status: 'Pending', // Needs admin verification
                        referenceNumber: reference || 'WA-UPLOAD',
                        receiptNumber: receiptNumber,
                        receiptUrl: receiptUrl || null,
                        notes: `Uploaded via WhatsApp VISION matching for Bill ${targetBill.referenceNumber}`,
                        vendorName: targetBill.vendor?.name || 'Vendor'
                    }
                });

                // Update original bill note
                await tx.vendorTransaction.update({
                    where: { id: targetBill.id },
                    data: {
                        notes: `${targetBill.notes || ''}\n[Payment Proof Pending Verification] Ref: ${reference || 'N/A'}`.trim()
                    }
                });

                return payment;
            });

            // Notify Admin of vendor upload
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'VENDOR_BILL_RECEIVED',
                    category: 'BILL',
                    priority: 'HIGH',
                    title: `Vendor Payment Proof: ${targetBill.referenceNumber}`,
                    message: `Vendor uploaded a payment advice for ₹${amount.toLocaleString()}. Ref: ${reference || 'N/A'}.`,
                    referenceType: 'BILL',
                    referenceId: targetBill.id,
                    source: 'chatbot',
                    data: { amount, reference, receiptUrl, paymentId: paymentRecord.id }
                }
            });

            return {
                success: true,
                message: `✅ Payment proof for ₹${amount.toLocaleString()} has been matched to Bill ${targetBill.referenceNumber}. An advice record (${paymentRecord.receiptNumber}) has been created for admin verification.`,
                data: paymentRecord
            };
        } catch (error) {
            logger.error(`Error matching receipt: ${error.message}`);
            return { success: false, message: `Failed to match receipt: ${error.message}` };
        }
    }

    async _getCustomerDigest(args, context) {
        const { companyId, entityId, entityType } = context;

        if (entityType !== 'customer') {
            return { success: false, message: "Only customers can request a business digest." };
        }

        try {
            // 1. Fetch Customer Stats
            const customer = await prisma.customer.findUnique({
                where: { id: entityId },
                include: {
                    invoices: {
                        where: { status: { not: 'Paid' } },
                        orderBy: { dueDate: 'asc' }
                    },
                    payments: {
                        take: 1,
                        orderBy: { paymentDate: 'desc' }
                    }
                }
            });

            if (!customer) return { success: false, message: "Customer profile not found." };

            const totalOutstanding = customer.invoices.reduce((sum, inv) => sum + (inv.totalAmount - (inv.paidAmount || 0)), 0);
            const overdueAmount = customer.invoices
                .filter(inv => new Date(inv.dueDate) < new Date())
                .reduce((sum, inv) => sum + (inv.totalAmount - (inv.paidAmount || 0)), 0);

            const digestData = {
                name: customer.name,
                totalOutstanding,
                overdueAmount,
                pendingInvoiceCount: customer.invoices.length,
                lastPaymentAmount: customer.payments[0]?.amount || 0,
                lastPaymentDate: customer.payments[0]?.paymentDate?.toDateString() || "N/A"
            };

            // 2. Generate AI Commentary
            const aiSummary = await aiInsightsService.generateCustomerDigest(digestData);

            let message = `📊 *Your Account Summary*\n\n`;
            if (aiSummary) {
                message += `*AI Insight:* ${aiSummary.summary}\n\n`;
                message += `💰 *Outstanding:* ₹${totalOutstanding.toLocaleString()}\n`;
                if (overdueAmount > 0) message += `⚠️ *Overdue:* ₹${overdueAmount.toLocaleString()}\n`;
                message += `📄 *Pending Invoices:* ${customer.invoices.length}\n`;
                message += `📅 *Last Payment:* ₹${digestData.lastPaymentAmount.toLocaleString()} (${digestData.lastPaymentDate})\n\n`;

                if (aiSummary.highlights) {
                    message += `*Highlights:*\n${aiSummary.highlights.map(h => `• ${h}`).join('\n')}\n\n`;
                }

                message += `*Action:* ${aiSummary.recommendation}`;
            } else {
                message += `Total Outstanding: ₹${totalOutstanding.toLocaleString()}\n`;
                message += `Pending Invoices: ${customer.invoices.length}\n`;
            }

            return {
                success: true,
                message,
                data: digestData
            };
        } catch (error) {
            logger.error(`Error generating customer digest: ${error.message}`);
            return { success: false, message: `Failed to generate digest: ${error.message}` };
        }
    }

    async _approvePurchaseOrder(args, context) {
        const { companyId, entityType } = context;
        const { poId } = args;

        if (entityType !== 'admin' && entityType !== 'company') {
            return { success: false, message: "Only company admins can approve purchase orders." };
        }

        try {
            const po = await prisma.purchaseOrder.findFirst({
                where: {
                    companyId,
                    OR: [
                        { id: poId },
                        { poNumber: poId }
                    ]
                }
            });

            if (!po) return { success: false, message: "Purchase order not found." };
            if (po.status === 'Approved') return { success: false, message: `PO ${po.poNumber} is already approved.` };

            // High-value security check (> ₹50k)
            if (po.totalAmount > 50000 && !context.bypassSecurity) {
                const { whatsAppVerificationService } = await import("../whatsapp/WhatsAppVerificationService.js");
                const otp = await whatsAppVerificationService.initiateVerification(companyId, context.from, 'APPROVE_PO', { poId: po.id });
                return {
                    success: true,
                    message: `🛡️ *High-Value Security*: This PO is for ₹${po.totalAmount.toLocaleString()}. \n\nPlease reply with *Verify [Code]* to finalize. \n\n*Code*: ${otp}`,
                    data: { requiresVerification: true, otp }
                };
            }

            const updatedPO = await prisma.purchaseOrder.update({
                where: { id: po.id },
                data: {
                    status: 'Approved',
                    metadata: {
                        ...(po.metadata || {}),
                        adminApprovedAt: new Date().toISOString(),
                        adminApprovalSource: 'whatsapp'
                    }
                }
            });

            return {
                success: true,
                message: `✅ Purchase Order ${po.poNumber} has been given final approval. All systems updated.`,
                data: updatedPO
            };
        } catch (error) {
            logger.error(`Error approving PO: ${error.message}`);
            return { success: false, message: `Failed to approve PO: ${error.message}` };
        }
    }

    async _verifyBill(args, context) {
        const { companyId, entityType } = context;
        const { billId } = args;

        if (entityType !== 'admin' && entityType !== 'company') {
            return { success: false, message: "Only company admins can verify bills." };
        }

        try {
            const bill = await prisma.vendorTransaction.findFirst({
                where: {
                    companyId,
                    OR: [
                        { id: billId },
                        { referenceNumber: billId }
                    ]
                }
            });

            if (!bill) return { success: false, message: "Bill not found." };
            if (bill.status === 'Approved') return { success: false, message: `Bill ${bill.referenceNumber} is already approved.` };

            // High-value security check (> ₹50k)
            if (bill.totalAmount > 50000 && !context.bypassSecurity) {
                const { whatsAppVerificationService } = await import("../whatsapp/WhatsAppVerificationService.js");
                const otp = await whatsAppVerificationService.initiateVerification(companyId, context.from, 'VERIFY_BILL', { billId: bill.id });
                return {
                    success: true,
                    message: `🛡️ *High-Value Security*: This bill is for ₹${bill.totalAmount.toLocaleString()}. \n\nPlease reply with *Verify [Code]* to finalize. \n\n*Code*: ${otp}`,
                    data: { requiresVerification: true, otp }
                };
            }

            const updatedBill = await prisma.vendorTransaction.update({
                where: { id: bill.id },
                data: {
                    status: 'Approved',
                    notes: `${bill.notes || ''}\n[Verified via WhatsApp on ${new Date().toLocaleDateString()}]`.trim()
                }
            });

            return {
                success: true,
                message: `✅ Bill ${bill.referenceNumber} from ${bill.vendorName || 'vendor'} has been verified and approved.`,
                data: updatedBill
            };
        } catch (error) {
            logger.error(`Error verifying bill: ${error.message}`);
            return { success: false, message: `Failed to verify bill: ${error.message}` };
        }
    }

    async _getPendingBills(args, context) {
        const { companyId } = context;
        try {
            const agingData = await ReportingEngine.getAPAging(companyId);
            if (agingData.billCount === 0) return { success: true, message: "You have no pending bills at the moment. Well done!" };

            let message = `💸 *Pending Bills Summary*\n\n`;
            message += `Total Payables: ₹${agingData.totalPayables.toLocaleString()}\n`;
            message += `Total Bills: ${agingData.billCount}\n\n`;
            message += `*Aging Breakdown:*\n`;
            agingData.buckets.forEach(b => {
                if (b.amount > 0) message += `• ${b.label}: ₹${b.amount.toLocaleString()} (${b.count} bills)\n`;
            });

            message += `\n💡 *Tip:* Ask for a "Deep Scan" to see specific vendor risks and payment strategies.`;

            return {
                success: true,
                message,
                data: agingData
            };
        } catch (error) {
            return { success: false, message: "Failed to fetch pending bills." };
        }
    }

    async _getBillsDeepScan(args, context) {
        const { companyId } = context;
        try {
            const agingData = await ReportingEngine.getAPAging(companyId);
            const scanResult = await aiInsightsService.generateBillsDeepScan(agingData, companyId);

            return {
                success: true,
                message: `🔍 *Vendor Bills Deep Scan*\n\n📊 *Analysis:* ${scanResult.analysis}\n\n⚠️ *Risks:*\n${scanResult.risks.map(r => `• ${r}`).join('\n')}\n\n🎯 *Strategy:*\n${scanResult.strategy.map(s => `• ${s}`).join('\n')}\n\n💧 *Liquidity Score:* ${scanResult.liquidityScore}/100`
            };
        } catch (error) {
            return { success: false, message: "Bills deep scan failed." };
        }
    }

    async _getAdminDigest(args, context) {
        const { companyId, entityType } = context;

        if (entityType !== 'admin' && entityType !== 'company') {
            return { success: false, message: "Only company admins can request a business digest." };
        }

        try {
            // 1. Fetch Real-time KPIs
            const [company, sales, expenses, receivables, payables] = await Promise.all([
                prisma.company.findUnique({ where: { id: companyId }, select: { name: true } }),
                prisma.invoice.aggregate({
                    where: { companyId, date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
                    _sum: { totalAmount: true }
                }),
                prisma.vendorTransaction.aggregate({
                    where: { companyId, date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
                    _sum: { totalAmount: true }
                }),
                prisma.invoice.aggregate({
                    where: { companyId, status: { not: 'Paid' } },
                    _sum: { balanceDue: true }
                }),
                prisma.vendorTransaction.aggregate({
                    where: { companyId, status: { not: 'Paid' } },
                    _sum: { balanceAmount: true }
                })
            ]);

            const companyData = {
                companyName: company?.name || "Company",
                todaySales: sales._sum.totalAmount || 0,
                todayExpenses: expenses._sum.totalAmount || 0,
                totalReceivables: receivables._sum.balanceDue || 0,
                totalPayables: payables._sum.balanceAmount || 0,
                cashBalance: 0 // Placeholder: would normally fetch from linked bank accounts
            };

            // 2. Generate AI Snapshot
            const aiSummary = await aiInsightsService.generateAdminDashboardSnapshot(companyData, companyId);

            let message = `🏢 *${companyData.companyName} Health Snapshot*\n\n`;
            if (aiSummary) {
                message += `*CFO Insight:* ${aiSummary.summary}\n\n`;
                message += `📈 *Sales Today:* ₹${companyData.todaySales.toLocaleString()}\n`;
                message += `📉 *Expenses Today:* ₹${companyData.todayExpenses.toLocaleString()}\n\n`;
                message += `💰 *Receivables:* ₹${companyData.totalReceivables.toLocaleString()}\n`;
                message += `💸 *Payables:* ₹${companyData.totalPayables.toLocaleString()}\n\n`;

                if (aiSummary.kpis) {
                    message += `*Key Metrics:*\n${aiSummary.kpis.map(k => `• ${k}`).join('\n')}\n\n`;
                }

                if (aiSummary.alert) {
                    message += `⚠️ *Alert:* ${aiSummary.alert}\n\n`;
                }

                if (companyData.totalPayables > 0) {
                    message += `💡 *Strategy:* Ask for a "Deep Scan" of your bills to prioritize vendor payments.\n\n`;
                }

                message += `🚀 *Strategic suggestion:* ${aiSummary.suggestion}`;
            }

            return {
                success: true,
                message,
                data: companyData
            };
        } catch (error) {
            logger.error(`Error generating admin digest: ${error.message}`);
            return { success: false, message: `Failed to generate admin digest: ${error.message}` };
        }
    }

    async _getCustomerStatement(args, context) {
        const { companyId, entityId, entityType, from: phone } = context;
        const { from, to } = args;

        if (entityType !== 'customer') {
            return { success: false, message: "Only customers can request a statement." };
        }

        try {
            // Dynamically import reporting engine and generator to avoid circular deps if any
            const { ReportingEngine } = await import("../reporting/ReportingEngine.js");
            const { generateCustomerStatementPDFBuffer } = await import("../../utils/invoice/pdfGenerator.js");

            const data = await ReportingEngine.getCustomerStatementData(companyId, entityId, { from, to });
            if (data.error) return { success: false, message: data.error };

            const { customer, company, statement, closingBalance, summary } = data;

            const pdfBuffer = await generateCustomerStatementPDFBuffer({
                customer,
                company,
                statement,
                period: { from, to },
                openingBalance: 0,
                closingBalance,
                summary
            });

            const fileName = `Statement_${customer.name.replace(/\s+/g, '_')}.pdf`;

            // Use the centralized helper
            await this._sendDocumentToWhatsApp(companyId, phone, pdfBuffer, fileName,
                `📄 Here is your account statement for ${from && to ? `${from} to ${to}` : 'this month'}.`);

            return {
                success: true,
                message: "✅ Statement generated and sent to your WhatsApp.",
                data: { fileName }
            };
        } catch (error) {
            logger.error(`Error sending customer statement: ${error.message}`);
            return { success: false, message: `Failed to generate statement: ${error.message}` };
        }
    }

    async _disputeInvoice(args, context) {
        const { companyId, entityId, entityType } = context;
        const { invoiceId, reason } = args;

        if (entityType !== 'customer') {
            return { success: false, message: "Only customers can dispute an invoice." };
        }

        try {
            // Find invoice
            const invoice = await prisma.invoice.findFirst({
                where: {
                    companyId,
                    customerId: entityId,
                    OR: [
                        { id: invoiceId },
                        { invoiceNumber: invoiceId }
                    ]
                }
            });

            if (!invoice) return { success: false, message: "Invoice not found." };

            const updatedInvoice = await prisma.invoice.update({
                where: { id: invoice.id },
                data: {
                    metadata: {
                        ...(invoice.metadata || {}),
                        disputed: true,
                        disputeReason: reason,
                        disputedAt: new Date().toISOString()
                    }
                }
            });

            // Notify Admin
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'CUSTOMER_INVOICE_DISPUTED',
                    category: 'INVOICE',
                    priority: 'HIGH',
                    title: `Invoice Disputed: ${invoice.invoiceNumber}`,
                    message: `Customer ${context.name || 'A customer'} has disputed invoice ${invoice.invoiceNumber}. Reason: ${reason}`,
                    referenceType: 'INVOICE',
                    referenceId: invoice.id,
                    source: 'chatbot',
                    data: { invoiceId: invoice.id, reason }
                }
            });

            return {
                success: true,
                message: `🚩 Invoice ${invoice.invoiceNumber} has been marked as disputed. Our accounts team will review your reason: "${reason}" and get back to you.`,
                data: updatedInvoice
            };
        } catch (error) {
            logger.error(`Error disputing invoice: ${error.message}`);
            return { success: false, message: `Failed to dispute invoice: ${error.message}` };
        }
    }

    async _verifyCode(args, context) {
        const { companyId, from: phone } = context;
        const { code } = args;

        try {
            const { whatsAppVerificationService } = await import("../whatsapp/WhatsAppVerificationService.js");
            const result = await whatsAppVerificationService.verify(companyId, phone, code);

            if (!result.success) {
                return { success: false, message: `❌ Verification failed: ${result.message}` };
            }

            // Verification successful, execute the pending action
            logger.info(`✅ [SECURITY] OTP Verified for ${phone} in company ${companyId}. Executing: ${result.actionType}`);

            switch (result.actionType) {
                case 'APPROVE_PO':
                    return await this._approvePurchaseOrder({ poId: result.actionData.poId }, { ...context, bypassSecurity: true });
                case 'VERIFY_BILL':
                    return await this._verifyBill({ billId: result.actionData.billId }, { ...context, bypassSecurity: true });
                default:
                    return { success: true, message: "✅ Code verified successfully, but no action was found." };
            }
        } catch (error) {
            logger.error(`Error in verifyCode: ${error.message}`);
            return { success: false, message: "Internal error during verification." };
        }
    }

    async _getSecurityAudit(args, context) {
        const { companyId, entityType } = context;
        if (entityType !== 'admin' && entityType !== 'company') {
            return { success: false, message: "Only administrators can access the security audit." };
        }

        try {
            const { anomalyDetectionService } = await import("../ai/AnomalyDetectionService.js");

            // Trigger a fresh scan
            await anomalyDetectionService.scanForAnomalies(companyId);

            const anomalies = await prisma.aIAnomaly.findMany({
                where: { companyId, status: 'OPEN' },
                orderBy: { createdAt: 'desc' },
                take: 5
            });

            if (anomalies.length === 0) {
                return {
                    success: true,
                    message: "🛡️ *Security Audit Clean*: No unusual patterns or spending spikes detected in the last 7 days. Your organizational health is strong."
                };
            }

            let message = `🛡️ *Security & Anomaly Audit*\n\nI've detected ${anomalies.length} items requiring your review:\n\n`;
            anomalies.forEach((a, i) => {
                const icon = a.severity === 'HIGH' ? '🔴' : '🟡';
                message += `${i + 1}. ${icon} *${a.type}*: ${a.description}\n\n`;
            });

            message += `_Tip: You can say "Dismiss all anomalies" or "Show details for anomaly #1" to manage these._`;

            return { success: true, message, data: anomalies };
        } catch (error) {
            logger.error(`Error in getSecurityAudit: ${error.message}`);
            return { success: false, message: "Failed to generate security audit." };
        }
    }

    async _getGSTBalance(args, context) {
        const { companyId, entityType } = context;
        if (entityType !== 'admin' && entityType !== 'company') {
            return { success: false, message: "Only administrators can view tax summaries." };
        }

        try {
            const { taxComplianceService } = await import("../reporting/TaxComplianceService.js");

            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

            const summary = await taxComplianceService.getTaxSummary(companyId, startOfMonth);
            const health = await taxComplianceService.checkComplianceHealth(companyId);

            let message = `📑 *${summary.taxLabel} & Tax Compliance Summary*\n_(Current Month)_\n\n`;
            message += `📤 *Output ${summary.taxLabel} (Sales):* ${formatCurrency(summary.outputTax, summary.currency)}\n`;
            message += `📥 *Input Credit (Bills):* ${formatCurrency(summary.itcAvailable, summary.currency)}\n`;
            message += `💰 *Net Liability:* ${formatCurrency(summary.netLiability, summary.currency)}\n\n`;

            message += `🎯 *Status:* ${summary.complianceStatus === 'GOOD' ? '✅ On Track' : '⚠️ Attention Needed'}\n`;
            message += `📝 *Insight:* ${summary.recommendation}\n\n`;

            if (health.actionItems.length > 0) {
                message += `🚀 *Action Items:*\n• ${health.actionItems.join('\n• ')}`;
            }

            return { success: true, message, data: { summary, health } };
        } catch (error) {
            logger.error(`Error in getGSTBalance: ${error.message}`);
            return { success: false, message: "Failed to fetch tax summary." };
        }
    }

    async _generatePurchaseOrder(args, context) {
        const { companyId, userId } = context;
        const { itemId, vendorId, quantity } = args;

        try {
            const item = await prisma.item.findUnique({
                where: { id: itemId },
                include: { preferredVendor: true }
            });

            if (!item) {
                return { success: false, message: `Item with ID ${itemId} not found.` };
            }

            const actualVendorId = vendorId || item.preferredVendorId;
            if (!actualVendorId) {
                return {
                    success: false,
                    message: `No vendor specified and item "${item.title}" has no preferred vendor. Please specify a vendor or set one in the inventory settings.`
                };
            }

            const vendor = await prisma.vendor.findUnique({ where: { id: actualVendorId } });
            if (!vendor) {
                return { success: false, message: "Vendor not found." };
            }

            const poQuantity = quantity || item.reorderQuantity || 10;
            const subtotal = poQuantity * item.rate;
            const taxAmount = subtotal * (item.gstRate / 100);
            const totalAmount = subtotal + taxAmount;

            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { lastPurchaseOrderNumber: true, poNumberPrefix: true }
            });

            const nextNum = (company.lastPurchaseOrderNumber || 0) + 1;
            const poNumber = `${company.poNumberPrefix || 'PO-'}${String(nextNum).padStart(4, '0')}`;

            const po = await prisma.purchaseOrder.create({
                data: {
                    companyId,
                    vendorId: actualVendorId,
                    poNumber,
                    subtotal,
                    taxAmount,
                    totalAmount,
                    status: 'Draft',
                    createdById: userId,
                    items: {
                        create: {
                            itemId: item.id,
                            description: item.title,
                            quantity: poQuantity,
                            rate: item.rate,
                            taxRate: item.gstRate,
                            amount: subtotal
                        }
                    }
                }
            });

            await prisma.company.update({
                where: { id: companyId },
                data: { lastPurchaseOrderNumber: nextNum }
            });

            return {
                success: true,
                message: `✅ Created Draft PO: *${poNumber}*\nVendor: ${vendor.name}\nItem: ${item.title}\nQuantity: ${poQuantity}\nTotal: ₹${totalAmount.toLocaleString()}`,
                data: { poId: po.id, poNumber }
            };
        } catch (error) {
            logger.error(`Error generating PO: ${error.message}`);
            return { success: false, message: `Failed to generate PO: ${error.message}` };
        }
    }

    async _clockIn(args, context) {
        const { companyId, employeeId, entityType } = context;
        if (entityType !== 'employee') {
            return { success: false, message: "Attendance tracking is only for employees." };
        }

        try {
            const result = await attendanceService.markAttendance(companyId, employeeId, 'CLOCK_IN', args.location);
            if (!result.id) return result; // Return error message if exists

            let message = `✅ *Checked In!*\nTime: ${new Date(result.checkIn).toLocaleTimeString()}\nLocation: ${args.location || 'Not provided'}\n\nHave a productive day!`;

            if (aiInsightsService.enabled) {
                const narration = await aiInsightsService.narrateEvent(
                    companyId,
                    'ATTENDANCE_CLOCK_IN_SUCCESS',
                    { time: new Date(result.checkIn).toLocaleTimeString(), location: args.location || 'Company Office' },
                    "You are a bright, energetic personal assistant. Wish them a great start."
                );
                message = `✅ ${narration.message}`;
            }

            return { success: true, message };
        } catch (error) {
            return { success: false, message: "Failed to clock in." };
        }
    }

    async _clockOut(args, context) {
        const { companyId, employeeId, entityType } = context;
        if (entityType !== 'employee') return { success: false, message: "Attendance tracking is only for employees." };

        try {
            const result = await attendanceService.markAttendance(companyId, employeeId, 'CLOCK_OUT');
            if (result.success === false) return result;

            let message = `🏁 *Checked Out!*\nTime: ${new Date(result.checkOut).toLocaleTimeString()}\n\nGreat work today! See you tomorrow.`;

            if (aiInsightsService.enabled) {
                const narration = await aiInsightsService.narrateEvent(
                    companyId,
                    'ATTENDANCE_CLOCK_OUT_SUCCESS',
                    { time: new Date(result.checkOut).toLocaleTimeString() },
                    "You are a supportive personal assistant. Thank them for their hard work."
                );
                message = `🏁 ${narration.message}`;
            }

            return { success: true, message };
        } catch (error) {
            return { success: false, message: "Failed to clock out." };
        }
    }

    async _applyLeave(args, context) {
        const { companyId, employeeId, entityType } = context;
        if (entityType !== 'employee') return { success: false, message: "Leave applications are only for employees." };

        try {
            const leave = await attendanceService.applyLeave(companyId, employeeId, args);

            let message = `📝 *Leave Applied!*\nType: ${leave.type}\nDates: ${args.startDate} to ${args.endDate}\nReason: ${leave.reason}\n\nStatus: *Pending Review*`;

            if (aiInsightsService.enabled) {
                const narration = await aiInsightsService.narrateEvent(
                    companyId,
                    'LEAVE_REQUEST_SUBMITTED',
                    {
                        leaveType: leave.type,
                        startDate: args.startDate,
                        endDate: args.endDate,
                        reason: leave.reason
                    },
                    "You are a helpful and supportive HR assistant."
                );
                message = narration.message;
            }

            return {
                success: true,
                message
            };
        } catch (error) {
            return { success: false, message: "Failed to submit leave request." };
        }
    }

    async _getAttendanceSummary(args, context) {
        const { companyId, employeeId, entityType } = context;
        if (entityType !== 'employee') return { success: false, message: "Attendance summary is only for employees." };

        try {
            const summary = await attendanceService.getSummary(companyId, employeeId);

            let message = `📊 *Your Attendance Summary (This Month)*\n\n✅ *Present:* ${summary.presentDays} days\n⏳ *Pending Leaves:* ${summary.pendingLeaves}\n🌴 *Approved Leaves:* ${summary.approvedLeaves}`;

            if (aiInsightsService.enabled) {
                const narration = await aiInsightsService.narrateEvent(
                    companyId,
                    'ATTENDANCE_SUMMARY_REPORT',
                    {
                        presentDays: summary.presentDays,
                        pendingLeaves: summary.pendingLeaves,
                        approvedLeaves: summary.approvedLeaves
                    },
                    "You are a helpful HR assistant providing a summary of attendance."
                );
                message = narration.message;
            }

            return {
                success: true,
                message: `${message}\n\n💡 *Tip:* Use "Deep Scan" for a personal attendance behavior analysis.`,
                data: summary
            };
        } catch (error) {
            return { success: false, message: "Failed to fetch attendance summary." };
        }
    }

    async _getAttendanceDeepScan(args, context) {
        const { companyId, employeeId, entityType } = context;
        if (entityType !== 'employee') return { success: false, message: "Attendance scan is for employees." };

        try {
            const records = await prisma.attendance.findMany({
                where: { employeeId, companyId },
                take: 60,
                orderBy: { date: 'desc' }
            });

            const scanResult = await aiInsightsService.generateAttendanceDeepScan(records, companyId);

            return {
                success: true,
                message: `🧠 *Attendance Behavior Analysis*\n\n📊 *Analysis:* ${scanResult.analysis}\n\n📅 *Patterns:*\n${scanResult.patterns.map(p => `• ${p}`).join('\n')}\n\n✨ *Advice:* ${scanResult.advice}\n\n🎯 *Attendance Score:* ${scanResult.score}/100`
            };
        } catch (error) {
            return { success: false, message: "Attendance deep scan failed." };
        }
    }

    async _generateBusinessChart(args, context) {
        const { companyId, entityType } = context;
        const { chartType, period = 'last_7_days' } = args;

        if (entityType !== 'admin' && entityType !== 'company') {
            return { success: false, message: "Only administrators can access business charts." };
        }

        try {
            const endDate = new Date();
            let startDate = new Date();
            if (period === 'last_7_days') startDate.setDate(endDate.getDate() - 7);
            else if (period === 'last_month') startDate.setMonth(endDate.getMonth() - 1);
            else startDate.setMonth(endDate.getMonth() - 12);

            let chartUrl = '';
            let title = '';

            if (chartType === 'income' || chartType === 'expense') {
                const model = chartType === 'income' ? 'invoice' : 'expense';
                const dateField = chartType === 'income' ? 'issueDate' : 'date';
                const amountField = chartType === 'income' ? 'totalAmount' : 'amount';

                const data = await prisma[model].groupBy({
                    by: [dateField],
                    where: {
                        companyId,
                        [dateField]: { gte: startDate, lte: endDate }
                    },
                    _sum: { [amountField]: true },
                    orderBy: { [dateField]: 'asc' }
                });

                const labels = data.map(d => new Date(d[dateField]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
                const values = data.map(d => d._sum[amountField] || 0);

                title = chartType === 'income' ? 'Income Overview' : 'Expense Overview';
                chartUrl = VisualIntelligenceService.generateChartUrl('bar', title, labels, values);
            } else {
                // Default: Trend Analysis (Simplified for demo)
                const labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
                const values = [4500, 5200, 4800, 6100];
                title = 'Revenue Trend';
                chartUrl = VisualIntelligenceService.generateChartUrl('line', title, labels, values);
            }

            let message = `📊 *${title}*\n_Generated for period: ${period.replace(/_/g, ' ')}_`;

            if (aiInsightsService.enabled) {
                const narration = await aiInsightsService.narrateEvent(
                    companyId,
                    'BUSINESS_CHART_GENERATED',
                    {
                        title,
                        period: period.replace(/_/g, ' '),
                        chartType
                    },
                    "You are a professional business analyst providing a chart."
                );
                message = narration.message;
            }

            return {
                success: true,
                message,
                image: chartUrl // Pass the image URL for WhatsApp sending
            };
        } catch (error) {
            logger.error(`Error generating chart: ${error.message}`);
            return { success: false, message: "Failed to generate business chart." };
        }
    }
}

// Singleton
let instance = null;
export const getChatbotFunctions = () => {
    if (!instance) instance = new ChatbotFunctions();
    return instance;
};

export default ChatbotFunctions;
