import { normalizePlanIdForConfig } from "@/lib/plans.config";
import type { BillingMode } from "@/lib/services/entitlement";
import type { UserGroup } from "./types";

export type UserGroupRoutingInput = {
  isAuthenticated: boolean;
  billingMode?: BillingMode | null;
  /** Quota mode: normalized plan id (trial | basic | pro). */
  quotaPlanId?: string | null;
};

/**
 * Maps auth + billing state to a routing segment. Reuses existing billing modes;
 * does not duplicate quota math from entitlement.
 */
export function getUserGroupForRouting(
  input: UserGroupRoutingInput,
): UserGroup {
  if (!input.isAuthenticated) {
    return "guest";
  }
  const bm = input.billingMode;
  if (bm === "bypass") {
    return "internal";
  }
  if (bm === "credit") {
    return "whitelist";
  }
  if (bm === "quota") {
    const plan = normalizePlanIdForConfig(input.quotaPlanId ?? undefined);
    if (plan === "basic") {
      return "basic";
    }
    if (plan === "pro") {
      return "pro";
    }
    return "trial";
  }
  return "guest";
}
