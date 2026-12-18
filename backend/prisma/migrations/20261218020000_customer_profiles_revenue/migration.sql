ALTER TABLE "CustomerAccount"
  ADD COLUMN "firstName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "lastName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "phone" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "StoreOrder" ADD COLUMN "paidAt" TIMESTAMP(3);
UPDATE "StoreOrder" SET "paidAt" = "updatedAt" WHERE "paid";
CREATE INDEX "StoreOrder_paidAt_idx" ON "StoreOrder"("paidAt");
DROP TABLE "StoreActivity";
