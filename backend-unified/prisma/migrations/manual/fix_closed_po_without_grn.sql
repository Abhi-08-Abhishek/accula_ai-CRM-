-- Migration: Reset Closed POs without GRN back to Billed
-- This allows stock to be updated by creating GRNs retroactively

-- Find Closed POs without any GoodsReceipt
UPDATE "purchase_orders" 
SET status = 'Billed',
    "updatedAt" = NOW()
WHERE status = 'Closed' 
AND id NOT IN (
    SELECT DISTINCT "purchaseOrderId" 
    FROM "goods_receipts" 
    WHERE "purchaseOrderId" IS NOT NULL
);

-- Log affected rows (for audit)
-- SELECT id, "poNumber", status FROM "purchase_orders" WHERE status = 'Billed';
