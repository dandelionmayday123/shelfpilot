import "server-only";

export interface StripePrice {
  priceId: string;
  /** "subscription" for recurring monthly prices, "payment" for one-time. */
  mode: "payment" | "subscription";
}

/**
 * Returns the Stripe Price ID and checkout mode for a given planCode.
 *
 * Resolution order (most-specific wins):
 *   STRIPE_PRICE_BASIC_MONTHLY  → subscription mode   (monthly recurring)
 *   STRIPE_PRICE_BASIC          → payment mode         (one-time, legacy)
 *
 * Price IDs must start with "price_", NOT "prod_".
 */
export function getStripePriceForPlanCode(
  planCode: string,
): StripePrice | null {
  if (planCode === "basic") {
    const monthly = process.env.STRIPE_PRICE_BASIC_MONTHLY;
    if (monthly) return { priceId: monthly, mode: "subscription" };
    const onetime = process.env.STRIPE_PRICE_BASIC;
    if (onetime) return { priceId: onetime, mode: "payment" };
    return null;
  }
  if (planCode === "pro") {
    const monthly = process.env.STRIPE_PRICE_PRO_MONTHLY;
    if (monthly) return { priceId: monthly, mode: "subscription" };
    const onetime = process.env.STRIPE_PRICE_PRO;
    if (onetime) return { priceId: onetime, mode: "payment" };
    return null;
  }
  if (planCode === "credit_500") {
    const onetime = process.env.STRIPE_PRICE_CREDIT_500;
    if (onetime) return { priceId: onetime, mode: "payment" };
    return null;
  }
  return null;
}

/** Backward-compat shim used by other callers that only need the ID. */
export function getStripePriceIdForPlanCode(planCode: string): string | null {
  return getStripePriceForPlanCode(planCode)?.priceId ?? null;
}
