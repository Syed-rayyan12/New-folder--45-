-- AlterTable
ALTER TABLE "Journey" ADD COLUMN     "assignedAt" TIMESTAMP(3),
ADD COLUMN     "finalSeed" INTEGER;

-- AlterTable
ALTER TABLE "OrderLine" ADD COLUMN     "journeyId" UUID,
ADD COLUMN     "printSeed" INTEGER;

-- CreateTable
CREATE TABLE "EmblemSet" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmblemSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmblemDesign" (
    "seed" INTEGER NOT NULL,
    "setId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "EmblemDesign_pkey" PRIMARY KEY ("seed")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmblemSet_name_key" ON "EmblemSet"("name");

-- CreateIndex
CREATE UNIQUE INDEX "EmblemDesign_setId_position_key" ON "EmblemDesign"("setId", "position");

-- CreateIndex
CREATE INDEX "OrderLine_journeyId_idx" ON "OrderLine"("journeyId");

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_finalSeed_fkey" FOREIGN KEY ("finalSeed") REFERENCES "EmblemDesign"("seed") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmblemDesign" ADD CONSTRAINT "EmblemDesign_setId_fkey" FOREIGN KEY ("setId") REFERENCES "EmblemSet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "Journey"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "EmblemSet" ("name","origin","destination") VALUES ('Origin Collection','','');
INSERT INTO "EmblemDesign" ("seed","setId","position")
SELECT n, s.id, n FROM "EmblemSet" s CROSS JOIN generate_series(1,30) n WHERE s.name='Origin Collection';
