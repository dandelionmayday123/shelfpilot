import "server-only";

import { auth } from "@/app/(auth)/auth";
import { prisma } from "@/lib/db";

export type CompanyRole = "owner" | "admin" | "member";

export interface CompanyManagerContext {
  userId: string;
  companyId: string;
  role: CompanyRole;
}

/**
 * Result of an admin guard check.
 *  - ok=true  → caller is an owner/admin of a company; context provided.
 *  - ok=false → a ready-to-return Response (401/403) explaining the denial.
 */
export type GuardResult =
  | { ok: true; ctx: CompanyManagerContext }
  | { ok: false; response: Response };

/**
 * Ensures the current user is an owner or admin of a company.
 * Members and individual (company-less) users are rejected with 403.
 */
export async function requireCompanyManager(): Promise<GuardResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      ok: false,
      response: Response.json({ error: "Not authenticated" }, { status: 401 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { companyId: true, companyRole: true },
  });

  if (!user?.companyId) {
    return {
      ok: false,
      response: Response.json(
        { error: "Not a company member" },
        { status: 403 },
      ),
    };
  }

  if (user.companyRole !== "owner" && user.companyRole !== "admin") {
    return {
      ok: false,
      response: Response.json(
        { error: "Insufficient permissions" },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      userId: session.user.id,
      companyId: user.companyId,
      role: user.companyRole,
    },
  };
}
