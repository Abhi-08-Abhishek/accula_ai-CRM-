-- CreateTable
CREATE TABLE "customer_portal_access" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "loginCount" INTEGER NOT NULL DEFAULT 0,
    "resetToken" TEXT,
    "resetTokenExp" TIMESTAMP(3),
    "language" TEXT NOT NULL DEFAULT 'en',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_portal_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_portal_sessions" (
    "id" TEXT NOT NULL,
    "portalAccessId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_portal_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customer_portal_access_customerId_idx" ON "customer_portal_access"("customerId");

-- CreateIndex
CREATE INDEX "customer_portal_access_companyId_idx" ON "customer_portal_access"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "customer_portal_access_email_companyId_key" ON "customer_portal_access"("email", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "customer_portal_sessions_token_key" ON "customer_portal_sessions"("token");

-- CreateIndex
CREATE INDEX "customer_portal_sessions_portalAccessId_idx" ON "customer_portal_sessions"("portalAccessId");

-- CreateIndex
CREATE INDEX "customer_portal_sessions_token_idx" ON "customer_portal_sessions"("token");

-- AddForeignKey
ALTER TABLE "customer_portal_access" ADD CONSTRAINT "customer_portal_access_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_portal_sessions" ADD CONSTRAINT "customer_portal_sessions_portalAccessId_fkey" FOREIGN KEY ("portalAccessId") REFERENCES "customer_portal_access"("id") ON DELETE CASCADE ON UPDATE CASCADE;
