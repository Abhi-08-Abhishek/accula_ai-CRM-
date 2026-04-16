# 🔍 Accula 

> **Generated:** January 8, 2026  
> **Project:** Accula Unified Accounting & ERP SaaS Platform  
> **Location:** `d:\intership quntum AI\backend\testing`

---

## 📋 Executive Summary

**Accula** is an enterprise-grade, multi-tenant SaaS accounting and ERP platform built for Indian businesses. The application provides comprehensive financial management, GST compliance, logistics, vendor/customer portals, AI-powered chatbot, and payment automation capabilities.

### Tech Stack at a Glance

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 14, TypeScript, TailwindCSS, Redux Toolkit, Radix UI |
| **Backend** | Node.js, Express.js 5, Prisma ORM |
| **Database** | PostgreSQL |
| **Real-time** | Socket.IO |
| **Payments** | Razorpay, RazorpayX |
| **Communications** | Twilio (SMS/Voice), Nodemailer (Email) |
| **AI/ML** | Google Generative AI (Gemini) |
| **Cloud Storage** | AWS S3, Cloudinary |
| **PDF Generation** | Puppeteer, PDFKit |
| **Maps** | Mapbox GL JS |

---

## 🏗️ Project Architecture

```
testing/
├── backend-unified/          # Express.js API Server
│   ├── prisma/               # Database schema & migrations
│   ├── src/
│   │   ├── controllers/      # 32 controller domains (107 files)
│   │   ├── services/         # 21 service domains (60 files)
│   │   ├── routes/           # 34 route domains (77 files)
│   │   ├── middleware/       # Auth, validation, rate limiting
│   │   ├── cron/             # Scheduled jobs
│   │   ├── utils/            # Helper functions
│   │   └── server.js         # Main entry point
│   └── package.json
│
├── frontend/                 # Next.js Application
│   ├── app/                  # 46+ page directories
│   ├── components/           # 84 UI components
│   ├── contexts/             # 5 React contexts
│   ├── hooks/                # 6 custom hooks
│   ├── lib/                  # API clients & utilities
│   └── store/                # Redux slices (18 slices)
│
└── docker-compose.yml        # Container orchestration
```

---

## 📊 Database Schema Overview

**Total Models:** ~200+  
**Schema Lines:** 5,736  
**Database:** PostgreSQL

### Core Domain Models

#### 👤 User & Authentication
| Model | Description |
|-------|-------------|
| `User` | Main user accounts (admin/owner) |
| `Employee` | Company employees with RBAC |
| `PasswordResetToken` | Password recovery |
| `TwoFactorAuth` | 2FA configuration |
| `LoginAttempt` | Security audit logging |

#### 🏢 Multi-Tenant Company Management
| Model | Description |
|-------|-------------|
| `Company` | Multi-tenant company accounts |
| `CompanyUser` | User-company associations |
| `Team` | Team organization |
| `TeamMember` | Team membership |
| `TeamPermission` | Granular permissions |
| `Role` | RBAC roles |

#### 💰 Invoicing & Billing
| Model | Description |
|-------|-------------|
| `Invoice` | Sales invoices with GST |
| `InvoiceItem` | Line items |
| `RecurringInvoice` | Subscription billing |
| `Estimate` | Quotes/proformas |
| `CreditNote` | Credit adjustments |

#### 🛒 Purchase & Procurement
| Model | Description |
|-------|-------------|
| `PurchaseOrder` | Vendor purchase orders |
| `Bill` | Vendor bills |
| `GoodsReceipt` | GRN for 3-way matching |
| `VendorCredit` | Vendor credit memos |

#### 📦 Inventory Management
| Model | Description |
|-------|-------------|
| `Item` | Products/services with SKU |
| `Warehouse` | Multiple warehouses |
| `StockMovement` | Inventory transactions |
| `BatchInventory` | Batch/lot tracking |
| `SerialNumber` | Serial number tracking |

#### 🚚 Logistics & Shipping
| Model | Description |
|-------|-------------|
| `Carrier` | Shipping carriers (Delhivery, BlueDart, etc.) |
| `Shipment` | Shipment tracking |
| `Driver` | Fleet driver management |
| `Manifest` | Shipping manifests |
| `ReturnRequest` | RMA handling |
| `DeliverySlot` | Time slot booking |

#### 💳 Payments & Banking
| Model | Description |
|-------|-------------|
| `Payment` | Customer payments (Razorpay) |
| `VendorPayment` | Vendor payouts (RazorpayX) |
| `BankAccount` | Bank account ledger |
| `BankTransaction` | Bank reconciliation |
| `PaymentAutomationConfig` | Auto-approval rules |

#### 🤖 AI Chatbot
| Model | Description |
|-------|-------------|
| `ChatMemory` | Conversation history |
| `ChatbotConfig` | Per-company AI settings |
| `ChatbotAuditLog` | AI interaction logging |
| `ScheduledChatbotQuery` | Scheduled reports |

#### 📊 Subscriptions (SaaS)
| Model | Description |
|-------|-------------|
| `SubscriptionPlan` | Pricing tiers |
| `Subscription` | Active subscriptions |
| `SubscriptionInvoice` | SaaS billing |

---

## 🔧 Backend Modules

### Controllers (32 Domains)

```
controllers/
├── admin/           # Admin panel (9 controllers)
├── analytics/       # Business analytics
├── asset/           # Fixed asset management
├── auth/            # Authentication
├── banking/         # Bank reconciliation
├── budget/          # Budget management
├── chatbot/         # AI assistant
├── company/         # Company management (17 controllers)
├── creditNote/      # Credit notes
├── customerPortal/  # Customer self-service (9 controllers)
├── dashboard/       # Dashboard data
├── driverApp/       # Mobile driver app (4 controllers)
├── estimate/        # Quotes/estimates
├── export/          # Data exports
├── inventory/       # Stock management (3 controllers)
├── invoice/         # Invoicing (4 controllers)
├── logistics/       # Shipping (12 controllers)
├── media/           # File uploads
├── notification/    # Push/email/SMS
├── product/         # Product catalog
├── project/         # Project management
├── purchaseOrder/   # PO management
├── reminder/        # Payment reminders (6 controllers)
├── report/          # Financial reports (6 controllers)
├── salesOrder/      # Sales orders
├── team/            # Team management (2 controllers)
├── timeTracking/    # Timesheets
├── transaction/     # Transaction ledger (3 controllers)
├── user/            # User profile
├── vendorCredit/    # Vendor credits
├── vendorPortal/    # Vendor self-service (11 controllers)
└── workflow/        # Automation workflows
```

### Key Controller Highlights

| Controller | Size | Purpose |
|------------|------|---------|
| `shipmentController.js` | 56KB | Full shipment lifecycle |
| `returnController.js` | 29KB | RMA & returns |
| `manifestController.js` | 24KB | Shipping manifests |
| `driverController.js` | 21KB | Driver management |
| `contractAdminController.js` | 20KB | Contracts |
| `carrierController.js` | 19KB | Carrier integration |

### Services (21 Domains)

```
services/
├── admin/           # Admin services (3 files)
├── analytics/       # Analytics engine (2 files)
├── approval/        # Approval workflows
├── banking/         # Bank transactions
├── budget/          # Budget calculations
├── carriers/        # Carrier API integrations (3 files)
├── chatbot/         # AI/LLM services (10 files) ⭐
├── dispatch/        # Dispatch automation (4 files)
├── document/        # Document handling
├── email/           # Email service
├── gst-ai/          # GST AI extraction (5 files)
├── inventory/       # Stock service
├── invoice/         # Invoice generation
├── logistics/       # Logistics orchestration (4 files)
├── notification/    # Multi-channel notifications (7 files)
├── payment/         # Payment processing
├── reminder/        # Reminder automation (9 files)
├── team/            # Team management
├── transaction/     # Transaction service (2 files)
├── utils/           # Utility services
└── vendor/          # Vendor management
```

### Key Service Highlights

#### AI Chatbot Services (`services/chatbot/`)

| File | Size | Purpose |
|------|------|---------|
| `UnifiedLLMService.js` | 51KB | Core AI engine with function calling |
| `ResponseTemplates.js` | 21KB | LLM response formatting |
| `ChatbotFunctions.js` | 18KB | Chatbot actions/tools |
| `DateParser.js` | 15KB | NLP date parsing |
| `ChatbotConfigService.js` | 11KB | Per-company AI config |
| `ConversationManager.js` | 11KB | Context management |

---

## 🎨 Frontend Structure

### Pages (46+ Routes)

```
app/
├── login/                    # Authentication
├── signup/
├── forgot-password/
├── reset-password/
│
├── dashboard/                # Main dashboard
├── invoices/                 # Invoice management
├── estimates/                # Quotes
├── credit-notes/             # Credit notes
├── customers/                # Customer CRM
├── vendors/                  # Vendor management
├── products/                 # Product catalog
├── inventory/                # Stock management
│
├── purchase-orders/          # Procurement
├── sales-orders/             # Sales orders
├── bills/                    # Vendor bills
│
├── transactions/             # Ledger
├── banking/                  # Bank reconciliation
├── payments/                 # Payment tracking
├── expenses/                 # Expense management
├── budgets/                  # Budget planning
│
├── logistics/                # Shipping (13 sub-routes)
│   ├── shipments/
│   ├── carriers/
│   ├── drivers/
│   ├── manifests/
│   ├── returns/
│   └── tracking/
│
├── gst-reports/              # GST compliance
├── reports/                  # Financial reports
│
├── contracts/                # Contract management
├── documents/                # Document storage
├── assets/                   # Fixed assets
│
├── teams/                    # Team management
├── employee/                 # Employee management
├── time-tracking/            # Timesheets
│
├── admin/                    # Super admin (5 routes)
├── subscription/             # SaaS billing
├── notifications/            # Notification center
├── reminders/                # Reminder config
│
├── portal/                   # Customer portal (19 routes)
├── vendor-portal/            # Vendor portal (18 routes)
├── vendor/                   # Vendor payment page
├── pay/                      # Payment page
├── payment-success/          # Payment confirmation
│
├── customer-insights/        # Analytics
├── daily-digest/             # Daily summaries
├── activity-log/             # Audit log
├── pricing/                  # Pricing page
└── tickets/                  # Support tickets
```

### Components (84 Files)

```
components/
├── ui/                       # Radix UI primitives (25 components)
│   ├── button.tsx
│   ├── dialog.tsx
│   ├── dropdown-menu.tsx
│   ├── select.tsx
│   ├── toast.tsx
│   ├── pagination.tsx
│   └── ...
│
├── dashboard/                # Dashboard widgets (8 files)
├── banking/                  # Banking components (4 files)
├── logistics/                # Logistics components (3 files)
├── maps/                     # Mapbox components (2 files)
├── notifications/            # Notification UI (3 files)
├── transactions/             # Transaction widgets (3 files)
├── portal/                   # Customer portal (5 files)
├── vendor-portal/            # Vendor portal (4 files)
├── ai-chat/                  # AI chatbot (2 files)
├── landing/                  # Landing page (2 files)
│
├── sidebar.tsx               # Main navigation
├── admin-sidebar.tsx         # Admin navigation
├── portal-sidebar.tsx        # Portal navigation
├── vendor-portal-sidebar.tsx # Vendor navigation
│
├── chatbot-dialog.tsx        # AI chatbot UI (38KB) ⭐
├── chatbot-button.tsx        # Chatbot trigger
├── keyboard-shortcuts.tsx    # Keyboard shortcuts
├── company-switcher.tsx      # Multi-company
├── team-permissions.tsx      # Permission UI
├── reminder-button.tsx       # Reminder UI
├── trial-banner.tsx          # Trial notification
├── upgrade-modal.tsx         # Upgrade prompt
└── SubscriptionUsage.tsx     # Usage meter
```

### Redux Store (18 Slices)

| Slice | Size | Purpose |
|-------|------|---------|
| `adminSlice.ts` | 23KB | Super admin state |
| `notificationSlice.ts` | 16KB | Notifications |
| `subscriptionSlice.ts` | 16KB | SaaS billing |
| `reportSlice.ts` | 16KB | Reports |
| `teamSlice.ts` | 14KB | Team management |
| `reminderSlice.ts` | 13KB | Reminders |
| `invoiceSlice.ts` | 12KB | Invoices |
| `employeeSlice.ts` | 9KB | Employees |
| `bankingSlice.ts` | 9KB | Banking |
| `digestSlice.ts` | 9KB | Daily digest |
| `gstSlice.ts` | 9KB | GST reports |
| `customerSlice.ts` | 7KB | Customers |
| `productSlice.ts` | 8KB | Products |
| `transactionSlice.ts` | 7KB | Transactions |
| `publicSlice.ts` | 5KB | Public pages |
| `companySlice.ts` | 5KB | Company state |
| `paymentSlice.ts` | 4KB | Payments |
| `chatbotSlice.ts` | 3KB | AI chatbot |

### API Client

The main API client (`lib/api-client.ts`) is **66KB** with comprehensive methods for all backend endpoints.

### Custom Hooks

| Hook | Purpose |
|------|---------|
| `useSocket.ts` | Real-time updates |
| `useLogisticsSocket.ts` | Live tracking |
| `usePortalSocket.ts` | Customer portal events |
| `useVendorPortalSocket.ts` | Vendor portal events |
| `useRazorpay.ts` | Payment SDK |
| `usePermissions.ts` | RBAC checks |

### Context Providers

| Context | Purpose |
|---------|---------|
| `auth-context.tsx` | Main authentication |
| `admin-context.tsx` | Admin state |
| `portal-auth-context.tsx` | Customer portal auth |
| `vendor-portal-auth-context.tsx` | Vendor portal auth |
| `theme-context.tsx` | Dark/light mode |

---

## 🔌 Third-Party Integrations

### Payment Gateways

| Integration | Purpose | Features |
|-------------|---------|----------|
| **Razorpay** | Customer payments | UPI, Cards, NetBanking, Wallets |
| **RazorpayX** | Vendor payouts | NEFT, RTGS, IMPS, UPI payouts |

### Communication

| Integration | Purpose | Features |
|-------------|---------|----------|
| **Twilio** | SMS/Voice | Payment reminders, OTP, calls |
| **Nodemailer** | Email | Invoice delivery, notifications |
| **Socket.IO** | Real-time | Live tracking, notifications |

### AI / Machine Learning

| Integration | Purpose | Features |
|-------------|---------|----------|
| **Google Gemini** | AI Chatbot | Natural language queries, function calling |
| **Chrono-node** | Date parsing | NLP date extraction |

### Cloud Services

| Integration | Purpose | Features |
|-------------|---------|----------|
| **AWS S3** | File storage | Documents, invoices, contracts |
| **Cloudinary** | Media processing | Image optimization |

### Shipping Carriers

Supported carriers via API integration:
- Delhivery
- BlueDart
- DTDC
- FedEx
- DHL
- ShipRocket (aggregator)

### Maps & Tracking

| Integration | Purpose |
|-------------|---------|
| **Mapbox GL JS** | Live tracking maps |

### Document Processing

| Library | Purpose |
|---------|---------|
| **Puppeteer** | PDF generation |
| **PDFKit** | PDF creation |
| **Tesseract.js** | OCR for invoices |
| **pdf2json** | PDF parsing |
| **ExcelJS** | Excel exports |

---

## 🔒 Security Features

### Authentication
- JWT-based authentication
- Two-factor authentication (2FA)
- Password reset with secure tokens
- Session management per device

### Authorization
- Role-based access control (RBAC)
- Team-based permissions
- Resource-level permissions
- IP whitelisting

### Security Middleware
- Rate limiting
- Helmet.js security headers
- CORS configuration
- Request validation (express-validator)

### Audit & Compliance
- Login attempt logging
- Activity logging
- Chatbot audit trails

---

## 📈 Key Features Summary

### Financial Management
- ✅ Multi-currency invoicing
- ✅ GST-compliant billing (CGST/SGST/IGST)
- ✅ Recurring invoices
- ✅ Credit notes & debit notes
- ✅ Vendor credits
- ✅ Bank reconciliation
- ✅ Budget planning

### Inventory & Procurement
- ✅ Multi-warehouse support
- ✅ Batch & serial number tracking
- ✅ Purchase orders
- ✅ 3-way matching (PO-GRN-Bill)
- ✅ Goods receipts (GRN)
- ✅ Stock movements

### Logistics
- ✅ Multi-carrier support
- ✅ Shipment tracking
- ✅ Driver management
- ✅ Manifest generation
- ✅ Return/RMA handling
- ✅ Delivery slot booking
- ✅ Proof of delivery (POD)
- ✅ Live GPS tracking

### Customer Portal
- ✅ Invoice viewing & download
- ✅ Online payments
- ✅ Document uploads
- ✅ Support tickets
- ✅ Contract acknowledgment

### Vendor Portal
- ✅ PO viewing & acceptance
- ✅ Invoice submission
- ✅ Payment tracking
- ✅ Document management
- ✅ Contract signing

### AI Chatbot
- ✅ Natural language queries
- ✅ Business insights
- ✅ Report generation
- ✅ Multi-language support
- ✅ Function calling
- ✅ OpenRouter integration

### Automation
- ✅ Payment reminders (SMS/Email/Voice)
- ✅ Recurring invoice generation
- ✅ Workflow automation
- ✅ Auto-approval rules
- ✅ Scheduled reports

### Reporting
- ✅ GST reports (GSTR-1, GSTR-3B)
- ✅ Profit & Loss
- ✅ Balance Sheet
- ✅ Customer insights
- ✅ Custom report builder

---

## 📦 Dependencies

### Backend (Key Dependencies)

```json
{
  "@prisma/client": "^6.2.1",
  "express": "^5.1.0",
  "jsonwebtoken": "^9.0.2",
  "razorpay": "^2.9.6",
  "twilio": "^5.10.6",
  "@google/generative-ai": "^0.24.1",
  "@aws-sdk/client-s3": "^3.948.0",
  "socket.io": "^4.8.3",
  "puppeteer": "^24.32.0",
  "nodemailer": "^7.0.11"
}
```

### Frontend (Key Dependencies)

```json
{
  "next": "^14.2.33",
  "react": "^18.3.1",
  "@reduxjs/toolkit": "^2.10.1",
  "axios": "^1.7.7",
  "mapbox-gl": "^3.17.0",
  "socket.io-client": "^4.8.3",
  "recharts": "^2.12.7",
  "framer-motion": "^12.23.24"
}
```

---

## 🐳 Deployment

### Docker Support
- `Dockerfile` for both frontend and backend
- `docker-compose.yml` for local orchestration

### Environment Variables

Backend (`.env`):
- Database: `DATABASE_URL`
- JWT: `JWT_SECRET`
- Razorpay: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- RazorpayX: Separate credentials
- Twilio: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`
- AWS S3: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- Google AI: `GOOGLE_AI_API_KEY`

---

## 📊 Statistics

| Metric | Count |
|--------|-------|
| Backend Controllers | 107 files |
| Backend Services | 60 files |
| Backend Routes | 77 files |
| Backend Middleware | 21 files |
| Prisma Models | ~200+ |
| Frontend Pages | 46+ directories |
| Frontend Components | 84 files |
| Redux Slices | 18 |
| Custom Hooks | 6 |
| Total API Client Size | 66KB |
| Database Schema | 5,736 lines |

---

## 🎯 Conclusion

**Accula** is a comprehensive, production-ready SaaS platform that provides:

1. **Complete Accounting Suite** - Invoicing, billing, GST, bank reconciliation
2. **Procurement Module** - PO, GRN, 3-way matching, vendor management
3. **Logistics Platform** - Multi-carrier shipping, tracking, returns
4. **Self-Service Portals** - Customer and vendor portals
5. **AI Assistant** - Gemini-powered business chatbot
6. **Automation Engine** - Reminders, recurring invoices, workflows
7. **Multi-Tenant Architecture** - Company isolation, subscription billing

The codebase follows modern practices with TypeScript on the frontend, comprehensive API design, and extensive feature coverage suitable for enterprise deployment.

---

*Report generated by Antigravity AI Assistant*
