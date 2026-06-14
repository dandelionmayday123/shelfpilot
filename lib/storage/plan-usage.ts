import "server-only";

import { prisma } from "@/lib/db";
import type { PlanConfig } from "@/lib/plans.config";

const HOUR_MS = 60 * 60 * 1000;

/** Plan quota + hourly rate-limit snapshot sourced from Prisma. */
export async function getPlanUsageSnapshot(
  userId: string,
  _planConfig: PlanConfig,
): Promise<{ messagesInPeriod: number; requestsInRollingHour: number }> {
  const hourAgo = new Date(Date.now() - HOUR_MS);

  const [requestsInRollingHour, userPlan] = await Promise.all([
    prisma.usageLedger.count({
      where: {
        userId,
        status: "committed",
        committedAt: { gte: hourAgo },
      },
    }),
    prisma.userPlan.findFirst({
      where: {
        userId,
        status: "active",
        endsAt: { gt: new Date() },
      },
      orderBy: { endsAt: "desc" },
      select: { requestUsed: true },
    }),
  ]);

  return {
    messagesInPeriod: userPlan?.requestUsed ?? 0,
    requestsInRollingHour,
  };
}
