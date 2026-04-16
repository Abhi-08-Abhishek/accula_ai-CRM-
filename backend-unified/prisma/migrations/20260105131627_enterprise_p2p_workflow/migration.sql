/*
  Warnings:

  - The values [Partial] on the enum `PurchaseOrderStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- CreateEnum
CREATE TYPE "retry_status" AS ENUM ('Pending', 'Processing', 'Completed', 'Failed', 'Cancelled');

-- CreateEnum
CREATE TYPE "ManifestStatus" AS ENUM ('Open', 'Closed', 'PickupScheduled', 'PickedUp', 'HandedOver', 'Completed', 'Cancelled');

-- CreateEnum
CREATE TYPE "ReturnType" AS ENUM ('CustomerReturn', 'RTO', 'Exchange', 'Defective', 'Warranty', 'Recall', 'WrongItem', 'Damaged');

-- CreateEnum
CREATE TYPE "ReturnStatus" AS ENUM ('Requested', 'Pending', 'Approved', 'Rejected', 'PickupScheduled', 'OutForPickup', 'PickedUp', 'InTransit', 'Received', 'InspectionPending', 'Inspecting', 'Inspected', 'ProcessingRefund', 'ProcessingExchange', 'Completed', 'Cancelled', 'Closed');

-- CreateEnum
CREATE TYPE "QCStatus" AS ENUM ('Pending', 'InProgress', 'Passed', 'Failed', 'PartialPass');

-- CreateEnum
CREATE TYPE "ReturnResolution" AS ENUM ('FullRefund', 'PartialRefund', 'Replacement', 'Exchange', 'Repair', 'StoreCredit', 'Rejected', 'Disposed');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('Pending', 'Processing', 'Completed', 'Failed', 'Cancelled');

-- AlterEnum
BEGIN;
CREATE TYPE "PurchaseOrderStatus_new" AS ENUM ('Draft', 'PendingApproval', 'Approved', 'Sent', 'Acknowledged', 'PartialReceived', 'Received', 'ReadyForBilling', 'Billed', 'PartialPaid', 'Closed', 'Cancelled', 'Disputed', 'Converted');
ALTER TABLE "purchase_orders" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "purchase_orders" ALTER COLUMN "status" TYPE "PurchaseOrderStatus_new" USING ("status"::text::"PurchaseOrderStatus_new");
ALTER TYPE "PurchaseOrderStatus" RENAME TO "PurchaseOrderStatus_old";
ALTER TYPE "PurchaseOrderStatus_new" RENAME TO "PurchaseOrderStatus";
DROP TYPE "PurchaseOrderStatus_old";
ALTER TABLE "purchase_orders" ALTER COLUMN "status" SET DEFAULT 'Draft';
COMMIT;

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "vendor_payment_status" ADD VALUE 'Processing';
ALTER TYPE "vendor_payment_status" ADD VALUE 'Success';
ALTER TYPE "vendor_payment_status" ADD VALUE 'Failed';

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "razorpayXAccountNumber" TEXT,
ADD COLUMN     "razorpayXEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "razorpayXKeyId" TEXT,
ADD COLUMN     "razorpayXKeySecret" TEXT,
ADD COLUMN     "razorpayXWebhookSecret" TEXT;

-- CreateTable
CREATE TABLE "payment_automation_configs" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "autoApproveEnabled" BOOLEAN NOT NULL DEFAULT true,
    "autoApproveMaxAmount" DOUBLE PRECISION NOT NULL DEFAULT 50000,
    "requireApprovalAbove" DOUBLE PRECISION,
    "trustedVendorIds" TEXT[],
    "trustedVendorMaxAmount" DOUBLE PRECISION NOT NULL DEFAULT 200000,
    "maxPayoutsPerDay" INTEGER NOT NULL DEFAULT 100,
    "dailyPayoutLimit" DOUBLE PRECISION,
    "monthlyPayoutLimit" DOUBLE PRECISION,
    "defaultPayoutMode" TEXT NOT NULL DEFAULT 'IMPS',
    "queueIfLowBalance" BOOLEAN NOT NULL DEFAULT true,
    "maxRetryAttempts" INTEGER NOT NULL DEFAULT 3,
    "retryDelayMinutes" INTEGER NOT NULL DEFAULT 30,
    "notifyOnPayoutSuccess" BOOLEAN NOT NULL DEFAULT true,
    "notifyOnPayoutFailure" BOOLEAN NOT NULL DEFAULT true,
    "alertEmails" TEXT[],
    "alertOnLowBalance" BOOLEAN NOT NULL DEFAULT true,
    "lowBalanceThreshold" DOUBLE PRECISION NOT NULL DEFAULT 10000,
    "autoReconcileEnabled" BOOLEAN NOT NULL DEFAULT true,
    "primaryBankAccountId" TEXT,
    "quantityTolerancePercent" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "amountTolerancePercent" DOUBLE PRECISION NOT NULL DEFAULT 2,
    "autoApproveBillOnMatch" BOOLEAN NOT NULL DEFAULT true,
    "autoApproveBillUpTo" DOUBLE PRECISION,
    "defaultPaymentTermDays" INTEGER NOT NULL DEFAULT 30,
    "earlyPaymentDiscountDays" INTEGER,
    "earlyPaymentDiscountPct" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_automation_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_retry_queue" (
    "id" TEXT NOT NULL,
    "vendorPaymentId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "nextRetryAt" TIMESTAMP(3),
    "lastError" TEXT,
    "status" "retry_status" NOT NULL DEFAULT 'Pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payout_retry_queue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manifests" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "carrierId" TEXT NOT NULL,
    "manifestNumber" TEXT NOT NULL,
    "manifestDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ManifestStatus" NOT NULL DEFAULT 'Open',
    "totalShipments" INTEGER NOT NULL DEFAULT 0,
    "totalWeight" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalPieces" INTEGER NOT NULL DEFAULT 0,
    "carrierManifestId" TEXT,
    "carrierManifestUrl" TEXT,
    "carrierResponse" JSONB,
    "manifestUrl" TEXT,
    "pickupScheduled" TIMESTAMP(3),
    "pickupLocation" TEXT,
    "pickupPhone" TEXT,
    "estimatedPickup" TEXT,
    "handedOverAt" TIMESTAMP(3),
    "handoverPerson" TEXT,
    "handoverSignature" TEXT,
    "handoverNotes" TEXT,
    "closedAt" TIMESTAMP(3),
    "closedBy" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manifests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manifest_items" (
    "id" TEXT NOT NULL,
    "manifestId" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "shipmentNumber" TEXT,
    "trackingNumber" TEXT,
    "weight" DOUBLE PRECISION,
    "pieces" INTEGER NOT NULL DEFAULT 1,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "addedBy" TEXT,

    CONSTRAINT "manifest_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_requests" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "originalShipmentId" TEXT,
    "salesOrderId" TEXT,
    "invoiceId" TEXT,
    "customerId" TEXT,
    "type" "ReturnType" NOT NULL DEFAULT 'CustomerReturn',
    "reason" TEXT,
    "reasonCode" TEXT,
    "reasonCategory" TEXT,
    "status" "ReturnStatus" NOT NULL DEFAULT 'Requested',
    "pickupName" TEXT,
    "pickupPhone" TEXT,
    "pickupEmail" TEXT,
    "pickupAddressLine1" TEXT,
    "pickupAddressLine2" TEXT,
    "pickupCity" TEXT,
    "pickupState" TEXT,
    "pickupPincode" TEXT,
    "pickupCountry" TEXT NOT NULL DEFAULT 'India',
    "pickupScheduled" TIMESTAMP(3),
    "pickupSlot" TEXT,
    "pickupCompleted" TIMESTAMP(3),
    "pickupNotes" TEXT,
    "returnShipmentId" TEXT,
    "returnTrackingNumber" TEXT,
    "returnCarrierId" TEXT,
    "returnItems" JSONB,
    "qcStatus" "QCStatus",
    "qcNotes" TEXT,
    "qcCompletedAt" TIMESTAMP(3),
    "qcCompletedBy" TEXT,
    "qcChecklist" JSONB,
    "resolution" "ReturnResolution",
    "resolutionNotes" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedBy" TEXT,
    "refundAmount" DOUBLE PRECISION,
    "refundMethod" TEXT,
    "refundStatus" "RefundStatus",
    "refundTransactionId" TEXT,
    "refundedAt" TIMESTAMP(3),
    "exchangeOrderId" TEXT,
    "exchangeInvoiceId" TEXT,
    "customerPhotos" TEXT[],
    "qcPhotos" TEXT[],
    "documents" TEXT[],
    "restockable" BOOLEAN NOT NULL DEFAULT true,
    "restockNotes" TEXT,
    "restockedAt" TIMESTAMP(3),
    "restockedBy" TEXT,
    "declaredValue" DOUBLE PRECISION,
    "actualValue" DOUBLE PRECISION,
    "restockingFee" DOUBLE PRECISION,
    "shippingDeduction" DOUBLE PRECISION,
    "notes" TEXT,
    "customerNotes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "return_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_automation_configs_companyId_key" ON "payment_automation_configs"("companyId");

-- CreateIndex
CREATE INDEX "payment_automation_configs_companyId_idx" ON "payment_automation_configs"("companyId");

-- CreateIndex
CREATE INDEX "payout_retry_queue_companyId_idx" ON "payout_retry_queue"("companyId");

-- CreateIndex
CREATE INDEX "payout_retry_queue_status_nextRetryAt_idx" ON "payout_retry_queue"("status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "manifests_companyId_idx" ON "manifests"("companyId");

-- CreateIndex
CREATE INDEX "manifests_carrierId_idx" ON "manifests"("carrierId");

-- CreateIndex
CREATE INDEX "manifests_status_idx" ON "manifests"("status");

-- CreateIndex
CREATE INDEX "manifests_manifestDate_idx" ON "manifests"("manifestDate");

-- CreateIndex
CREATE UNIQUE INDEX "manifests_companyId_manifestNumber_key" ON "manifests"("companyId", "manifestNumber");

-- CreateIndex
CREATE INDEX "manifest_items_manifestId_idx" ON "manifest_items"("manifestId");

-- CreateIndex
CREATE INDEX "manifest_items_shipmentId_idx" ON "manifest_items"("shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "manifest_items_manifestId_shipmentId_key" ON "manifest_items"("manifestId", "shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "return_requests_returnShipmentId_key" ON "return_requests"("returnShipmentId");

-- CreateIndex
CREATE INDEX "return_requests_companyId_idx" ON "return_requests"("companyId");

-- CreateIndex
CREATE INDEX "return_requests_customerId_idx" ON "return_requests"("customerId");

-- CreateIndex
CREATE INDEX "return_requests_status_idx" ON "return_requests"("status");

-- CreateIndex
CREATE INDEX "return_requests_type_idx" ON "return_requests"("type");

-- CreateIndex
CREATE INDEX "return_requests_createdAt_idx" ON "return_requests"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "return_requests_companyId_returnNumber_key" ON "return_requests"("companyId", "returnNumber");

-- AddForeignKey
ALTER TABLE "payment_automation_configs" ADD CONSTRAINT "payment_automation_configs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manifests" ADD CONSTRAINT "manifests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manifests" ADD CONSTRAINT "manifests_carrierId_fkey" FOREIGN KEY ("carrierId") REFERENCES "carriers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manifest_items" ADD CONSTRAINT "manifest_items_manifestId_fkey" FOREIGN KEY ("manifestId") REFERENCES "manifests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manifest_items" ADD CONSTRAINT "manifest_items_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "sales_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_originalShipmentId_fkey" FOREIGN KEY ("originalShipmentId") REFERENCES "shipments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_returnShipmentId_fkey" FOREIGN KEY ("returnShipmentId") REFERENCES "shipments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_returnCarrierId_fkey" FOREIGN KEY ("returnCarrierId") REFERENCES "carriers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
