import { auth } from "@/app/(auth)/auth";
import { prisma } from "@/lib/db";
import { getUserAccessState, planCodeToConfigId } from "@/lib/plan";
import { getPlanUsageSnapshot } from "@/lib/storage/plan-usage";
import { getPlanConfig } from "@/lib/plans.config";

export interface AccountSummary {
  planName: string;
  planId: string;
  status: "active" | "expired" | "none";
  expiresAt: string | null;
  remainingQuota: number | null;
  totalQuota: number | null;
  quotaUnit: "daily" | "monthly";
  upgradeHref: string;
  isBypassBilling: boolean;
  /** Enterprise membership (null for individual accounts). */
  company: {
    id: string;
    name: string;
    role: "owner" | "admin" | "member";
    /** Remaining shared credit pool (CNY). */
    sharedCredits: number;
  } | null;
  /** This member's lifetime spend (CNY) drawn from the shared pool. */
  personalUsage: number | null;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  const userId = session.user.id;

  // Check bypass flag + company linkage first
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      isBypassBilling: true,
      companyId: true,
      companyRole: true,
      company: { select: { id: true, name: true, balance: true } },
    },
  });

  // Enterprise membership block (shared) + this member's lifetime spend.
  let company: AccountSummary["company"] = null;
  let personalUsage: number | null = null;
  if (dbUser?.companyId && dbUser.company) {
    const spend = await prisma.usageLedger.aggregate({
      where: { userId, companyId: dbUser.companyId, status: "committed" },
      _sum: { cost: true },
    });
    personalUsage = spend._sum.cost ?? 0;
    company = {
      id: dbUser.company.id,
      name: dbUser.company.name,
      role: dbUser.companyRole,
      sharedCredits: dbUser.company.balance,
    };
  }

  if (dbUser?.isBypassBilling) {
    const summary: AccountSummary = {
      planName: "Bypass",
      planId: "bypass",
      status: "active",
      expiresAt: null,
      remainingQuota: null,
      totalQuota: null,
      quotaUnit: "monthly",
      upgradeHref: "/pricing",
      isBypassBilling: true,
      company,
      personalUsage,
    };
    return Response.json(summary);
  }

  const accessState = await getUserAccessState(userId);
  const planId = accessState.planCode
    ? planCodeToConfigId(accessState.planCode)
    : "trial";
  const config = getPlanConfig(planId);

  let remainingQuota: number | null = null;
  let totalQuota: number | null = null;
  try {
    const snapshot = await getPlanUsageSnapshot(userId, config);
    totalQuota = config.messageLimit;
    remainingQuota = Math.max(0, config.messageLimit - snapshot.messagesInPeriod);
  } catch {
    // quota unavailable – UI will show fallback
  }

  const status: AccountSummary["status"] = accessState.hasActivePlan
    ? "active"
    : accessState.loggedIn
      ? "expired"
      : "none";

  const summary: AccountSummary = {
    planName: config.name,
    planId,
    status,
    expiresAt: accessState.expiresAt?.toISOString() ?? null,
    remainingQuota,
    totalQuota,
    quotaUnit: config.messageLimitPeriod,
    upgradeHref: "/pricing",
    isBypassBilling: false,
    company,
    personalUsage,
  };

  return Response.json(summary);
}
