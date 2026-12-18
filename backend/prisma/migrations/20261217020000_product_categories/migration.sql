ALTER TABLE "Product"
  ADD COLUMN "categories" TEXT[] NOT NULL DEFAULT ARRAY['Men','Women'],
  ADD COLUMN "madeToOrder" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "product_categories_valid" CHECK (cardinality("categories") > 0 AND "categories" <@ ARRAY['Men','Women','Children']),
  ADD CONSTRAINT "custom_made_to_order" CHECK (NOT "madeToOrder" OR "collection" = 'CUSTOM');

UPDATE "Product" SET "categories" = ARRAY['Men','Women','Children'] WHERE "collection" = 'CUSTOM';
UPDATE "Product" SET "categories" = ARRAY['Men'] WHERE "id" IN ('oxford-sky','hoodie-heather');
UPDATE "Product" SET "categories" = ARRAY['Women'] WHERE "id" IN ('sweat-lilac','cardigan-olive');
ALTER TABLE "Product" ALTER COLUMN "categories" DROP DEFAULT;

ALTER TABLE "OrderLine"
  ADD COLUMN "stockReserved" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "categories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
UPDATE "OrderLine" SET "categories" = ARRAY["configuration"->>'audience']
  WHERE "configuration"->>'audience' IN ('Men','Women','Children');
ALTER TABLE "OrderLine" ALTER COLUMN "categories" DROP DEFAULT;
