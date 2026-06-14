import {
  cancelSubscriptionStripe,
  fulfillOrderPaidStripe,
  recordFailedInvoiceStripe,
  renewSubscriptionStripe,
} from "@/lib/billing/fulfill";
import { getStripe } from "@/lib/billing/stripe";
import { prisma } from "@/lib/db";
import type Stripe from "stripe";

const ack = () => Response.json({ received: true });

function idFromExpandable<T extends { id: string }>(
  value: string | T | null | undefined,
): string | null {
  if (!value) {
    return null;
  }
  return typeof value === "string" ? value : value.id;
}

export async function POST(request: Request) {
  const whSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!whSecret) {
    console.error("[billing/stripe] STRIPE_WEBHOOK_SECRET not set");
    return new Response("Server misconfigured", { status: 500 });
  }

  const rawBody = await request.text();
  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    console.error("[billing/stripe] missing stripe-signature header");
    return new Response("Missing signature", { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, sig, whSecret);
  } catch (e) {
    console.error("[billing/stripe] signature verification failed", e);
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        return await handleCheckoutCompleted(event);
      case "invoice.paid":
        return await handleInvoicePaid(event);
      case "invoice.payment_failed":
        return await handleInvoicePaymentFailed(event);
      case "customer.subscription.deleted":
        return await handleSubscriptionDeleted(event);
      // Acknowledged but no state change needed today. First activation is
      // driven by checkout.session.completed; status sync can be added here.
      case "customer.subscription.created":
      case "customer.subscription.updated":
        return ack();
      default:
        return ack();
    }
  } catch (e) {
    console.error("[billing/stripe] handler failed", event.type, e);
    return new Response("Handler failed", { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// checkout.session.completed — first payment (one-time OR first subscription)
// ---------------------------------------------------------------------------
async function handleCheckoutCompleted(event: Stripe.Event): Promise<Response> {
  const session = event.data.object as Stripe.Checkout.Session;

  const orderId = session.metadata?.orderId;
  if (!orderId) {
    console.error(
      "[billing/stripe] checkout.session.completed missing metadata.orderId",
      session.id,
    );
    return new Response("Bad metadata", { status: 400 });
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    console.error("[billing/stripe] order not found", orderId);
    return new Response("Order not found", { status: 404 });
  }

  if (order.providerSessionId !== session.id) {
    console.error(
      "[billing/stripe] session ID mismatch",
      session.id,
      order.providerSessionId,
    );
    return new Response("Session mismatch", { status: 400 });
  }

  const metaUserId = session.metadata?.userId;
  if (!metaUserId || metaUserId !== order.userId) {
    console.error("[billing/stripe] user metadata mismatch", orderId);
    return new Response("User mismatch", { status: 400 });
  }

  if (session.payment_status !== "paid") {
    console.warn(
      "[billing/stripe] skipping unpaid session",
      session.id,
      session.payment_status,
    );
    return ack();
  }

  const amountCents = session.amount_total ?? 0;
  const currency = session.currency ?? "usd";
  const pi = idFromExpandable(session.payment_intent);
  const customerId = idFromExpandable(session.customer);
  const subscriptionId = idFromExpandable(session.subscription);

  const { duplicate } = await fulfillOrderPaidStripe({
    stripeEventId: event.id,
    eventType: event.type,
    orderId,
    providerPaymentIntentId: pi,
    providerCustomerId: customerId,
    providerSubscriptionId: subscriptionId,
    amountCents,
    currency,
  });
  if (duplicate) {
    console.info("[billing/stripe] duplicate event ignored", event.id);
  }

  return ack();
}

// ---------------------------------------------------------------------------
// invoice.paid — recurring renewal (extends the plan)
// ---------------------------------------------------------------------------
async function handleInvoicePaid(event: Stripe.Event): Promise<Response> {
  const invoice = event.data.object as Stripe.Invoice;

  // The first invoice (billing_reason="subscription_create") is already handled
  // by checkout.session.completed — only act on actual renewals here.
  if (invoice.billing_reason !== "subscription_cycle") {
    return ack();
  }

  const subscriptionId = idFromExpandable(
    invoice.parent?.subscription_details?.subscription,
  );
  if (!subscriptionId) {
    console.warn("[billing/stripe] invoice.paid without subscription", invoice.id);
    return ack();
  }

  const periodEndSeconds =
    invoice.lines?.data?.[0]?.period?.end ?? null;

  const { duplicate, applied } = await renewSubscriptionStripe({
    stripeEventId: event.id,
    eventType: event.type,
    subscriptionId,
    periodEndSeconds,
  });
  if (duplicate) {
    console.info("[billing/stripe] duplicate renewal ignored", event.id);
  } else if (!applied) {
    console.warn("[billing/stripe] renewal had no matching plan", subscriptionId);
  }

  return ack();
}

// ---------------------------------------------------------------------------
// invoice.payment_failed — record only; Stripe retries before cancellation
// ---------------------------------------------------------------------------
async function handleInvoicePaymentFailed(
  event: Stripe.Event,
): Promise<Response> {
  const invoice = event.data.object as Stripe.Invoice;
  const subscriptionId = idFromExpandable(
    invoice.parent?.subscription_details?.subscription,
  );
  const customerId = idFromExpandable(invoice.customer);

  const { duplicate } = await recordFailedInvoiceStripe({
    stripeEventId: event.id,
    eventType: event.type,
    subscriptionId,
    customerId,
  });
  if (duplicate) {
    console.info("[billing/stripe] duplicate failure event ignored", event.id);
  }

  return ack();
}

// ---------------------------------------------------------------------------
// customer.subscription.deleted — subscription fully ended, revoke access
// ---------------------------------------------------------------------------
async function handleSubscriptionDeleted(
  event: Stripe.Event,
): Promise<Response> {
  const subscription = event.data.object as Stripe.Subscription;

  const { duplicate } = await cancelSubscriptionStripe({
    stripeEventId: event.id,
    eventType: event.type,
    subscriptionId: subscription.id,
  });
  if (duplicate) {
    console.info("[billing/stripe] duplicate cancellation ignored", event.id);
  }

  return ack();
}
