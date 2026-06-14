import "server-only";

import { auth } from "@/app/(auth)/auth";
import { prisma } from "@/lib/db";
import {
  getUserAccessState,
  planCodeToConfigId,
} from "@/lib/plan";

export interface AuthUser {
  id: string;
  email: string;
  /** Balance in CNY (used by credit mode users). Sourced from Prisma for accuracy. */
  balance: number;
  planId: string;
  isBypassBilling: boolean;
  /** Enterprise membership (null for individual accounts). */
  companyId: string | null;
  companyName: string | null;
  companyRole: "owner" | "admin" | "member";
  /** Platform-wide identity (orthogonal to company role). */
  platformRole: "none" | "superadmin";
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const userId = session.user.id;
  const accessState = await getUserAccessState(userId);

  if (!accessState.loggedIn) return null;

  const prismaUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      balance: true,
      isBypassBilling: true,
      companyId: true,
      companyRole: true,
      platformRole: true,
      company: { select: { name: true } },
    },
  });
  if (!prismaUser) return null;

  const planId = accessState.hasActivePlan && accessState.planCode
    ? planCodeToConfigId(accessState.planCode)
    : "trial";

  return {
    id: userId,
    email: prismaUser.email,
    balance: prismaUser.balance,
    planId,
    isBypassBilling: prismaUser.isBypassBilling,
    companyId: prismaUser.companyId,
    companyName: prismaUser.company?.name ?? null,
    companyRole: prismaUser.companyRole,
    platformRole: prismaUser.platformRole,
  };
}

export async function getCurrentUserWithAccess(): Promise<{
  user: AuthUser | null;
  hasActivePlan: boolean;
}> {
  const session = await auth();
  if (!session?.user?.id) {
    return { user: null, hasActivePlan: false };
  }

  const userId = session.user.id;
  const accessState = await getUserAccessState(userId);

  const prismaUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      balance: true,
      isBypassBilling: true,
      companyId: true,
      companyRole: true,
      platformRole: true,
      company: { select: { name: true, balance: true } },
    },
  });
  if (!prismaUser || !accessState.loggedIn) {
    return { user: null, hasActivePlan: false };
  }

  const planId = accessState.hasActivePlan && accessState.planCode
    ? planCodeToConfigId(accessState.planCode)
    : "trial";

  const balance = prismaUser.balance;
  const isBypass = prismaUser.isBypassBilling;
  const companyBalance = prismaUser.company?.balance ?? 0;
  // Align with checkEntitlementOrThrow: bypass / active subscription / personal
  // credit balance / company shared-pool balance all allow chat.
  const hasActivePlan =
    accessState.hasActivePlan ||
    isBypass ||
    balance > 0 ||
    (!!prismaUser.companyId && companyBalance > 0);

  return {
    user: {
      id: userId,
      email: prismaUser.email,
      balance,
      planId,
      isBypassBilling: isBypass,
      companyId: prismaUser.companyId,
      companyName: prismaUser.company?.name ?? null,
      companyRole: prismaUser.companyRole,
      platformRole: prismaUser.platformRole,
    },
    hasActivePlan,
  };
}
