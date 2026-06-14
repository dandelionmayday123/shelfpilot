import { auth } from "@/app/(auth)/auth";
import { prisma } from "@/lib/db";

/**
 * Read-only order status endpoint used by the success page.
 * Never grants access — only reports what the backend confirmed.
 *
 * Query params (exactly one is required):
 *   ?session_id=cs_xxx  — Stripe checkout session ID (order.providerSessionId)
 *   ?order_id=xxx       — Our internal order CUID (used by Alipay return_url)
 */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("session_id");
  const orderId = searchParams.get("order_id");

  if (!sessionId && !orderId) {
    return Response.json(
      { error: "session_id or order_id is required" },
      { status: 400 },
    );
  }

  const where = sessionId
    ? { providerSessionId: sessionId, userId: session.user.id }
    : { id: orderId!, userId: session.user.id };

  const order = await prisma.order.findFirst({
    where,
    include: { plan: { select: { code: true, name: true } } },
  });

  if (!order) {
    return Response.json({ error: "Order not found" }, { status: 404 });
  }

  return Response.json({
    id: order.id,
    status: order.status,
    provider: order.provider,
    planCode: order.plan.code,
    planName: order.plan.name,
    amountCents: order.amountCents,
    currency: order.currency,
    paidAt: order.paidAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
  });
}
