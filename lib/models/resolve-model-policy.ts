import { allowedModelIds } from "@/lib/ai/model-catalog";
import { isModelAllowed } from "@/lib/plans.config";
import type { BillingMode } from "@/lib/services/entitlement";
import { getModelById } from "./catalog";
import { getRawSurfacePolicy } from "./getModel";
import type {
  AppModel,
  AppModelId,
  ModelSurface,
  ResolveModelPolicyInput,
  ResolvedModelPolicy,
  UserGroup,
} from "./types";
import { ModelRoutingError } from "./types";

function toResolved(
  surface: ModelSurface,
  userGroup: UserGroup | undefined,
  raw: { candidates: AppModelId[]; preferred: AppModelId },
): ResolvedModelPolicy {
  const candidates: AppModel[] = [];
  for (const id of raw.candidates) {
    const m = getModelById(id);
    if (m?.enabled) {
      candidates.push(m);
    }
  }
  if (candidates.length === 0) {
    throw new ModelRoutingError(
      `[model-routing] No enabled candidates for surface=${surface} userGroup=${userGroup ?? "n/a"}`,
    );
  }
  const preferred =
    candidates.find((m) => m.id === raw.preferred) ?? candidates[0];
  if (!preferred) {
    throw new ModelRoutingError(
      `[model-routing] Could not resolve preferred for surface=${surface}`,
    );
  }
  return {
    surface,
    userGroup,
    candidates,
    preferred,
  };
}

export function resolveModelPolicy(
  input: ResolveModelPolicyInput,
): ResolvedModelPolicy {
  if (input.surface === "semantic-listing") {
    return toResolved(
      "semantic-listing",
      undefined,
      getRawSurfacePolicy("semantic-listing"),
    );
  }
  if (input.surface === "amazon-search-terms") {
    return toResolved(
      "amazon-search-terms",
      undefined,
      getRawSurfacePolicy("amazon-search-terms"),
    );
  }
  if (input.surface === "image-plans") {
    return toResolved(
      "image-plans",
      undefined,
      getRawSurfacePolicy("image-plans"),
    );
  }
  if (input.surface === "image-studio") {
    return toResolved(
      "image-studio",
      undefined,
      getRawSurfacePolicy("image-studio"),
    );
  }
  if (input.surface === "chat") {
    if (!input.userGroup) {
      throw new ModelRoutingError(
        "[model-routing] chat surface requires userGroup",
      );
    }
    return toResolved(
      "chat",
      input.userGroup,
      getRawSurfacePolicy("chat", input.userGroup),
    );
  }
  throw new ModelRoutingError(
    `[model-routing] Unsupported surface: ${input.surface}`,
  );
}

export type ResolveChatExecutionModelInput = {
  requestedModelId?: string | null;
  userGroup: UserGroup;
  billingMode: BillingMode;
  /** Plan id for quota users (trial/basic/pro); ignored for credit/bypass. */
  quotaPlanId: string;
};

/**
 * Picks the OpenRouter model id for chat: honor user selection when it is both
 * in the routing policy and allowed by existing plan/billing rules; otherwise
 * preferred from policy (then first allowed candidate).
 */
export function resolveChatExecutionModelId(
  input: ResolveChatExecutionModelInput,
): AppModelId {
  const policy = resolveModelPolicy({
    surface: "chat",
    userGroup: input.userGroup,
  });

  const canUse = (id: AppModelId) => {
    if (!allowedModelIds.has(id)) {
      return false;
    }
    if (input.billingMode === "quota") {
      return isModelAllowed(input.quotaPlanId, id);
    }
    return true;
  };

  const allowedCandidates = policy.candidates.filter((m) => canUse(m.id));
  if (allowedCandidates.length === 0) {
    throw new ModelRoutingError(
      `[model-routing] No chat candidates allowed for billingMode=${input.billingMode} plan=${input.quotaPlanId}`,
    );
  }

  let preferred = allowedCandidates.find(
    (m) => m.id === policy.preferred.id,
  );
  if (!preferred) {
    preferred = allowedCandidates[0];
  }

  const req = input.requestedModelId?.trim();
  if (req && allowedCandidates.some((m) => m.id === req)) {
    return req;
  }
  return preferred!.id;
}

export function logModelRoutingDebug(info: Record<string, unknown>): void {
  if (process.env.NODE_ENV !== "development") {
    return;
  }
  console.info("[model-routing]", JSON.stringify(info));
}
