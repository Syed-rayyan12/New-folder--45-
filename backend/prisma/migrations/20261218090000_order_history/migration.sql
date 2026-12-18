ALTER TABLE "OrderLine" ADD COLUMN "image" TEXT;
UPDATE "OrderLine" AS ol SET "image" = p."image" FROM "Product" AS p WHERE ol."productId" = p."id";
CREATE TYPE "OrderEventKind" AS ENUM ('PLACED', 'STATUS_CHANGED', 'PAYMENT_CHANGED', 'TRACKING_CHANGED', 'SNAPSHOT');
CREATE TABLE "OrderEvent" (
  "id" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "kind" "OrderEventKind" NOT NULL,
  "status" TEXT,
  "paid" BOOLEAN,
  "tracking" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "StoreOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");
INSERT INTO "OrderEvent" ("id", "orderId", "kind", "createdAt")
SELECT gen_random_uuid()::text, "id", 'PLACED', "createdAt" FROM "StoreOrder";
INSERT INTO "OrderEvent" ("id", "orderId", "kind", "status", "paid", "tracking", "createdAt")
SELECT gen_random_uuid()::text, "id", 'SNAPSHOT', "status", "paid", "tracking", "updatedAt" FROM "StoreOrder"
WHERE "updatedAt" > "createdAt" OR "status" <> 'Pending' OR "paid" OR "tracking" <> '';
