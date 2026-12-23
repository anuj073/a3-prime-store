BEGIN;
-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "minimumQuantity" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "AdminSession" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushKey" (
    "id" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "privateKey" TEXT NOT NULL,

    CONSTRAINT "PushKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushDevice" (
    "endpoint" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "products" BOOLEAN NOT NULL DEFAULT false,
    "adminId" TEXT,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("endpoint")
);

-- CreateIndex
CREATE INDEX "AdminSession_expiresAt_idx" ON "AdminSession"("expiresAt");

-- CreateIndex
CREATE INDEX "PushDevice_adminId_idx" ON "PushDevice"("adminId");

-- CreateIndex
CREATE INDEX "Product_position_idx" ON "Product"("position");

-- AddForeignKey
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "AdminSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Keep the existing newest-first order when assigning initial positions.
WITH ranked AS (
  SELECT id, row_number() OVER (ORDER BY "createdAt" DESC, id ASC) AS n FROM "Product"
)
UPDATE "Product" p SET "position" = ranked.n FROM ranked WHERE p.id = ranked.id;
-- Keep session and subscription data private on databases with public API roles.
ALTER TABLE "AdminSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PushDevice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PushKey" ENABLE ROW LEVEL SECURITY;
COMMIT;
