-- CreateEnum
CREATE TYPE "vendor_payment_status" AS ENUM ('Pending', 'Approved', 'Rejected', 'Cancelled');

-- CreateEnum
CREATE TYPE "vendor_payment_method" AS ENUM ('BankTransfer', 'UPI', 'Cheque', 'Cash', 'CreditCard', 'DebitCard', 'DD', 'Other');

-- CreateEnum
CREATE TYPE "vendor_payment_type" AS ENUM ('General', 'Advance', 'PartialPayment', 'FinalPayment', 'Refund', 'SecurityDeposit', 'Outbound');

-- CreateEnum
CREATE TYPE "CarrierType" AS ENUM ('Courier', 'Express', 'Freight', 'Postal', 'SelfDelivery', 'Hyperlocal');

-- CreateEnum
CREATE TYPE "ShipmentType" AS ENUM ('Outbound', 'Inbound', 'Transfer', 'Return', 'DropShip');

-- CreateEnum
CREATE TYPE "ShipmentPriority" AS ENUM ('Critical', 'Express', 'Standard', 'Economy');

-- CreateEnum
CREATE TYPE "ShipmentMode" AS ENUM ('Surface', 'Air', 'Rail', 'Sea', 'Express');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('Draft', 'Pending', 'AwaitingPickup', 'PickedUp', 'InTransit', 'AtHub', 'OutForDelivery', 'Delivered', 'PartialDelivered', 'Failed', 'RtoInitiated', 'RtoInTransit', 'RtoDelivered', 'Cancelled', 'OnHold', 'Exception');

-- CreateEnum
CREATE TYPE "ShipmentPaymentMode" AS ENUM ('Prepaid', 'COD', 'ToPayCustomer', 'ToPayConsignee', 'Credit');

-- CreateEnum
CREATE TYPE "PackageType" AS ENUM ('Box', 'Envelope', 'Pallet', 'Crate', 'Tube', 'Drum', 'Bundle', 'Custom');

-- CreateEnum
CREATE TYPE "PackageStatus" AS ENUM ('Created', 'Packed', 'Labeled', 'Picked', 'Shipped', 'Delivered', 'Returned');

-- CreateEnum
CREATE TYPE "ShipmentEventType" AS ENUM ('StatusUpdate', 'LocationUpdate', 'Exception', 'Notification', 'DocumentGenerated', 'ManualUpdate', 'CarrierSync', 'DeliveryAttempt', 'ReturnInitiated');

-- CreateEnum
CREATE TYPE "ShipmentEventStatus" AS ENUM ('Created', 'Confirmed', 'LabelGenerated', 'ManifestGenerated', 'PickupScheduled', 'PickupCompleted', 'InTransit', 'ReachedHub', 'ProcessingAtHub', 'DispatchedFromHub', 'OutForDelivery', 'DeliveryAttempted', 'Delivered', 'PartialDelivered', 'DeliveryFailed', 'Rescheduled', 'AddressIssue', 'CustomerUnavailable', 'Refused', 'ReturnInitiated', 'ReturnInTransit', 'ReturnDelivered', 'Lost', 'Damaged', 'Cancelled', 'OnHold');

-- CreateEnum
CREATE TYPE "EventCreatorType" AS ENUM ('System', 'Carrier', 'User', 'Customer', 'Vendor', 'Webhook');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "allowPortalPayments" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "customer_contracts" ADD COLUMN     "vendorId" TEXT,
ALTER COLUMN "customerId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "customer_portal_access" ADD COLUMN     "allowOnlinePayments" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "pdfError" TEXT,
ADD COLUMN     "pdfGeneratedAt" TIMESTAMP(3),
ADD COLUMN     "pdfStatus" TEXT DEFAULT 'pending';

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN     "razorpayContactId" TEXT,
ADD COLUMN     "razorpayFundAccountId" TEXT,
ALTER COLUMN "email" DROP NOT NULL;

-- CreateTable
CREATE TABLE "vendor_payments" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "purchaseOrderId" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "vendor_payment_status" NOT NULL DEFAULT 'Pending',
    "method" "vendor_payment_method" NOT NULL DEFAULT 'BankTransfer',
    "referenceNumber" TEXT,
    "bankName" TEXT,
    "chequeNumber" TEXT,
    "chequeDate" TIMESTAMP(3),
    "vendorName" TEXT,
    "vendorEmail" TEXT,
    "paymentType" "vendor_payment_type" NOT NULL DEFAULT 'General',
    "attachments" JSONB,
    "receiptUrl" TEXT,
    "receiptS3Key" TEXT,
    "notes" TEXT,
    "failureReason" TEXT,
    "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "initiatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "metadata" JSONB,

    CONSTRAINT "vendor_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carriers" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "CarrierType" NOT NULL DEFAULT 'Courier',
    "trackingUrl" TEXT,
    "apiEndpoint" TEXT,
    "apiKey" TEXT,
    "apiSecret" TEXT,
    "webhookSecret" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "supportsPickup" BOOLEAN NOT NULL DEFAULT false,
    "supportsCOD" BOOLEAN NOT NULL DEFAULT false,
    "supportsReverseShip" BOOLEAN NOT NULL DEFAULT false,
    "supportedModes" TEXT[],
    "baseRate" DOUBLE PRECISION,
    "perKgRate" DOUBLE PRECISION,
    "codCharge" DOUBLE PRECISION,
    "fuelSurcharge" DOUBLE PRECISION,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "serviceablePincodes" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "carriers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "shipmentNumber" TEXT NOT NULL,
    "trackingNumber" TEXT,
    "secondaryTracking" TEXT,
    "type" "ShipmentType" NOT NULL DEFAULT 'Outbound',
    "priority" "ShipmentPriority" NOT NULL DEFAULT 'Standard',
    "mode" "ShipmentMode" NOT NULL DEFAULT 'Surface',
    "salesOrderId" TEXT,
    "invoiceId" TEXT,
    "purchaseOrderId" TEXT,
    "customerId" TEXT,
    "vendorId" TEXT,
    "carrierId" TEXT,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'Draft',
    "substatus" TEXT,
    "scheduledPickup" TIMESTAMP(3),
    "actualPickup" TIMESTAMP(3),
    "estimatedDelivery" TIMESTAMP(3),
    "actualDelivery" TIMESTAMP(3),
    "promisedDelivery" TIMESTAMP(3),
    "declaredWeight" DOUBLE PRECISION,
    "actualWeight" DOUBLE PRECISION,
    "volumetricWeight" DOUBLE PRECISION,
    "chargeableWeight" DOUBLE PRECISION,
    "totalBoxes" INTEGER NOT NULL DEFAULT 1,
    "originName" TEXT,
    "originCompany" TEXT,
    "originPhone" TEXT,
    "originEmail" TEXT,
    "originAddressLine1" TEXT,
    "originAddressLine2" TEXT,
    "originCity" TEXT,
    "originState" TEXT,
    "originPincode" TEXT,
    "originCountry" TEXT NOT NULL DEFAULT 'India',
    "originLat" DOUBLE PRECISION,
    "originLng" DOUBLE PRECISION,
    "destName" TEXT,
    "destCompany" TEXT,
    "destPhone" TEXT,
    "destEmail" TEXT,
    "destAddressLine1" TEXT,
    "destAddressLine2" TEXT,
    "destCity" TEXT,
    "destState" TEXT,
    "destPincode" TEXT,
    "destCountry" TEXT NOT NULL DEFAULT 'India',
    "destLat" DOUBLE PRECISION,
    "destLng" DOUBLE PRECISION,
    "paymentMode" "ShipmentPaymentMode" NOT NULL DEFAULT 'Prepaid',
    "codAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "codCollected" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "codRemitted" BOOLEAN NOT NULL DEFAULT false,
    "codRemittanceDate" TIMESTAMP(3),
    "isInsured" BOOLEAN NOT NULL DEFAULT false,
    "insuredValue" DOUBLE PRECISION,
    "insurancePremium" DOUBLE PRECISION,
    "freightCharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fuelSurcharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "handlingCharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "packagingCharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "insuranceCharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "codCharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherCharges" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalShippingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "shippingTaxRate" DOUBLE PRECISION NOT NULL DEFAULT 18,
    "shippingTaxAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "billedToCustomer" BOOLEAN NOT NULL DEFAULT false,
    "customerBilledAmt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deliveredTo" TEXT,
    "deliverySignature" TEXT,
    "deliveryPhoto" TEXT,
    "deliveryOtp" TEXT,
    "deliveryOtpVerified" BOOLEAN NOT NULL DEFAULT false,
    "deliveryAttempts" INTEGER NOT NULL DEFAULT 0,
    "isReturn" BOOLEAN NOT NULL DEFAULT false,
    "returnReason" TEXT,
    "returnShipmentId" TEXT,
    "originalShipmentId" TEXT,
    "rtoInitiatedAt" TIMESTAMP(3),
    "rtoDeliveredAt" TIMESTAMP(3),
    "labelUrl" TEXT,
    "manifestUrl" TEXT,
    "invoiceUrl" TEXT,
    "notes" TEXT,
    "internalNotes" TEXT,
    "specialInstructions" TEXT,
    "isFlagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReason" TEXT,
    "isHighValue" BOOLEAN NOT NULL DEFAULT false,
    "requiresSignature" BOOLEAN NOT NULL DEFAULT false,
    "carrierResponse" JSONB,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_items" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "itemId" TEXT,
    "sku" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "weight" DOUBLE PRECISION,
    "length" DOUBLE PRECISION,
    "width" DOUBLE PRECISION,
    "height" DOUBLE PRECISION,
    "hsnCode" TEXT,
    "salesOrderItemId" TEXT,
    "purchaseOrderItemId" TEXT,
    "invoiceItemId" TEXT,
    "batchNumber" TEXT,
    "serialNumbers" TEXT[],
    "expiryDate" TIMESTAMP(3),
    "quantityPicked" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quantityPacked" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quantityShipped" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quantityDelivered" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quantityReturned" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_packages" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "packageNumber" TEXT NOT NULL,
    "trackingNumber" TEXT,
    "length" DOUBLE PRECISION,
    "width" DOUBLE PRECISION,
    "height" DOUBLE PRECISION,
    "weight" DOUBLE PRECISION,
    "packageType" "PackageType" NOT NULL DEFAULT 'Box',
    "declaredValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "PackageStatus" NOT NULL DEFAULT 'Created',
    "photoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipment_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_events" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "eventType" "ShipmentEventType" NOT NULL,
    "status" "ShipmentEventStatus" NOT NULL,
    "location" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "description" TEXT,
    "remarks" TEXT,
    "carrierStatus" TEXT,
    "carrierCode" TEXT,
    "carrierMessage" TEXT,
    "eventTime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "createdByType" "EventCreatorType" NOT NULL DEFAULT 'System',
    "metadata" JSONB,

    CONSTRAINT "shipment_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vendor_payments_vendorId_idx" ON "vendor_payments"("vendorId");

-- CreateIndex
CREATE INDEX "vendor_payments_companyId_idx" ON "vendor_payments"("companyId");

-- CreateIndex
CREATE INDEX "vendor_payments_purchaseOrderId_idx" ON "vendor_payments"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "vendor_payments_status_idx" ON "vendor_payments"("status");

-- CreateIndex
CREATE INDEX "vendor_payments_paymentDate_idx" ON "vendor_payments"("paymentDate");

-- CreateIndex
CREATE INDEX "carriers_companyId_idx" ON "carriers"("companyId");

-- CreateIndex
CREATE INDEX "carriers_isActive_idx" ON "carriers"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "carriers_companyId_code_key" ON "carriers"("companyId", "code");

-- CreateIndex
CREATE INDEX "shipments_companyId_idx" ON "shipments"("companyId");

-- CreateIndex
CREATE INDEX "shipments_trackingNumber_idx" ON "shipments"("trackingNumber");

-- CreateIndex
CREATE INDEX "shipments_salesOrderId_idx" ON "shipments"("salesOrderId");

-- CreateIndex
CREATE INDEX "shipments_purchaseOrderId_idx" ON "shipments"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "shipments_invoiceId_idx" ON "shipments"("invoiceId");

-- CreateIndex
CREATE INDEX "shipments_customerId_idx" ON "shipments"("customerId");

-- CreateIndex
CREATE INDEX "shipments_vendorId_idx" ON "shipments"("vendorId");

-- CreateIndex
CREATE INDEX "shipments_carrierId_idx" ON "shipments"("carrierId");

-- CreateIndex
CREATE INDEX "shipments_status_idx" ON "shipments"("status");

-- CreateIndex
CREATE INDEX "shipments_type_idx" ON "shipments"("type");

-- CreateIndex
CREATE INDEX "shipments_scheduledPickup_idx" ON "shipments"("scheduledPickup");

-- CreateIndex
CREATE INDEX "shipments_estimatedDelivery_idx" ON "shipments"("estimatedDelivery");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_companyId_shipmentNumber_key" ON "shipments"("companyId", "shipmentNumber");

-- CreateIndex
CREATE INDEX "shipment_items_shipmentId_idx" ON "shipment_items"("shipmentId");

-- CreateIndex
CREATE INDEX "shipment_items_itemId_idx" ON "shipment_items"("itemId");

-- CreateIndex
CREATE INDEX "shipment_packages_shipmentId_idx" ON "shipment_packages"("shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "shipment_packages_shipmentId_packageNumber_key" ON "shipment_packages"("shipmentId", "packageNumber");

-- CreateIndex
CREATE INDEX "shipment_events_shipmentId_idx" ON "shipment_events"("shipmentId");

-- CreateIndex
CREATE INDEX "shipment_events_eventTime_idx" ON "shipment_events"("eventTime");

-- CreateIndex
CREATE INDEX "shipment_events_eventType_idx" ON "shipment_events"("eventType");

-- CreateIndex
CREATE INDEX "customer_contracts_vendorId_idx" ON "customer_contracts"("vendorId");

-- AddForeignKey
ALTER TABLE "customer_contracts" ADD CONSTRAINT "customer_contracts_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carriers" ADD CONSTRAINT "carriers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "sales_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_carrierId_fkey" FOREIGN KEY ("carrierId") REFERENCES "carriers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_items" ADD CONSTRAINT "shipment_items_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_items" ADD CONSTRAINT "shipment_items_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_packages" ADD CONSTRAINT "shipment_packages_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_events" ADD CONSTRAINT "shipment_events_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
