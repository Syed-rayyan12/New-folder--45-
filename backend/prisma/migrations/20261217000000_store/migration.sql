-- CreateEnum
CREATE TYPE "Collection" AS ENUM ('CUSTOM', 'DARK_SEED');

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "collection" "Collection" NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "garment" TEXT,
    "priceCents" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreOrder" (
    "id" TEXT NOT NULL,
    "checkoutId" TEXT NOT NULL,
    "collection" "Collection" NOT NULL,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "paid" BOOLEAN NOT NULL DEFAULT false,
    "tracking" TEXT NOT NULL DEFAULT '',
    "totalCents" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderLine" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "configuration" JSONB,

    CONSTRAINT "OrderLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreActivity" (
    "id" TEXT NOT NULL,
    "collection" "Collection" NOT NULL,
    "action" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE INDEX "Product_collection_published_idx" ON "Product"("collection", "published");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");

-- CreateIndex
CREATE INDEX "StoreOrder_collection_createdAt_idx" ON "StoreOrder"("collection", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StoreOrder_checkoutId_collection_key" ON "StoreOrder"("checkoutId", "collection");

-- CreateIndex
CREATE INDEX "StoreActivity_collection_createdAt_idx" ON "StoreActivity"("collection", "createdAt");

-- AddForeignKey
ALTER TABLE "StoreOrder" ADD CONSTRAINT "StoreOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "StoreOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "Product" ADD CONSTRAINT "stock_nonnegative" CHECK ("stock" >= 0);
INSERT INTO "Product" ("id","collection","sku","name","description","image","garment","priceCents","stock","updatedAt") VALUES
('bone-tee','DARK_SEED','DS-BONE-TEE','Heavyweight tee · Bone','240 gsm organic cotton with a tonal DHxWHY embroidery on the chest.','/images/rail/1485bf44725b18fcdba71bfae54d67d648ab3bff4b24215a042c0cc4c895a2e6.webp',NULL,4800,0,CURRENT_TIMESTAMP),
('cc-graphic','DARK_SEED','DS-CC-GRAPHIC','Graphic tee · CCgather','Black tee with the CCgather wordmark printed front and back.','/images/rail/d769f183472d0fd98a7aff2a643593748cd36ef9da1497d9bf6f0d87d1025a9b.webp',NULL,5200,0,CURRENT_TIMESTAMP),
('oxford-sky','DARK_SEED','DS-OXFORD-SKY','Oxford shirt · Sky','Pale sky oxford with a button-down collar and a tiny Maestiq embroidery.','/images/rail/470a7723cef068f81e8a4c09d1ab3f8630c61b734c2168b10f3858e45efbf31f.webp',NULL,7400,0,CURRENT_TIMESTAMP),
('cardigan-olive','DARK_SEED','DS-CARDIGAN-OLIVE','Knit cardigan · Olive','Chunky olive wool cardigan with wooden buttons and ribbed trims.','/images/rail/581b13c5ca241c653dc94d2c8048c92a60f022cfbaaf153261076d3a6655827e.webp',NULL,9600,0,CURRENT_TIMESTAMP),
('hoodie-heather','DARK_SEED','DS-HOODIE-HEATHER','Hoodie · Maestiq','Heather fleece hoodie with the Maestiq wordmark across the chest.','/images/rail/51750ba098dd622df46695bca781b3f0ec336a36b93b070e638cc04455def6d6.webp',NULL,8800,0,CURRENT_TIMESTAMP),
('sweat-lilac','DARK_SEED','DS-SWEAT-LILAC','Crewneck sweatshirt · Lilac','Muted lilac fleece crewneck with a raised DHxWHY puff print.','/images/rail/8e38660e2add9637c27846d9b8d620f2abb228a5a153ccfd7b1c808b6845e1f8.webp',NULL,7800,0,CURRENT_TIMESTAMP),
('polo-forest','DARK_SEED','DS-POLO-FOREST','Piqué polo · Forest','Forest piqué polo with a bone CCgather embroidery on the chest.','/images/rail/19fe43cb681195ae227e3164088d86a07a1b6e33cc54c6e35637374736a16894.webp',NULL,6200,0,CURRENT_TIMESTAMP),
('henley-brick','DARK_SEED','DS-HENLEY-BRICK','Henley · Brick','Dusty brick henley with a three-button placket, worn in from day one.','/images/rail/84aa4b0e21ed11fcbc083647a607b94ee3a6c21cb66c114cfb1dad0792c15499.webp',NULL,5600,0,CURRENT_TIMESTAMP),
('breton','DARK_SEED','DS-BRETON','Breton long sleeve','Classic ink-and-bone Breton stripe with a boat neck.','/images/rail/096002a95aba7de9c197de4cb5c78cbbe17c1677b19c547cc20c6dbef47a899c.webp',NULL,5800,0,CURRENT_TIMESTAMP),
('oversized-ochre','DARK_SEED','DS-OVERSIZED-OCHRE','Oversized tee · CCgather','Boxy ochre tee with a small chest mark and a large CCgather back print.','/images/rail/7208c811f54e123dd7b1a5c1c3926f43ca832f6c4c20c45de10671ffd544409d.webp',NULL,5200,0,CURRENT_TIMESTAMP),
('custom-hoodie','CUSTOM','CUSTOM-HOODIE','Personalised Hoodie','Custom colours and emblem','/images/hoodie-obj/hoodie.webp','Hoodies',8800,0,CURRENT_TIMESTAMP),
('custom-t-shirt','CUSTOM','CUSTOM-T-SHIRT','Personalised T-shirt','Custom colours and emblem','/images/t-shirt-obj/t-shirt.webp','T-shirts',4800,0,CURRENT_TIMESTAMP),
('custom-sweater','CUSTOM','CUSTOM-SWEATER','Personalised Sweater','Custom colours and emblem','/images/sweater-obj/sweater.webp','Sweatshirts',7800,0,CURRENT_TIMESTAMP);
