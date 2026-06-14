-- CreateTable
CREATE TABLE "company_asin_products" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "asinProductId" TEXT NOT NULL,
    "addedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_asin_products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "company_asin_products_companyId_asinProductId_key" ON "company_asin_products"("companyId", "asinProductId");

-- CreateIndex
CREATE INDEX "company_asin_products_companyId_idx" ON "company_asin_products"("companyId");

-- CreateIndex
CREATE INDEX "company_asin_products_asinProductId_idx" ON "company_asin_products"("asinProductId");

-- AddForeignKey
ALTER TABLE "company_asin_products" ADD CONSTRAINT "company_asin_products_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_asin_products" ADD CONSTRAINT "company_asin_products_asinProductId_fkey" FOREIGN KEY ("asinProductId") REFERENCES "asin_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: attach all existing ASIN cache rows to the sole test company.
INSERT INTO "company_asin_products" ("id", "companyId", "asinProductId", "addedByUserId", "createdAt")
SELECT
    gen_random_uuid()::text,
    c.id,
    ap.id,
    ap."createdByUserId",
    CURRENT_TIMESTAMP
FROM "asin_products" ap
CROSS JOIN LATERAL (
    SELECT id FROM "companies" ORDER BY "createdAt" ASC LIMIT 1
) c
ON CONFLICT ("companyId", "asinProductId") DO NOTHING;
