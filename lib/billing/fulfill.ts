import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
// ---------------------------------------------------------------------------
// Shared fulfillment — called by both provider-specific handlers
// ---------------------------------------------------------------------------

export interface FulfillParams {
  /** Provider name stored on the event record. */
  provider: "stripe";
  /**
   * Globally unique event / notification identifier used for idempotency.
   * Stripe: evt_xxx
   * Alipay: "{trade_no}:{trade_status}" (e.g. "2024xxx:TRADE_SUCCESS")
   */
  providerEventId: string;
  /** Human-readable event type for logging/debugging. */
  eventType: string;
  /** Our internal order id (CUID). */
  orderId: string;
  /**
   * Provider transaction ID stored for reconciliation.
   * Stripe: payment_intent id (pi_xxx)
   * Alipay: trade_no
   */
  providerPaymentIntentId: string | null;
  /** Stripe customer id (cus_xxx) — only for subscription-mode checkouts. */
  providerCustomerId?: string | null;
  /** Stripe subscription id (sub_xxx) — only for subscription-mode checkouts. */
  providerSubscriptionId?: string | null;
  amountCents: number;
  currency: string;
}

/**
 * Atomically fulfills a paid order:
 *   1. Insert ProcessedWebhookEvent (UNIQUE on providerEventId → dedup guard)
 *   2. Mark order as paid
 *   3. Create UserPlan record
 * Then propagates plan activation to users.json.
 *
 * Returns { duplicate: true } if this event was already processed.
 * Throws for any unexpected error.
 */
export async function fulfillOrderPaid(
  params: FulfillParams,
): Promise<{ duplicate: boolean }> {
  let activatedUserId: string | null = null;
  let activatedPlanCode: string | null = null;

  try {
    await prisma.$transaction(async (tx) => {
      // Step 1: insert dedup record — will throw P2002 if already exists
      await tx.processedWebhookEvent.create({
        data: {
          provider: params.provider,
          providerEventId: params.providerEventId,
          eventType: params.eventType,
          orderId: params.orderId,
        },
      });

      // Step 2: mark order paid (only if still pending)
      const upd = await tx.order.updateMany({
        where: { id: params.orderId, status: "pending" },
        data: {
          status: "paid",
          paidAt: new Date(),
          providerPaymentIntentId: params.providerPaymentIntentId,
          providerCustomerId: params.providerCustomerId ?? null,
          providerSubscriptionId: params.providerSubscriptionId ?? null,
          amountCents: params.amountCents,
          currency: params.currency.toLowerCase(),
        },
      });

      if (upd.count === 0) {
        // Already paid is fine — dedup guard above would have caught a true
        // duplicate; reaching here means the order was already paid by an
        // earlier event, so we just bail out of the transaction cleanly.
        const o = await tx.order.findUnique({ where: { id: params.orderId } });
        if (o?.status === "paid") return;
        throw new Error(
          `[billing] order ${params.orderId} not pending (status=${o?.status ?? "missing"})`,
        );
      }

      // Step 3: activate plan or top up balance
      const order = await tx.order.findUniqueOrThrow({
        where: { id: params.orderId },
        include: { plan: true },
      });

      // credit_500 is a wallet top-up — increment balance, no UserPlan created
      if (order.plan.code === "credit_500") {
        await tx.user.update({
          where: { id: order.userId },
          data: { balance: { increment: 500 } },
        });
        activatedUserId = order.userId;
        activatedPlanCode = order.plan.code;
        return;
      }

      const startsAt = new Date();
      const endsAt = new Date(
        startsAt.getTime() + order.plan.durationDays * 86_400_000,
      );

      await tx.userPlan.create({
        data: {
          userId: order.userId,
          planId: order.planId,
          status: "active",
          startsAt,
          endsAt,
          source: `${params.provider}_checkout`,
          providerCustomerId: params.providerCustomerId ?? null,
          providerSubscriptionId: params.providerSubscriptionId ?? null,
        },
      });

      activatedUserId = order.userId;
      activatedPlanCode = order.plan.code;
    });

    if (activatedUserId && activatedPlanCode) {
      console.info(
        `[billing] fulfilled: user=${activatedUserId} plan=${activatedPlanCode} provider=${params.provider}`,
      );
    }

    return { duplicate: false };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return { duplicate: true };
    }
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Provider-specific wrappers (thin — keep all shared logic above)
// ---------------------------------------------------------------------------

/** Called by the Stripe webhook handler. */
export async function fulfillOrderPaidStripe(params: {
  stripeEventId: string;
  eventType: string;
  orderId: string;
  providerPaymentIntentId: string | null;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  amountCents: number;
  currency: string;
}): Promise<{ duplicate: boolean }> {
  return fulfillOrderPaid({
    provider: "stripe",
    providerEventId: params.stripeEventId,
    eventType: params.eventType,
    orderId: params.orderId,
    providerPaymentIntentId: params.providerPaymentIntentId,
    providerCustomerId: params.providerCustomerId,
    providerSubscriptionId: params.providerSubscriptionId,
    amountCents: params.amountCents,
    currency: params.currency,
  });
}

// ---------------------------------------------------------------------------
// Stripe subscription lifecycle — renewal, cancellation, failed payment
// ---------------------------------------------------------------------------

/**
 * Extends a subscription's UserPlan on a successful recurring charge
 * (Stripe `invoice.paid` with billing_reason="subscription_cycle").
 *
 * Idempotent via ProcessedWebhookEvent (UNIQUE on providerEventId). The new
 * expiry is taken from the Stripe invoice line period end when available,
 * otherwise extended by the plan's durationDays from the later of (current
 * endsAt, now) so a brief gap before the webhook never shortens access.
 *
 * Returns { duplicate } / { applied:false } when nothing matched.
 */
export async function renewSubscriptionStripe(params: {
  stripeEventId: string;
  eventType: string;
  subscriptionId: string;
  /** Period end from the invoice line (epoch seconds), if present. */
  periodEndSeconds?: number | null;
}): Promise<{ duplicate: boolean; applied: boolean }> {
  try {
    const applied = await prisma.$transaction(async (tx) => {
      // Idempotency guard — throws P2002 if this event was already handled.
      await tx.processedWebhookEvent.create({
        data: {
          provider: "stripe",
          providerEventId: params.stripeEventId,
          eventType: params.eventType,
        },
      });

      const userPlan = await tx.userPlan.findFirst({
        where: { providerSubscriptionId: params.subscriptionId },
        orderBy: { endsAt: "desc" },
        include: { plan: true },
      });

      if (!userPlan) {
        console.error(
          "[billing/stripe] renewal: no UserPlan for subscription",
          params.subscriptionId,
        );
        return false;
      }

      const now = new Date();
      const base = userPlan.endsAt > now ? userPlan.endsAt : now;
      const endsAt = params.periodEndSeconds
        ? new Date(params.periodEndSeconds * 1000)
        : new Date(base.getTime() + userPlan.plan.durationDays * 86_400_000);

      await tx.userPlan.update({
        where: { id: userPlan.id },
        data: { status: "active", endsAt, canceledAt: null },
      });

      console.info(
        `[billing/stripe] renewed: user=${userPlan.userId} plan=${userPlan.plan.code} sub=${params.subscriptionId} endsAt=${endsAt.toISOString()}`,
      );
      return true;
    });

    return { duplicate: false, applied };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return { duplicate: true, applied: false };
    }
    throw e;
  }
}

/**
 * Revokes access when Stripe reports a subscription has fully ended
 * (`customer.subscription.deleted`). Marks every matching UserPlan canceled
 * and ends it now so entitlement checks (status="active" AND endsAt>now) fail.
 */
export async function cancelSubscriptionStripe(params: {
  stripeEventId: string;
  eventType: string;
  subscriptionId: string;
}): Promise<{ duplicate: boolean; canceled: number }> {
  try {
    const canceled = await prisma.$transaction(async (tx) => {
      await tx.processedWebhookEvent.create({
        data: {
          provider: "stripe",
          providerEventId: params.stripeEventId,
          eventType: params.eventType,
        },
      });

      const now = new Date();
      const upd = await tx.userPlan.updateMany({
        where: {
          providerSubscriptionId: params.subscriptionId,
          status: "active",
        },
        data: { status: "canceled", canceledAt: now, endsAt: now },
      });

      if (upd.count > 0) {
        console.info(
          `[billing/stripe] subscription canceled: sub=${params.subscriptionId} plans=${upd.count}`,
        );
      } else {
        console.warn(
          "[billing/stripe] cancel: no active UserPlan for subscription",
          params.subscriptionId,
        );
      }
      return upd.count;
    });

    return { duplicate: false, canceled };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return { duplicate: true, canceled: 0 };
    }
    throw e;
  }
}

/**
 * Records a failed recurring charge (`invoice.payment_failed`). We do NOT
 * revoke access here — Stripe retries per its dunning settings and emits
 * `customer.subscription.deleted` only when all retries are exhausted, which
 * is where revocation happens. This records the event (idempotently) and logs
 * a warning so it can be surfaced for follow-up / alerting.
 */
export async function recordFailedInvoiceStripe(params: {
  stripeEventId: string;
  eventType: string;
  subscriptionId: string | null;
  customerId: string | null;
}): Promise<{ duplicate: boolean }> {
  try {
    await prisma.processedWebhookEvent.create({
      data: {
        provider: "stripe",
        providerEventId: params.stripeEventId,
        eventType: params.eventType,
      },
    });

    const userPlan = params.subscriptionId
      ? await prisma.userPlan.findFirst({
          where: { providerSubscriptionId: params.subscriptionId },
          orderBy: { endsAt: "desc" },
        })
      : null;

    console.warn(
      `[billing/stripe] payment failed: sub=${params.subscriptionId ?? "?"} customer=${params.customerId ?? "?"} user=${userPlan?.userId ?? "unknown"} — access retained pending Stripe retries`,
    );

    return { duplicate: false };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return { duplicate: true };
    }
    throw e;
  }
}

