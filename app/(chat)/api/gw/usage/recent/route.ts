import { auth } from "@/app/(auth)/auth";
import { prisma } from "@/lib/db";

const RECENT_LIMIT = 20;

function modelIdFromMetadata(metadata: unknown): string {
  if (
    metadata &&
    typeof metadata === "object" &&
    "modelId" in metadata &&
    typeof (metadata as { modelId: unknown }).modelId === "string"
  ) {
    return (metadata as { modelId: string }).modelId;
  }
  return "unknown";
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function startOfUtcMonth(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  const userId = session.user.id;
  const now = new Date();
  const todayStart = startOfUtcDay(now);
  const monthStart = startOfUtcMonth(now);
  const lastMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
  );

  const baseWhere = {
    userId,
    status: "committed" as const,
    operationType: { in: ["chat_request", "chat_continue"] },
  };

  const [rows, spendTodayAgg, spendMonthAgg, totalAgg, monthCountAgg, lastMonthCountAgg] =
    await Promise.all([
    prisma.usageLedger.findMany({
      where: baseWhere,
      orderBy: { committedAt: "desc" },
      take: RECENT_LIMIT,
      select: {
        promptTokens: true,
        completionTokens: true,
        cost: true,
        committedAt: true,
        createdAt: true,
        metadata: true,
      },
    }),
    prisma.usageLedger.aggregate({
      where: { ...baseWhere, committedAt: { gte: todayStart } },
      _sum: { cost: true },
    }),
    prisma.usageLedger.aggregate({
      where: { ...baseWhere, committedAt: { gte: monthStart } },
      _sum: { cost: true },
    }),
    prisma.usageLedger.aggregate({
      where: baseWhere,
      _sum: { cost: true },
      _count: true,
    }),
    prisma.usageLedger.aggregate({
      where: { ...baseWhere, committedAt: { gte: monthStart } },
      _count: true,
    }),
    prisma.usageLedger.aggregate({
      where: {
        ...baseWhere,
        committedAt: { gte: lastMonthStart, lt: monthStart },
      },
      _count: true,
    }),
  ]);

  return Response.json({
    entries: rows.map((row) => ({
      modelId: modelIdFromMetadata(row.metadata),
      promptTokens: row.promptTokens,
      completionTokens: row.completionTokens,
      cost: row.cost,
      ts: (row.committedAt ?? row.createdAt).toISOString(),
    })),
    spendToday: spendTodayAgg._sum.cost ?? 0,
    spendMonth: spendMonthAgg._sum.cost ?? 0,
    totalSpend: totalAgg._sum.cost ?? 0,
    requestCount: totalAgg._count,
    requestCountMonth: monthCountAgg._count,
    requestCountLastMonth: lastMonthCountAgg._count,
  });
}
