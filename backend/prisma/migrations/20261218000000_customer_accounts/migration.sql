CREATE TABLE "CustomerAccount" (
  "id" TEXT PRIMARY KEY, "email" TEXT NOT NULL UNIQUE, "passwordHash" TEXT NOT NULL
);
CREATE TABLE "CustomerSession" (
  "hash" TEXT PRIMARY KEY, "accountId" TEXT NOT NULL REFERENCES "CustomerAccount"("id") ON DELETE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "CustomerSession_expiresAt_idx" ON "CustomerSession"("expiresAt");
CREATE TABLE "CustomerAuthLimit" ("key" TEXT PRIMARY KEY, "attempts" INTEGER NOT NULL DEFAULT 1);
ALTER TABLE "StoreOrder" ADD COLUMN "accountId" TEXT REFERENCES "CustomerAccount"("id") ON DELETE SET NULL;
CREATE INDEX "StoreOrder_accountId_createdAt_idx" ON "StoreOrder"("accountId", "createdAt");
CREATE TABLE "CountryEmblem" ("code" TEXT PRIMARY KEY, "seed" INTEGER NOT NULL REFERENCES "EmblemDesign"("seed"));
ALTER TABLE "Product" ADD COLUMN "previewOnly" BOOLEAN NOT NULL DEFAULT false;
