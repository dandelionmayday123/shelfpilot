import { auth } from "@/app/(auth)/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orders = await prisma.order.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: { plan: { select: { code: true, name: true } } },
    take: 100,
  });

  return Response.json({
    orders: orders.map((o) => ({
      id: o.id,
      status: o.status,
      amountCents: o.amountCents,
      currency: o.currency,
      planCode: o.plan.code,
      planName: o.plan.name,
      providerSessionId: o.providerSessionId,
      providerPaymentIntentId: o.providerPaymentIntentId,
      createdAt: o.createdAt.toISOString(),
      paidAt: o.paidAt?.toISOString() ?? null,
    })),
  });
}
