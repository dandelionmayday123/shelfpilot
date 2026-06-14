-- Add isBypassBilling flag to auth_users for whitelist bypass
ALTER TABLE "auth_users" ADD COLUMN "isBypassBilling" BOOLEAN NOT NULL DEFAULT false;

-- Make userPlanId nullable in usage_ledger to support bypass/credit mode entries
ALTER TABLE "usage_ledger" ALTER COLUMN "userPlanId" DROP NOT NULL;
