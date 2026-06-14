import "server-only";

import { auth } from "@/app/(auth)/auth";
import { prisma } from "@/lib/db";

export interface PlatformAdminContext {
  userId: string;
}

export type PlatformGuardResult =
  | { ok: true; ctx: PlatformAdminContext }
  | { ok: false; response: Response };

/**
 * Ensures the current user is a platform super-admin. Platform admins operate
 * across all tenants — they create companies and top up shared pools. This is
 * orthogonal to the per-company owner/admin role (which can never mint credits).
 */
export async function requirePlatformAdmin(): Promise<PlatformGuardResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      ok: false,
      response: Response.json({ error: "Not authenticated" }, { status: 401 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { platformRole: true },
  });

  if (user?.platformRole !== "superadmin") {
    return {
      ok: false,
      response: Response.json(
        { error: "Insufficient permissions" },
        { status: 403 },
      ),
    };
  }

  return { ok: true, ctx: { userId: session.user.id } };
}
