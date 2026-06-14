-- CreateEnum
CREATE TYPE "CompanyRole" AS ENUM ('owner', 'admin', 'member');

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- AlterTable: enterprise binding on users
ALTER TABLE "auth_users" ADD COLUMN "companyId" TEXT;
ALTER TABLE "auth_users" ADD COLUMN "companyRole" "CompanyRole" NOT NULL DEFAULT 'member';

-- AlterTable: company billing linkage on usage ledger
ALTER TABLE "usage_ledger" ADD COLUMN "companyId" TEXT;

-- CreateIndex
CREATE INDEX "auth_users_companyId_idx" ON "auth_users"("companyId");

-- CreateIndex
CREATE INDEX "usage_ledger_companyId_idx" ON "usage_ledger"("companyId");

-- AddForeignKey
ALTER TABLE "auth_users" ADD CONSTRAINT "auth_users_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_ledger" ADD CONSTRAINT "usage_ledger_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
