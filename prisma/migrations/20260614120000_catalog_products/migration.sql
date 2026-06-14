-- AlterTable
ALTER TABLE "app_chats" ADD COLUMN "productId" TEXT;

-- AlterTable
ALTER TABLE "listing_jobs" ADD COLUMN "productId" TEXT;

-- AlterTable
ALTER TABLE "image_plan_jobs" ADD COLUMN "productId" TEXT;

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "marketplace" TEXT NOT NULL DEFAULT 'US',
    "rawDescription" TEXT,
    "sellingPointsJson" JSONB NOT NULL DEFAULT '[]',
    "attributesJson" JSONB NOT NULL DEFAULT '{}',
    "targetAudience" TEXT,
    "useCasesJson" JSONB NOT NULL DEFAULT '[]',
    "extractionMeta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_competitors" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "asinProductId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_competitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_assets" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'uploaded',
    "name" TEXT,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "products_userId_updatedAt_idx" ON "products"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "products_companyId_idx" ON "products"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "product_competitors_productId_asinProductId_key" ON "product_competitors"("productId", "asinProductId");

-- CreateIndex
CREATE INDEX "product_competitors_productId_idx" ON "product_competitors"("productId");

-- CreateIndex
CREATE INDEX "product_competitors_asinProductId_idx" ON "product_competitors"("asinProductId");

-- CreateIndex
CREATE INDEX "product_assets_productId_idx" ON "product_assets"("productId");

-- CreateIndex
CREATE INDEX "product_assets_productId_createdAt_idx" ON "product_assets"("productId", "createdAt");

-- CreateIndex
CREATE INDEX "app_chats_productId_idx" ON "app_chats"("productId");

-- CreateIndex
CREATE INDEX "listing_jobs_productId_idx" ON "listing_jobs"("productId");

-- CreateIndex
CREATE INDEX "image_plan_jobs_productId_idx" ON "image_plan_jobs"("productId");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_competitors" ADD CONSTRAINT "product_competitors_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_competitors" ADD CONSTRAINT "product_competitors_asinProductId_fkey" FOREIGN KEY ("asinProductId") REFERENCES "asin_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_assets" ADD CONSTRAINT "product_assets_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_chats" ADD CONSTRAINT "app_chats_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_jobs" ADD CONSTRAINT "listing_jobs_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_plan_jobs" ADD CONSTRAINT "image_plan_jobs_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
