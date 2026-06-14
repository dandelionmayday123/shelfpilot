import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { BillingMode } from "./entitlement";

// ─── Types ───────────────────────────────────────────────────────────────────

export type OperationType =
  | "chat_request"
  | "chat_continue"
  | "image_generate"
  | "image_plan_generation";

export interface CreatePendingUsageInput {
  userId: string;
  /** null for bypass/credit mode (no active subscription plan) */
  userPlanId: string | null;
  operationType: OperationType;
  idempotencyKey: string;
  chatId?: string;
  messageId?: string;
  metadata?: Record<string, unknown>;
}

export interface CommitUsageInput {
  ledgerId: string;
  /** null for bypass/credit mode */
  userPlanId: string | null;
  billingMode: BillingMode;
  messageLimit: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
  outputDelta: number;
  /** Credit mode only: final charge in CNY to deduct from the credit pool. */
  creditChargeCny?: number;
  /**
   * Credit mode only: which pool to deduct from.
   *  - "company" → companies.balance (enterprise shared pool)
   *  - "user"    → auth_users.balance (individual) [default]
   */
  creditTarget?: "user" | "company";
  /** Required when creditTarget === "company": the company to bill. */
  companyId?: string | null;
}

export interface CommitUsageResult {
  committed: boolean;
  /** True when the hard quota check in the conditional UPDATE rejected the commit. */
  quotaExceededAtCommit: boolean;
}

// ─── Errors ──────────────────────────────────────────────────────────────────

/**
 * Thrown by createPendingUsage when an identical idempotency key already has a
 * committed (or in-flight pending) ledger entry.  Callers should return the
 * cached result instead of re-processing.
 */
export class DuplicateRequestError extends Error {
  constructor(
    public readonly ledgerId: string,
    public readonly status: "committed" | "pending",
  ) {
    super("Duplicate request: idempotency key already processed.");
    this.name = "DuplicateRequestError";
  }
}

// ─── Phase 1: create pending entry ───────────────────────────────────────────

/**
 * Atomically reserves a usage slot by inserting a PENDING ledger entry.
 * userPlanId may be null for bypass/credit mode users.
 *
 * Idempotency rules:
 *  - committed → DuplicateRequestError (return cached result)
 *  - pending   → DuplicateRequestError (concurrent duplicate in-flight)
 *  - failed    → upsert to pending (allow safe retry)
 *  - absent    → insert new pending entry
 */
export async function createPendingUsage(
  input: CreatePendingUsageInput,
): Promise<{ ledgerId: string }> {
  try {
    const ledger = await prisma.usageLedger.create({
      data: {
        userId: input.userId,
        userPlanId: input.userPlanId ?? null,
        operationType: input.operationType,
        idempotencyKey: input.idempotencyKey,
        chatId: input.chatId,
        messageId: input.messageId,
        status: "pending",
        metadata: (input.metadata as Prisma.InputJsonValue) ?? {},
      },
    });
    return { ledgerId: ledger.id };
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      const existing = await prisma.usageLedger.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });

      if (existing?.status === "committed") {
        throw new DuplicateRequestError(existing.id, "committed");
      }

      if (existing?.status === "pending") {
        throw new DuplicateRequestError(existing.id, "pending");
      }

      // status === "failed" → overwrite to pending, allow retry
      if (existing) {
        await prisma.usageLedger.update({
          where: { id: existing.id },
          data: {
            status: "pending",
            failureReason: null,
            chatId: input.chatId,
            messageId: input.messageId,
            metadata: (input.metadata as Prisma.InputJsonValue) ?? {},
          },
        });
        return { ledgerId: existing.id };
      }
    }
    throw err;
  }
}

// ─── Phase 3: commit usage ────────────────────────────────────────────────────

/**
 * Commits a pending ledger entry.  Behavior differs by billingMode:
 *
 * bypass – mark committed; no quota update; no balance deduction.
 * credit – mark committed; no quota update; deduct creditChargeCny from User.balance.
 * quota  – atomic conditional UPDATE on user_plans quota + balance deduction if cost > 0.
 */
export async function commitUsage(
  input: CommitUsageInput,
): Promise<CommitUsageResult> {
  const ledgerData = {
    status: "committed",
    committedAt: new Date(),
    promptTokens: input.promptTokens,
    completionTokens: input.completionTokens,
    cost: input.cost,
    outputDelta: input.outputDelta,
  };

  // ── Bypass: just commit, no deductions ────────────────────────────────────
  if (input.billingMode === "bypass") {
    await prisma.usageLedger.update({
      where: { id: input.ledgerId },
      data: ledgerData,
    });
    return { committed: true, quotaExceededAtCommit: false };
  }

  // ── Credit: commit + deduct CNY balance ──────────────────────────────────
  if (input.billingMode === "credit") {
    const charge = input.creditChargeCny ?? 0;
    const billCompany =
      input.creditTarget === "company" && !!input.companyId;

    await prisma.$transaction(async (tx) => {
      await tx.usageLedger.update({
        where: { id: input.ledgerId },
        data: {
          ...ledgerData,
          // Persist the actual CNY charge so per-user / per-company spend is
          // queryable from the ledger (credit mode previously stored cost=0).
          cost: charge,
          companyId: billCompany ? input.companyId : null,
        },
      });

      if (charge > 0) {
        if (billCompany) {
          const deducted: number = await tx.$executeRaw`
            UPDATE "companies"
            SET "balance" = GREATEST(0, "balance" - ${charge})
            WHERE "id" = ${input.companyId}
          `;
          if (deducted === 0) {
            console.error(
              `[commitUsage/credit] company balance update matched 0 rows for company ${input.companyId} (ledger ${input.ledgerId})`,
            );
          }
        } else {
          const deducted: number = await tx.$executeRaw`
            UPDATE "auth_users"
            SET "balance" = GREATEST(0, "balance" - ${charge})
            WHERE "id" = (
              SELECT "userId" FROM "usage_ledger" WHERE "id" = ${input.ledgerId}
            )
          `;
          if (deducted === 0) {
            console.error(
              `[commitUsage/credit] balance update matched 0 rows for ledger ${input.ledgerId}`,
            );
          }
        }
      }
    });
    return { committed: true, quotaExceededAtCommit: false };
  }

  // ── Quota: hard quota enforcement via conditional UPDATE ──────────────────
  try {
    await prisma.$transaction(async (tx) => {
      const rowsUpdated: number = await tx.$executeRaw`
        UPDATE "user_plans"
        SET "requestUsed" = "requestUsed" + 1
        WHERE "id" = ${input.userPlanId}
          AND "requestUsed" < ${input.messageLimit}
      `;

      if (rowsUpdated === 0) {
        throw new Error("__QUOTA_EXCEEDED_AT_COMMIT__");
      }

      await tx.usageLedger.update({
        where: { id: input.ledgerId },
        data: ledgerData,
      });

      if (input.cost > 0) {
        const balanceRows: number = await tx.$executeRaw`
          UPDATE "auth_users"
          SET "balance" = GREATEST(0, "balance" - ${input.cost})
          WHERE "id" = (
            SELECT "userId" FROM "usage_ledger" WHERE "id" = ${input.ledgerId}
          )
        `;
        if (balanceRows === 0) {
          console.error(
            `[commitUsage] balance update matched 0 rows for ledger ${input.ledgerId}`,
          );
        }
      }
    });

    return { committed: true, quotaExceededAtCommit: false };
  } catch (err) {
    if (err instanceof Error && err.message === "__QUOTA_EXCEEDED_AT_COMMIT__") {
      await prisma.usageLedger
        .update({
          where: { id: input.ledgerId },
          data: { status: "failed", failureReason: "quota_exceeded_at_commit" },
        })
        .catch((e) =>
          console.error(`[commitUsage] failed to mark ledger as failed: ${e}`),
        );
      return { committed: false, quotaExceededAtCommit: true };
    }
    throw err;
  }
}

// ─── Failure path ─────────────────────────────────────────────────────────────

/**
 * Marks a pending ledger entry as failed.  Call this whenever the provider
 * call or message persist step fails so there is no dangling PENDING entry.
 *
 * This never increments requestUsed — so the user is not charged.
 */
export async function failUsage(
  ledgerId: string,
  reason: string,
): Promise<void> {
  await prisma.usageLedger
    .update({
      where: { id: ledgerId },
      data: { status: "failed", failureReason: reason },
    })
    .catch((e) =>
      console.error(`[failUsage] could not mark ledger ${ledgerId} failed: ${e}`),
    );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isUniqueConstraintError(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}
