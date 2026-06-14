-- Add balance column to auth_users (mirrors users.json balance, authoritative for credits-enabled plans)
ALTER TABLE "auth_users" ADD COLUMN "balance" DOUBLE PRECISION NOT NULL DEFAULT 1.0;

-- Add requestUsed counter to user_plans (aggregated snapshot; source of truth for quota enforcement)
ALTER TABLE "user_plans" ADD COLUMN "requestUsed" INTEGER NOT NULL DEFAULT 0;

-- CreateTable: usage_ledger (immutable audit ledger; idempotency key enforced via unique index)
CREATE TABLE "usage_ledger" (
    "id"               TEXT NOT NULL,
    "userId"           TEXT NOT NULL,
    "userPlanId"       TEXT NOT NULL,
    "chatId"           TEXT,
    "messageId"        TEXT,
    "operationType"    TEXT NOT NULL,
    "idempotencyKey"   TEXT NOT NULL,
    "requestDelta"     INTEGER NOT NULL DEFAULT 1,
    "outputDelta"      INTEGER NOT NULL DEFAULT 0,
    "promptTokens"     INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "cost"             DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status"           TEXT NOT NULL DEFAULT 'pending',
    "failureReason"    TEXT,
    "metadata"         JSONB,
    "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "committedAt"      TIMESTAMP(3),

    CONSTRAINT "usage_ledger_pkey" PRIMARY KEY ("id")
);

-- Unique constraint on idempotencyKey — this is the primary guard against double-charging
CREATE UNIQUE INDEX "usage_ledger_idempotencyKey_key" ON "usage_ledger"("idempotencyKey");

-- Lookup indices
CREATE INDEX "usage_ledger_userId_idx"     ON "usage_ledger"("userId");
CREATE INDEX "usage_ledger_userPlanId_idx" ON "usage_ledger"("userPlanId");

-- Foreign keys
ALTER TABLE "usage_ledger" ADD CONSTRAINT "usage_ledger_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "auth_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "usage_ledger" ADD CONSTRAINT "usage_ledger_userPlanId_fkey"
    FOREIGN KEY ("userPlanId") REFERENCES "user_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
