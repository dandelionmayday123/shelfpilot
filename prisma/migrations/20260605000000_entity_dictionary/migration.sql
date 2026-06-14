-- CreateEnum
CREATE TYPE "EntityType" AS ENUM ('brand', 'ip');

-- CreateTable
CREATE TABLE "entity_dictionary" (
    "id" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "normalizedTerm" TEXT NOT NULL,
    "entityType" "EntityType" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "seenCount" INTEGER NOT NULL DEFAULT 1,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL DEFAULT 'search_terms',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entity_dictionary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "entity_dictionary_entityType_idx" ON "entity_dictionary"("entityType");

-- CreateIndex
CREATE UNIQUE INDEX "entity_dictionary_normalizedTerm_entityType_key" ON "entity_dictionary"("normalizedTerm", "entityType");
