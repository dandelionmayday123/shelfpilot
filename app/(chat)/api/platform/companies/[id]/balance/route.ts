import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePlatformAdmin } from "@/lib/admin/platform-guard";

const adjustSchema = z.object({
  /** Signed CNY amount: positive tops up, negative deducts. */
  delta: z.number().finite().refine((n) => n !== 0, "delta must be non-zero"),
  note: z.string().max(200).optional(),
});

/**
 * Top up (or deduct from) a company shared-credit pool. Platform super-admin
 * only — company owners/admins can never increase the pool total. Records an
 * `admin_adjust` ledger entry (cost=0, details in metadata) for audit.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requirePlatformAdmin();
  if (!guard.ok) return guard.response;
  const { userId } = guard.ctx;
  const { id: companyId } = await params;

  const parsed = adjustSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { delta, note } = parsed.data;

  const result = await prisma.$transaction(async (tx) => {
    const before = await tx.company.findUnique({
      where: { id: companyId },
      select: { balance: true },
    });
    if (!before) return null;

    const rows = await tx.$queryRaw<Array<{ balance: number }>>`
      UPDATE "companies"
      SET "balance" = GREATEST(0, "balance" + ${delta}),
          "updatedAt" = now()
      WHERE "id" = ${companyId}
      RETURNING "balance"
    `;
    const after = rows[0]?.balance ?? before.balance;

    await tx.usageLedger.create({
      data: {
        userId,
        companyId,
        operationType: "admin_adjust",
        idempotencyKey: `admin_adjust:${randomUUID()}`,
        requestDelta: 0,
        cost: 0,
        status: "committed",
        committedAt: new Date(),
        metadata: {
          delta,
          balanceBefore: before.balance,
          balanceAfter: after,
          note: note ?? null,
          by: userId,
          source: "platform_admin",
        } as Prisma.InputJsonValue,
      },
    });

    return { balanceBefore: before.balance, balanceAfter: after };
  });

  if (!result) {
    return Response.json({ error: "company_not_found" }, { status: 404 });
  }

  return Response.json({ ok: true, ...result });
}
