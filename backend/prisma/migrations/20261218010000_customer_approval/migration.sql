ALTER TABLE "CustomerAccount"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "approvedAt" TIMESTAMP(3);
CREATE INDEX "CustomerAccount_approvedAt_createdAt_idx" ON "CustomerAccount"("approvedAt", "createdAt");
UPDATE "CustomerSession" SET "expiresAt" = CURRENT_TIMESTAMP WHERE "expiresAt" > CURRENT_TIMESTAMP;
