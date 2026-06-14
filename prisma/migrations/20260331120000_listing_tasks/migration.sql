-- CreateTable
CREATE TABLE "listing_tasks" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "productInfo" TEXT NOT NULL,
    "keywords" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "result" JSONB,
    "history" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listing_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "listing_tasks_userId_updatedAt_idx" ON "listing_tasks"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "listing_tasks" ADD CONSTRAINT "listing_tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
