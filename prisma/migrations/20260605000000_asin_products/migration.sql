-- CreateTable
CREATE TABLE "asin_products" (
    "id" TEXT NOT NULL,
    "asin" TEXT NOT NULL,
    "amazonDomain" TEXT NOT NULL,
    "marketplace" TEXT,
    "title" TEXT NOT NULL DEFAULT '',
    "brand" TEXT,
    "price" TEXT,
    "mainImage" TEXT,
    "rating" DOUBLE PRECISION,
    "ratingsTotal" INTEGER,
    "featureBulletsJson" JSONB NOT NULL DEFAULT '[]',
    "description" TEXT,
    "link" TEXT,
    "rawJson" JSONB NOT NULL,
    "creditsUsed" INTEGER,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asin_products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "asin_products_asin_amazonDomain_key" ON "asin_products"("asin", "amazonDomain");

-- CreateIndex
CREATE INDEX "asin_products_asin_idx" ON "asin_products"("asin");

-- CreateIndex
CREATE INDEX "asin_products_createdByUserId_idx" ON "asin_products"("createdByUserId");
