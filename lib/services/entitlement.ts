import "server-only";

import { prisma } from "@/lib/db";
import { planCodeToConfigId } from "@/lib/plan";
import { getPlanConfig } from "@/lib/plans.config";

// ─── Error types ────────────────────────────────────────────────────────────

export type BillingErrorCode =
  | "UNAUTHENTICATED"
  | "PLAN_REQUIRED"
  | "PLAN_EXPIRED"
  | "QUOTA_EXCEEDED"
  | "INSUFFICIENT_BALANCE"
  | "DUPLICATE_REQUEST"
  | "PROVIDER_FAILED"
  | "MESSAGE_PERSIST_FAILED"
  | "INTERNAL_ERROR";

export class BillingError extends Error {
  constructor(
    public readonly code: BillingErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BillingError";
  }
}

// ─── Billing modes ───────────────────────────────────────────────────────────

/**
 * bypass – isBypassBilling=true: no quota, no balance deduction, all models.
 * credit  – no active plan but balance > 0: all models, billed by actual cost × markup.
 * quota   – active trial/basic/pro subscription: existing quota/model logic.
 */
export type BillingMode = "bypass" | "credit" | "quota";

// ─── Entitlement result ──────────────────────────────────────────────────────

export interface EntitlementResult {
  billingMode: BillingMode;
  userPlanId: string;
  /** Normalized config ID used for planConfig lookups */
  planId: string;
  planCode: string;
  creditsEnabled: boolean;
  messageLimit: number;
  requestUsed: number;
  /** Credit mode only: current DB balance (CNY) for pre-flight sufficiency check */
  creditBalanceCny?: number;
  /**
   * Credit mode only: where the charge is deducted from.
   *  - "company" → enterprise shared pool (Company.balance)
   *  - "user"    → individual balance (User.balance)
   */
  creditTarget?: "user" | "company";
  /** Set when creditTarget === "company": the company whose pool is billed. */
  companyId?: string | null;
}

/**
 * Phase 1 soft-check: determines billing mode and verifies the user may proceed.
 *
 * Priority order:
 *   1. isBypassBilling=true  → bypass (skip all billing)
 *   2. Active plan exists    → quota mode (existing logic unchanged)
 *   3. balance > 0           → credit mode (billed per actual cost × 1.3)
 *   4. Otherwise             → PLAN_REQUIRED error
 *
 * Hard quota enforcement for quota-mode users still happens atomically in commitUsage().
 * Throws BillingError on any denial.
 */
export async function checkEntitlementOrThrow(
  userId: string,
): Promise<EntitlementResult> {
  const now = new Date();

  // Load user once for bypass flag + balance + company linkage
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      isBypassBilling: true,
      balance: true,
      companyId: true,
      companyCreditLimit: true,
      company: { select: { id: true, balance: true } },
    },
  });

  // ── Bypass mode ─────────────────────────────────────────────────────────
  if (dbUser?.isBypassBilling) {
    return {
      billingMode: "bypass",
      userPlanId: "",
      planId: "pro",
      planCode: "bypass",
      creditsEnabled: false,
      messageLimit: Number.MAX_SAFE_INTEGER,
      requestUsed: 0,
    };
  }

  // ── Enterprise shared-pool credit mode ────────────────────────────────────
  // Members of a company bill exclusively against the shared pool. They never
  // fall back to an individual balance or plan quota.
  if (dbUser?.companyId) {
    const companyBalance = dbUser.company?.balance ?? 0;
    if (companyBalance <= 0) {
      throw new BillingError(
        "INSUFFICIENT_BALANCE",
        "Company shared credits exhausted. Please contact your administrator.",
      );
    }

    // Per-member spend cap: when set, this member may only consume up to
    // `companyCreditLimit` (CNY) cumulatively from the shared pool.
    if (dbUser.companyCreditLimit != null) {
      const spent = await prisma.usageLedger.aggregate({
        where: { userId, companyId: dbUser.companyId, status: "committed" },
        _sum: { cost: true },
      });
      const used = spent._sum.cost ?? 0;
      if (used >= dbUser.companyCreditLimit) {
        throw new BillingError(
          "INSUFFICIENT_BALANCE",
          "Your allocated company quota is exhausted. Please contact your administrator.",
        );
      }
    }
    return {
      billingMode: "credit",
      userPlanId: "",
      planId: "pro", // use pro config for input/output limits
      planCode: "company_shared",
      creditsEnabled: true,
      messageLimit: Number.MAX_SAFE_INTEGER,
      requestUsed: 0,
      creditBalanceCny: companyBalance,
      creditTarget: "company",
      companyId: dbUser.companyId,
    };
  }

  // ── Quota mode ──────────────────────────────────────────────────────────
  const userPlan = await prisma.userPlan.findFirst({
    where: {
      userId,
      status: "active",
      endsAt: { gt: now },
    },
    orderBy: { endsAt: "desc" },
    include: { plan: true },
  });

  if (userPlan) {
    const planId = planCodeToConfigId(userPlan.plan.code);
    const planConfig = getPlanConfig(planId);

    if (userPlan.requestUsed >= planConfig.messageLimit) {
      throw new BillingError(
        "QUOTA_EXCEEDED",
        `Message limit reached (${userPlan.requestUsed}/${planConfig.messageLimit}).`,
      );
    }

    if (planConfig.creditsEnabled) {
      if (!dbUser || (dbUser.balance ?? 0) <= 0) {
        throw new BillingError(
          "INSUFFICIENT_BALANCE",
          "Insufficient balance. Please top up your account.",
        );
      }
    }

    return {
      billingMode: "quota",
      userPlanId: userPlan.id,
      planId,
      planCode: userPlan.plan.code,
      creditsEnabled: planConfig.creditsEnabled,
      messageLimit: planConfig.messageLimit,
      requestUsed: userPlan.requestUsed,
    };
  }

  // ── Personal credit mode ──────────────────────────────────────────────────
  if (dbUser && dbUser.balance > 0) {
    return {
      billingMode: "credit",
      userPlanId: "",
      planId: "pro", // use pro config for input/output limits
      planCode: "credit_500",
      creditsEnabled: true,
      messageLimit: Number.MAX_SAFE_INTEGER,
      requestUsed: 0,
      creditBalanceCny: dbUser.balance,
      creditTarget: "user",
    };
  }

  throw new BillingError(
    "PLAN_REQUIRED",
    "No active plan found. Please subscribe to continue.",
  );
}
