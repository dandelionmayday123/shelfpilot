-- Listing Lab MVP tables

CREATE TABLE "listing_projects" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mainKeyword" TEXT NOT NULL DEFAULT '',
    "subKeywordsJson" JSONB NOT NULL DEFAULT '[]',
    "featuresJson" JSONB NOT NULL DEFAULT '[]',
    "marketplace" TEXT NOT NULL DEFAULT 'US',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "listing_candidate_asins" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "asin" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "price" TEXT NOT NULL DEFAULT '',
    "imageUrl" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'manual',
    "isSelected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_candidate_asins_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "listing_keywords" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "appearCount" INTEGER NOT NULL DEFAULT 1,
    "avgTrafficShare" DOUBLE PRECISION,
    "maxTrafficShare" DOUBLE PRECISION,
    "avgAbaRank" DOUBLE PRECISION,
    "relevanceRatio" DOUBLE PRECISION,
    "isSelected" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_keywords_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "listing_reference_asins" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "asin" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "bulletsJson" JSONB NOT NULL DEFAULT '[]',
    "sourceKeyword" TEXT NOT NULL DEFAULT '',
    "isSelected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_reference_asins_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "listing_generations" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "titleOptionsJson" JSONB NOT NULL,
    "bulletsJson" JSONB NOT NULL,
    "promptSnapshotJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_generations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "listing_projects_userId_idx" ON "listing_projects"("userId");
CREATE INDEX "listing_candidate_asins_projectId_idx" ON "listing_candidate_asins"("projectId");
CREATE INDEX "listing_keywords_projectId_idx" ON "listing_keywords"("projectId");
CREATE INDEX "listing_reference_asins_projectId_idx" ON "listing_reference_asins"("projectId");
CREATE INDEX "listing_generations_projectId_idx" ON "listing_generations"("projectId");

ALTER TABLE "listing_projects" ADD CONSTRAINT "listing_projects_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "listing_candidate_asins" ADD CONSTRAINT "listing_candidate_asins_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "listing_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "listing_keywords" ADD CONSTRAINT "listing_keywords_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "listing_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "listing_reference_asins" ADD CONSTRAINT "listing_reference_asins_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "listing_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "listing_generations" ADD CONSTRAINT "listing_generations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "listing_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
