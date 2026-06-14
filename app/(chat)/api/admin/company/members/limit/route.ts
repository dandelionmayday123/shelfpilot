import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireCompanyManager } from "@/lib/admin/guard";

const limitSchema = z.object({
  userId: z.string().min(1),
  /**
   * Per-member cap (CNY) on cumulative spend from the shared pool.
   * null clears the cap (member is bounded only by the pool).
   */
  creditLimit: z.number().finite().min(0).nullable(),
});

/**
 * Set a per-member spend cap within the company shared pool. Owner/admin only.
 * This allocates / restricts how much of the pool a member may consume — it
 * never changes the pool total (only platform admins can top up the pool).
 */
export async function POST(request: Request) {
  const guard = await requireCompanyManager();
  if (!guard.ok) return guard.response;
  const { companyId } = guard.ctx;

  const parsed = limitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { userId, creditLimit } = parsed.data;

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true },
  });
  if (!target || target.companyId !== companyId) {
    return Response.json({ error: "member_not_found" }, { status: 404 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { companyCreditLimit: creditLimit },
  });

  return Response.json({ ok: true });
}
