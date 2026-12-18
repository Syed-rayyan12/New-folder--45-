BEGIN;
CREATE TYPE "AccountStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ADD COLUMN "status" "AccountStatus" NOT NULL DEFAULT 'PENDING';
UPDATE "User" SET "status" = CASE
  WHEN NOT "active" THEN 'REJECTED'::"AccountStatus"
  WHEN "approvedAt" IS NOT NULL THEN 'APPROVED'::"AccountStatus"
  ELSE 'PENDING'::"AccountStatus"
END;
ALTER TABLE "User" DROP COLUMN "active", DROP COLUMN "approvedAt";
CREATE INDEX "User_status_createdAt_idx" ON "User"("status", "createdAt");

ALTER TABLE "StoreOrder" DROP CONSTRAINT "StoreOrder_accountId_fkey";
ALTER TABLE "CustomerSession" DROP CONSTRAINT "CustomerSession_accountId_fkey";
ALTER TABLE "User" ALTER COLUMN "id" TYPE UUID USING "id"::UUID;
ALTER TABLE "StoreOrder" ALTER COLUMN "accountId" TYPE UUID USING "accountId"::UUID;
ALTER TABLE "StoreOrder" ADD CONSTRAINT "StoreOrder_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "Session" (
  "id" UUID PRIMARY KEY,
  "userId" UUID NOT NULL,
  "tokenHash" CHAR(64) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "Session" ("id", "userId", "tokenHash", "expiresAt")
SELECT gen_random_uuid(), "accountId"::UUID, "hash", "expiresAt" FROM "CustomerSession";
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
DROP TABLE "CustomerSession";
COMMIT;
