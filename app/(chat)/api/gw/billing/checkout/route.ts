import { auth } from "@/app/(auth)/auth";
import { getAppBaseUrl } from "@/lib/billing/env";
import { getStripePriceForPlanCode } from "@/lib/billing/prices";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { prisma } from "@/lib/db";
import { z } from "zod";

const bodySchema = z.object({
  planCode: z.enum(["basic", "pro", "credit_500"]),
  provider: z.enum(["stripe"]),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }

  const plan = await prisma.plan.findUnique({
    where: { code: body.planCode },
  });
  if (!plan) {
    return Response.json({ error: "Unknown plan" }, { status: 400 });
  }

  const base = getAppBaseUrl();

  // ---------------------------------------------------------------------------
  // Stripe
  // ---------------------------------------------------------------------------
  if (body.provider === "stripe") {
    if (!isStripeConfigured()) {
      console.error("[billing/stripe] checkout rejected: STRIPE_SECRET_KEY missing");
      return Response.json({ error: "Stripe is not configured" }, { status: 503 });
    }

    const stripePrice = getStripePriceForPlanCode(body.planCode);
    if (!stripePrice) {
      console.error(
        `[billing/stripe] no price for planCode=${body.planCode}` +
          ` (set STRIPE_PRICE_${body.planCode.toUpperCase()}_MONTHLY or STRIPE_PRICE_${body.planCode.toUpperCase()})`,
      );
      return Response.json(
        { error: "This plan is not available for purchase yet" },
        { status: 503 },
      );
    }

    const order = await prisma.order.create({
      data: {
        userId: session.user.id,
        planId: plan.id,
        status: "pending",
        provider: "stripe",
        amountCents: 0,
        currency: "usd",
      },
    });

    const metadata = {
      orderId: order.id,
      userId: session.user.id,
      planCode: plan.code,
    };

    let checkoutSession;
    try {
      checkoutSession = await getStripe().checkout.sessions.create({
        mode: stripePrice.mode,
        line_items: [{ price: stripePrice.priceId, quantity: 1 }],
        success_url: `${base}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/billing/cancel`,
        metadata,
        // Mirror metadata onto the Subscription so renewal/cancellation
        // webhooks (which carry no checkout session) remain traceable.
        ...(stripePrice.mode === "subscription"
          ? { subscription_data: { metadata } }
          : {}),
      });
    } catch (e) {
      console.error("[billing/stripe] checkout.sessions.create failed", e);
      await prisma.order
        .update({ where: { id: order.id }, data: { status: "failed" } })
        .catch((err: unknown) =>
          console.error("[billing/stripe] failed to mark order failed", err),
        );
      return Response.json(
        { error: "Could not start checkout. Try again later." },
        { status: 502 },
      );
    }

    if (!checkoutSession.url) {
      console.error("[billing/stripe] no checkout URL returned", checkoutSession.id);
      await prisma.order.update({
        where: { id: order.id },
        data: { status: "failed" },
      });
      return Response.json({ error: "Checkout URL missing" }, { status: 502 });
    }

    await prisma.order.update({
      where: { id: order.id },
      data: { providerSessionId: checkoutSession.id },
    });

    return Response.json({ url: checkoutSession.url, orderId: order.id });
  }

  return Response.json({ error: "Unknown provider" }, { status: 400 });
}
