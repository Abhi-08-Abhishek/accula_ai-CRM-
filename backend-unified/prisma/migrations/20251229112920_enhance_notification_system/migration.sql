/*
  Warnings:

  - Added the required column `updatedAt` to the `notifications` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('ServiceAgreement', 'SalesContract', 'NDA', 'SLA', 'Subscription', 'Custom');

-- CreateEnum
CREATE TYPE "notification_category" AS ENUM ('GENERAL', 'BILLING', 'PAYMENTS', 'CUSTOMERS', 'VENDORS', 'TEAM', 'DOCUMENTS', 'SECURITY', 'SUBSCRIPTION', 'REPORTS', 'SYSTEM');

-- CreateEnum
CREATE TYPE "notification_priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ContractStatus" ADD VALUE 'PendingAcknowledgment';
ALTER TYPE "ContractStatus" ADD VALUE 'Acknowledged';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "notification_type" ADD VALUE 'INVOICE_SENT';
ALTER TYPE "notification_type" ADD VALUE 'INVOICE_VIEWED';
ALTER TYPE "notification_type" ADD VALUE 'INVOICE_PARTIAL_PAYMENT';
ALTER TYPE "notification_type" ADD VALUE 'INVOICE_CANCELLED';
ALTER TYPE "notification_type" ADD VALUE 'PAYMENT_REFUNDED';
ALTER TYPE "notification_type" ADD VALUE 'PAYMENT_RETRY_SCHEDULED';
ALTER TYPE "notification_type" ADD VALUE 'CUSTOMER_UPDATED';
ALTER TYPE "notification_type" ADD VALUE 'CUSTOMER_PORTAL_ACCESS';
ALTER TYPE "notification_type" ADD VALUE 'VENDOR_ADDED';
ALTER TYPE "notification_type" ADD VALUE 'VENDOR_PO_SENT';
ALTER TYPE "notification_type" ADD VALUE 'VENDOR_PO_ACCEPTED';
ALTER TYPE "notification_type" ADD VALUE 'VENDOR_PO_DECLINED';
ALTER TYPE "notification_type" ADD VALUE 'VENDOR_BILL_RECEIVED';
ALTER TYPE "notification_type" ADD VALUE 'TEAM_ROLE_CHANGED';
ALTER TYPE "notification_type" ADD VALUE 'TEAM_PERMISSION_UPDATED';
ALTER TYPE "notification_type" ADD VALUE 'DOCUMENT_EXPIRING';
ALTER TYPE "notification_type" ADD VALUE 'DOCUMENT_EXPIRED';
ALTER TYPE "notification_type" ADD VALUE 'DOCUMENT_UPLOADED';
ALTER TYPE "notification_type" ADD VALUE 'SECURITY_LOGIN_NEW_DEVICE';
ALTER TYPE "notification_type" ADD VALUE 'SECURITY_PASSWORD_CHANGED';
ALTER TYPE "notification_type" ADD VALUE 'SECURITY_2FA_ENABLED';
ALTER TYPE "notification_type" ADD VALUE 'SECURITY_2FA_DISABLED';
ALTER TYPE "notification_type" ADD VALUE 'SECURITY_API_KEY_CREATED';
ALTER TYPE "notification_type" ADD VALUE 'SUBSCRIPTION_CREATED';
ALTER TYPE "notification_type" ADD VALUE 'SUBSCRIPTION_RENEWED';
ALTER TYPE "notification_type" ADD VALUE 'SUBSCRIPTION_EXPIRED';
ALTER TYPE "notification_type" ADD VALUE 'SUBSCRIPTION_CANCELLED';
ALTER TYPE "notification_type" ADD VALUE 'SUBSCRIPTION_UPGRADED';
ALTER TYPE "notification_type" ADD VALUE 'SUBSCRIPTION_DOWNGRADED';
ALTER TYPE "notification_type" ADD VALUE 'WEEKLY_REPORT_READY';
ALTER TYPE "notification_type" ADD VALUE 'MONTHLY_REPORT_READY';
ALTER TYPE "notification_type" ADD VALUE 'CASH_FLOW_ALERT';
ALTER TYPE "notification_type" ADD VALUE 'BUDGET_WARNING';
ALTER TYPE "notification_type" ADD VALUE 'BUDGET_EXCEEDED';
ALTER TYPE "notification_type" ADD VALUE 'SYSTEM_MAINTENANCE';
ALTER TYPE "notification_type" ADD VALUE 'SYSTEM_UPDATE';
ALTER TYPE "notification_type" ADD VALUE 'WELCOME_MESSAGE';
ALTER TYPE "notification_type" ADD VALUE 'ONBOARDING_STEP';
ALTER TYPE "notification_type" ADD VALUE 'CUSTOM';
ALTER TYPE "notification_type" ADD VALUE 'BROADCAST';

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "bannerUrl" TEXT;

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "profileImageUrl" TEXT;

-- AlterTable
ALTER TABLE "employees" ADD COLUMN     "profileImageUrl" TEXT;

-- AlterTable
ALTER TABLE "notification_preferences" ADD COLUMN     "category" "notification_category" NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "emailDigest" TEXT NOT NULL DEFAULT 'INSTANT',
ADD COLUMN     "quietHoursEnd" TEXT,
ADD COLUMN     "quietHoursStart" TEXT,
ADD COLUMN     "smsEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata';

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "actionLabel" TEXT,
ADD COLUMN     "actions" JSONB,
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "category" "notification_category" NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "iconType" TEXT,
ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priority" "notification_priority" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "pushDelivered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "referenceId" TEXT,
ADD COLUMN     "referenceType" TEXT,
ADD COLUMN     "richContent" TEXT,
ADD COLUMN     "scheduledFor" TIMESTAMP(3),
ADD COLUMN     "smsDelivered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "source" TEXT,
ADD COLUMN     "targetType" TEXT NOT NULL DEFAULT 'USER',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "vendor_uploaded_documents" ADD COLUMN     "documentRef" TEXT,
ADD COLUMN     "expiryDate" TIMESTAMP(3),
ADD COLUMN     "fileHash" TEXT,
ADD COLUMN     "s3Key" TEXT;

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN     "profileImageUrl" TEXT;

-- CreateTable
CREATE TABLE "customer_contracts" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "contractNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "value" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "contractType" "ContractType" NOT NULL DEFAULT 'ServiceAgreement',
    "status" "ContractStatus" NOT NULL DEFAULT 'Draft',
    "documentUrl" TEXT,
    "s3Key" TEXT,
    "fileHash" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedBy" TEXT,
    "acknowledgeIp" TEXT,
    "digitalSignature" TEXT,
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "renewalNotice" INTEGER,
    "internalNotes" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_delivery_logs" (
    "id" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 1,
    "lastAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "metadata" JSONB,

    CONSTRAINT "notification_delivery_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "type" "notification_type" NOT NULL,
    "channel" TEXT NOT NULL,
    "titleTemplate" TEXT NOT NULL,
    "bodyTemplate" TEXT NOT NULL,
    "richTemplate" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customer_contracts_customerId_idx" ON "customer_contracts"("customerId");

-- CreateIndex
CREATE INDEX "customer_contracts_companyId_idx" ON "customer_contracts"("companyId");

-- CreateIndex
CREATE INDEX "customer_contracts_status_idx" ON "customer_contracts"("status");

-- CreateIndex
CREATE INDEX "customer_contracts_endDate_idx" ON "customer_contracts"("endDate");

-- CreateIndex
CREATE UNIQUE INDEX "customer_contracts_companyId_contractNumber_key" ON "customer_contracts"("companyId", "contractNumber");

-- CreateIndex
CREATE INDEX "notification_delivery_logs_notificationId_idx" ON "notification_delivery_logs"("notificationId");

-- CreateIndex
CREATE INDEX "notification_delivery_logs_status_idx" ON "notification_delivery_logs"("status");

-- CreateIndex
CREATE INDEX "notification_templates_type_idx" ON "notification_templates"("type");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_companyId_type_channel_locale_key" ON "notification_templates"("companyId", "type", "channel", "locale");

-- CreateIndex
CREATE INDEX "notifications_companyId_type_idx" ON "notifications"("companyId", "type");

-- CreateIndex
CREATE INDEX "notifications_companyId_category_idx" ON "notifications"("companyId", "category");

-- CreateIndex
CREATE INDEX "notifications_scheduledFor_idx" ON "notifications"("scheduledFor");

-- CreateIndex
CREATE INDEX "vendor_uploaded_documents_documentRef_idx" ON "vendor_uploaded_documents"("documentRef");

-- AddForeignKey
ALTER TABLE "customer_contracts" ADD CONSTRAINT "customer_contracts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_delivery_logs" ADD CONSTRAINT "notification_delivery_logs_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
