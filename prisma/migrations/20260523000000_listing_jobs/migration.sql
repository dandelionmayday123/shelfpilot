-- CreateTable
CREATE TABLE "listing_jobs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "marketplace" TEXT NOT NULL DEFAULT 'US',
    "productInfo" TEXT NOT NULL DEFAULT '',
    "keywords" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT 'draft',
    "stageData" JSONB NOT NULL DEFAULT '{}',
    "auditLog" JSONB NOT NULL DEFAULT '[]',
    "reviewNotes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "listing_jobs_userId_updatedAt_idx" ON "listing_jobs"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "listing_jobs_userId_state_idx" ON "listing_jobs"("userId", "state");

-- AddForeignKey
ALTER TABLE "listing_jobs" ADD CONSTRAINT "listing_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
