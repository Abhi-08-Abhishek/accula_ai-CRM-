-- CreateEnum
CREATE TYPE "EmailTemplateType" AS ENUM ('INVOICE_SENT', 'INVOICE_REMINDER', 'INVOICE_OVERDUE', 'PAYMENT_RECEIVED', 'PAYMENT_FAILED', 'PO_SENT', 'PO_ACCEPTED', 'PO_DECLINED', 'ESTIMATE_SENT', 'BILL_RECEIVED', 'VENDOR_PAYMENT_SENT', 'WELCOME_EMAIL', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "ApprovalEntityType" AS ENUM ('PurchaseOrder', 'Bill', 'Expense', 'Invoice', 'VendorPayment', 'CreditNote');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('Pending', 'InProgress', 'Approved', 'Rejected', 'Cancelled');

-- CreateEnum
CREATE TYPE "ApprovalAction" AS ENUM ('Approve', 'Reject', 'RequestInfo', 'Delegate');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "appName" TEXT DEFAULT 'Accula',
ADD COLUMN     "billPrefix" TEXT NOT NULL DEFAULT 'BILL-',
ADD COLUMN     "creditNotePrefix" TEXT NOT NULL DEFAULT 'CN-',
ADD COLUMN     "estimatePrefix" TEXT NOT NULL DEFAULT 'EST-',
ADD COLUMN     "invoicePrefix" TEXT NOT NULL DEFAULT 'INV-',
ADD COLUMN     "noreplyEmail" TEXT,
ADD COLUMN     "poNumberPrefix" TEXT NOT NULL DEFAULT 'PO-',
ADD COLUMN     "primaryColor" TEXT DEFAULT '#4F46E5',
ADD COLUMN     "supportEmail" TEXT;

-- AlterTable
ALTER TABLE "goods_receipt_items" ALTER COLUMN "itemId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "purchase_orders" ADD COLUMN     "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "EmailTemplate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "type" "EmailTemplateType" NOT NULL,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "bodyText" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "availableVariables" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT,

    CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalRule" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "entityType" "ApprovalEntityType" NOT NULL,
    "minAmount" DOUBLE PRECISION,
    "maxAmount" DOUBLE PRECISION,
    "approvers" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "autoApprove" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT,

    CONSTRAINT "ApprovalRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalRecord" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "approvalRuleId" TEXT NOT NULL,
    "entityType" "ApprovalEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'Pending',
    "approverId" TEXT,
    "approverRole" TEXT,
    "action" "ApprovalAction",
    "comments" TEXT,
    "actionAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovalRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailTemplate_companyId_idx" ON "EmailTemplate"("companyId");

-- CreateIndex
CREATE INDEX "EmailTemplate_type_idx" ON "EmailTemplate"("type");

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplate_companyId_type_isDefault_key" ON "EmailTemplate"("companyId", "type", "isDefault");

-- CreateIndex
CREATE INDEX "ApprovalRule_companyId_idx" ON "ApprovalRule"("companyId");

-- CreateIndex
CREATE INDEX "ApprovalRule_entityType_idx" ON "ApprovalRule"("entityType");

-- CreateIndex
CREATE INDEX "ApprovalRecord_companyId_idx" ON "ApprovalRecord"("companyId");

-- CreateIndex
CREATE INDEX "ApprovalRecord_entityType_entityId_idx" ON "ApprovalRecord"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "ApprovalRecord_status_idx" ON "ApprovalRecord"("status");

-- CreateIndex
CREATE INDEX "estimate_items_itemId_idx" ON "estimate_items"("itemId");

-- AddForeignKey
ALTER TABLE "estimate_items" ADD CONSTRAINT "estimate_items_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailTemplate" ADD CONSTRAINT "EmailTemplate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalRule" ADD CONSTRAINT "ApprovalRule_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalRecord" ADD CONSTRAINT "ApprovalRecord_approvalRuleId_fkey" FOREIGN KEY ("approvalRuleId") REFERENCES "ApprovalRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;
