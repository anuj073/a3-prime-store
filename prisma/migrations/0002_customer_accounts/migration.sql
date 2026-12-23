BEGIN;
-- Additive upgrade for the original storefront. Preserve legacy columns and prices for rollback.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMP(3);
ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "adminHash" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "customerId" TEXT, ADD COLUMN IF NOT EXISTS "checkoutId" TEXT, ADD COLUMN IF NOT EXISTS "inventoryReserved" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "AdminSession" (
    "digest" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSession_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "Limit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Limit_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "emailKey" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CustomerSession" (
    "digest" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerSession_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CartActivity" (
    "productId" TEXT NOT NULL,
    "hour" TIMESTAMP(3) NOT NULL,
    "additions" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CartActivity_pkey" PRIMARY KEY ("productId","hour")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AdminSession_expiresAt_idx" ON "AdminSession"("expiresAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Limit_expiresAt_idx" ON "Limit"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Customer_emailKey_key" ON "Customer"("emailKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CustomerSession_expiresAt_idx" ON "CustomerSession"("expiresAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CustomerSession_customerId_idx" ON "CustomerSession"("customerId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CartActivity_updatedAt_idx" ON "CartActivity"("updatedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Product_publishedAt_idx" ON "Product"("publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Order_checkoutId_key" ON "Order"("checkoutId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Order_customerId_createdAt_idx" ON "Order"("customerId", "createdAt");

-- Restore category names left behind by older renames without changing products.
INSERT INTO "Category" ("id","name","updatedAt")
SELECT 'legacy-' || md5("category"), "category", CURRENT_TIMESTAMP FROM "Product"
WHERE "category" IS NOT NULL GROUP BY "category" ON CONFLICT ("name") DO NOTHING;

-- AddForeignKey
DO $constraint$ BEGIN
IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Product_category_fkey' AND conrelid = '"Product"'::regclass) THEN
ALTER TABLE "Product" ADD CONSTRAINT "Product_category_fkey" FOREIGN KEY ("category") REFERENCES "Category"("name") ON DELETE SET NULL ON UPDATE CASCADE;
END IF;
END $constraint$;

-- AddForeignKey
DO $constraint$ BEGIN
IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Order_customerId_fkey' AND conrelid = '"Order"'::regclass) THEN
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
END IF;
END $constraint$;

-- AddForeignKey
DO $constraint$ BEGIN
IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerSession_customerId_fkey' AND conrelid = '"CustomerSession"'::regclass) THEN
ALTER TABLE "CustomerSession" ADD CONSTRAINT "CustomerSession_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
END IF;
END $constraint$;

-- AddForeignKey
DO $constraint$ BEGIN
IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CartActivity_productId_fkey' AND conrelid = '"CartActivity"'::regclass) THEN
ALTER TABLE "CartActivity" ADD CONSTRAINT "CartActivity_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
END IF;
END $constraint$;
COMMIT;
