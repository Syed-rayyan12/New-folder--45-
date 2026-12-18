BEGIN;
CREATE FUNCTION prvlg_reference(prefix TEXT, number BIGINT) RETURNS TEXT
LANGUAGE SQL IMMUTABLE STRICT AS $$
  SELECT prefix || '-' || lpad(number::text, GREATEST(3, length(number::text)), '0')
$$;
CREATE SEQUENCE prvlg_admin_ref_seq;
CREATE SEQUENCE prvlg_product_ref_seq;
ALTER TABLE "Product" ADD COLUMN "reference" TEXT;
WITH ranked AS (SELECT id, row_number() OVER (ORDER BY "createdAt", id) AS n FROM "Product")
UPDATE "Product" AS t SET "reference" = prvlg_reference('PRD', r.n) FROM ranked AS r WHERE t.id = r.id;
SELECT setval('prvlg_product_ref_seq', (SELECT count(*) + 1 FROM "Product"), false);
ALTER SEQUENCE prvlg_product_ref_seq OWNED BY "Product"."reference";
ALTER TABLE "Product" ALTER COLUMN "reference" SET DEFAULT prvlg_reference('PRD', nextval('prvlg_product_ref_seq'));
ALTER TABLE "Product" ALTER COLUMN "reference" SET NOT NULL;
CREATE UNIQUE INDEX "Product_reference_key" ON "Product"("reference");
CREATE SEQUENCE prvlg_order_ref_seq;
ALTER TABLE "StoreOrder" ADD COLUMN "reference" TEXT;
WITH ranked AS (SELECT id, row_number() OVER (ORDER BY "createdAt", id) AS n FROM "StoreOrder")
UPDATE "StoreOrder" AS t SET "reference" = prvlg_reference('ORD', r.n) FROM ranked AS r WHERE t.id = r.id;
SELECT setval('prvlg_order_ref_seq', (SELECT count(*) + 1 FROM "StoreOrder"), false);
ALTER SEQUENCE prvlg_order_ref_seq OWNED BY "StoreOrder"."reference";
ALTER TABLE "StoreOrder" ALTER COLUMN "reference" SET DEFAULT prvlg_reference('ORD', nextval('prvlg_order_ref_seq'));
ALTER TABLE "StoreOrder" ALTER COLUMN "reference" SET NOT NULL;
CREATE UNIQUE INDEX "StoreOrder_reference_key" ON "StoreOrder"("reference");
CREATE SEQUENCE prvlg_customer_ref_seq;
ALTER TABLE "User" ADD COLUMN "reference" TEXT;
WITH ranked AS (SELECT id, "role", row_number() OVER (PARTITION BY "role" ORDER BY "createdAt", id) AS n FROM "User")
UPDATE "User" AS u SET "reference" = prvlg_reference(CASE WHEN r."role" = 'ADMIN' THEN 'ADM' ELSE 'CUS' END, r.n) FROM ranked AS r WHERE u.id = r.id;
SELECT setval('prvlg_admin_ref_seq', (SELECT count(*) + 1 FROM "User" WHERE "role"='ADMIN'), false);
SELECT setval('prvlg_customer_ref_seq', (SELECT count(*) + 1 FROM "User" WHERE "role"='CUSTOMER'), false);
ALTER SEQUENCE prvlg_customer_ref_seq OWNED BY "User"."reference";
ALTER TABLE "User" ALTER COLUMN "reference" SET DEFAULT prvlg_reference('CUS', nextval('prvlg_customer_ref_seq'));
ALTER TABLE "User" ALTER COLUMN "reference" SET NOT NULL;
CREATE UNIQUE INDEX "User_reference_key" ON "User"("reference");
CREATE SEQUENCE prvlg_audience_ref_seq;
ALTER TABLE "Profile" ADD COLUMN "reference" TEXT;
WITH ranked AS (SELECT id, row_number() OVER (ORDER BY "createdAt", id) AS n FROM "Profile")
UPDATE "Profile" AS t SET "reference" = prvlg_reference('AUD', r.n) FROM ranked AS r WHERE t.id = r.id;
SELECT setval('prvlg_audience_ref_seq', (SELECT count(*) + 1 FROM "Profile"), false);
ALTER SEQUENCE prvlg_audience_ref_seq OWNED BY "Profile"."reference";
ALTER TABLE "Profile" ALTER COLUMN "reference" SET DEFAULT prvlg_reference('AUD', nextval('prvlg_audience_ref_seq'));
ALTER TABLE "Profile" ALTER COLUMN "reference" SET NOT NULL;
CREATE UNIQUE INDEX "Profile_reference_key" ON "Profile"("reference");
ALTER TABLE "User" ADD COLUMN "emblemCode" TEXT;
UPDATE "User" SET "emblemCode" = 'PRVLG-' || substring("reference" FROM 5) WHERE "role"='CUSTOMER' AND "emblemSeed" IS NOT NULL;
CREATE UNIQUE INDEX "User_emblemCode_key" ON "User"("emblemCode");
ALTER TABLE "Journey" ADD COLUMN "emblemSeed" INTEGER;
UPDATE "Journey" SET "emblemSeed" = ('x' || substring("mark" FROM 7))::bit(32)::integer WHERE "mark" ~ '^PRVLG-[0-9A-Fa-f]{8}$';
UPDATE "Journey" AS j SET "mark" = COALESCE(u."emblemCode", 'PRVLG-' || p."reference")
FROM "Profile" p LEFT JOIN "User" u ON lower(u.email) = lower(p.email) AND u.role='CUSTOMER'
WHERE j.id = p.id AND j."mark" IS NOT NULL;
UPDATE "Profile" SET "overrides" = "overrides" - 'stage' WHERE jsonb_typeof("overrides") = 'object';
COMMIT;
