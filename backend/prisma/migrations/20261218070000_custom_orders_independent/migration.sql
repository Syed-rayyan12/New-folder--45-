ALTER TABLE "OrderLine" ALTER COLUMN "productId" DROP NOT NULL;
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_product_or_configuration_check" CHECK ("productId" IS NOT NULL OR ("configuration" IS NOT NULL AND NOT "stockReserved"));
