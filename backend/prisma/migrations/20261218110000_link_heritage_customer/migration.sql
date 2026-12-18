ALTER TABLE "Profile" ADD COLUMN "userId" UUID;
UPDATE "Profile" p SET "userId" = u.id FROM "User" u WHERE u.role = 'CUSTOMER' AND lower(p.email) = lower(u.email);
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Profile_userId_idx" ON "Profile"("userId");
UPDATE "JournalEvent" SET "title" = 'Heritage profile saved' WHERE "title" = 'Wishlist form submitted';
