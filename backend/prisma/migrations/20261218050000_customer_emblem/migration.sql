ALTER TABLE "User" ADD COLUMN "emblemSeed" INTEGER;
ALTER TABLE "User" ADD CONSTRAINT "User_emblemSeed_check" CHECK ("emblemSeed" BETWEEN 1 AND 30);
