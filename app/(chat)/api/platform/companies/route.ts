import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePlatformAdmin } from "@/lib/admin/platform-guard";

export interface PlatformCompany {
  id: string;
  name: string;
  sharedCredits: number;
  memberCount: number;
  totalUsage: number;
  createdAt: string;
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  /** Optional initial top-up (CNY). */
  initialBalance: z.number().finite().min(0).optional(),
});

/** List all companies with member counts and lifetime usage. Platform admin only. */
export async function GET() {
  const guard = await requirePlatformAdmin();
  if (!guard.ok) return guard.response;

  const companies = await prisma.company.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      balance: true,
      createdAt: true,
      _count: { select: { members: true } },
    },
  });

  const usageRows = await prisma.usageLedger.groupBy({
    by: ["companyId"],
    where: { status: "committed", companyId: { not: null } },
    _sum: { cost: true },
  });
  const usageByCompany = new Map(
    usageRows.map((r) => [r.companyId, r._sum.cost ?? 0]),
  );

  const result: PlatformCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    sharedCredits: c.balance,
    memberCount: c._count.members,
    totalUsage: usageByCompany.get(c.id) ?? 0,
    createdAt: c.createdAt.toISOString(),
  }));

  return Response.json({ companies: result });
}

/** Create a new company, optionally with an initial shared-pool balance. */
export async function POST(request: Request) {
  const guard = await requirePlatformAdmin();
  if (!guard.ok) return guard.response;

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { name, initialBalance } = parsed.data;

  const company = await prisma.company.create({
    data: { name, balance: initialBalance ?? 0 },
    select: { id: true, name: true, balance: true },
  });

  return Response.json({ ok: true, company });
}
