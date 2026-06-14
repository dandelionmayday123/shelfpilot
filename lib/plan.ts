import "server-only";

import { prisma } from "@/lib/db";

const TRIAL_PLAN_CODE = "trial_1d";

/** Map DB plan code to plans.config PlanId */
export function planCodeToConfigId(code: string): string {
  if (code === "trial_1d") return "trial";
  if (code === "basic") return "basic";
  if (code === "pro") return "pro";
  return "trial";
}

export interface UserAccessState {
  loggedIn: boolean;
  hasActivePlan: boolean;
  planCode: string | null;
  expiresAt: Date | null;
}

export async function getUserAccessState(
  userId: string | null,
): Promise<UserAccessState> {
  if (!userId) {
    return {
      loggedIn: false,
      hasActivePlan: false,
      planCode: null,
      expiresAt: null,
    };
  }

  const activePlan = await getActiveUserPlan(userId);
  if (!activePlan) {
    return {
      loggedIn: true,
      hasActivePlan: false,
      planCode: null,
      expiresAt: null,
    };
  }

  return {
    loggedIn: true,
    hasActivePlan: true,
    planCode: activePlan.plan.code,
    expiresAt: activePlan.endsAt,
  };
}

export async function getActiveUserPlan(userId: string) {
  const now = new Date();
  const userPlan = await prisma.userPlan.findFirst({
    where: {
      userId,
      status: "active",
      endsAt: { gt: now },
    },
    orderBy: { endsAt: "desc" },
    include: { plan: true },
  });
  return userPlan;
}

export async function assignSignupTrial(userId: string): Promise<void> {
  const plan = await prisma.plan.findUnique({
    where: { code: TRIAL_PLAN_CODE },
  });

  if (!plan) {
    throw new Error(`Plan ${TRIAL_PLAN_CODE} not found. Run: pnpm prisma db seed`);
  }

  const now = new Date();
  const endsAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  await prisma.userPlan.create({
    data: {
      userId,
      planId: plan.id,
      status: "active",
      startsAt: now,
      endsAt,
      source: "signup_trial",
    },
  });
}
