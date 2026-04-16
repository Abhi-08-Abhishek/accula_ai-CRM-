-- CreateEnum
CREATE TYPE "LocationSource" AS ENUM ('Driver', 'Carrier', 'IoTDevice', 'Manual', 'Webhook');

-- CreateEnum
CREATE TYPE "DriverStatus" AS ENUM ('Available', 'OnDelivery', 'Returning', 'OnBreak', 'Offline');

-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('Bike', 'Scooter', 'ThreeWheeler', 'Van', 'Truck', 'Tempo');

-- CreateEnum
CREATE TYPE "DeliverySlotType" AS ENUM ('Express', 'Scheduled', 'NextDay', 'Economy');

-- AlterTable
ALTER TABLE "shipments" ADD COLUMN     "arrivedAtDest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "arrivedAtOrigin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "assignedAt" TIMESTAMP(3),
ADD COLUMN     "currentHeading" DOUBLE PRECISION,
ADD COLUMN     "currentLat" DOUBLE PRECISION,
ADD COLUMN     "currentLng" DOUBLE PRECISION,
ADD COLUMN     "currentSpeed" DOUBLE PRECISION,
ADD COLUMN     "deliverySlotId" TEXT,
ADD COLUMN     "distanceRemaining" DOUBLE PRECISION,
ADD COLUMN     "driverId" TEXT,
ADD COLUMN     "estimatedArrival" TIMESTAMP(3),
ADD COLUMN     "etaUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "geofenceRadius" INTEGER NOT NULL DEFAULT 500,
ADD COLUMN     "isLiveTracking" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastLocationAt" TIMESTAMP(3),
ADD COLUMN     "routePolyline" TEXT,
ADD COLUMN     "warehouseId" TEXT;

-- CreateTable
CREATE TABLE "shipment_locations" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "heading" DOUBLE PRECISION,
    "speed" DOUBLE PRECISION,
    "altitude" DOUBLE PRECISION,
    "accuracy" DOUBLE PRECISION,
    "deviceId" TEXT,
    "battery" INTEGER,
    "source" "LocationSource" NOT NULL DEFAULT 'Driver',
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drivers" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "password" TEXT,
    "employeeId" TEXT,
    "status" "DriverStatus" NOT NULL DEFAULT 'Offline',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "currentLat" DOUBLE PRECISION,
    "currentLng" DOUBLE PRECISION,
    "currentHeading" DOUBLE PRECISION,
    "currentSpeed" DOUBLE PRECISION,
    "lastLocationAt" TIMESTAMP(3),
    "vehicleType" "VehicleType" NOT NULL DEFAULT 'Bike',
    "vehicleNumber" TEXT,
    "maxCapacity" DOUBLE PRECISION,
    "currentLoad" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalDeliveries" INTEGER NOT NULL DEFAULT 0,
    "totalDistance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgDeliveryTime" DOUBLE PRECISION,
    "onTimeRate" DOUBLE PRECISION,
    "rating" DOUBLE PRECISION,
    "shiftStart" TEXT,
    "shiftEnd" TEXT,
    "profileImageUrl" TEXT,
    "licenseNumber" TEXT,
    "licenseExpiry" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_locations" (
    "id" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "heading" DOUBLE PRECISION,
    "speed" DOUBLE PRECISION,
    "accuracy" DOUBLE PRECISION,
    "battery" INTEGER,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_slots" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "displayName" TEXT,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "slotType" "DeliverySlotType" NOT NULL DEFAULT 'Scheduled',
    "maxOrders" INTEGER,
    "basePrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "surcharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "availableDays" INTEGER NOT NULL DEFAULT 127,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_slots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shipment_locations_shipmentId_idx" ON "shipment_locations"("shipmentId");

-- CreateIndex
CREATE INDEX "shipment_locations_recordedAt_idx" ON "shipment_locations"("recordedAt");

-- CreateIndex
CREATE INDEX "drivers_companyId_idx" ON "drivers"("companyId");

-- CreateIndex
CREATE INDEX "drivers_status_idx" ON "drivers"("status");

-- CreateIndex
CREATE INDEX "drivers_isActive_idx" ON "drivers"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "drivers_companyId_phone_key" ON "drivers"("companyId", "phone");

-- CreateIndex
CREATE INDEX "driver_locations_driverId_idx" ON "driver_locations"("driverId");

-- CreateIndex
CREATE INDEX "driver_locations_recordedAt_idx" ON "driver_locations"("recordedAt");

-- CreateIndex
CREATE INDEX "delivery_slots_companyId_idx" ON "delivery_slots"("companyId");

-- CreateIndex
CREATE INDEX "delivery_slots_isActive_idx" ON "delivery_slots"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_slots_companyId_name_key" ON "delivery_slots"("companyId", "name");

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_deliverySlotId_fkey" FOREIGN KEY ("deliverySlotId") REFERENCES "delivery_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_locations" ADD CONSTRAINT "shipment_locations_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_locations" ADD CONSTRAINT "driver_locations_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_slots" ADD CONSTRAINT "delivery_slots_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
