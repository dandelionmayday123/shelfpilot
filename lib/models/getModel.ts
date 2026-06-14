import { MODEL_CONFIG } from "./config";
import { getModelById } from "./catalog";
import type {
  AppModelId,
  ModelSurface,
  SurfaceModelPolicy,
  UserGroup,
} from "./types";
import { ModelRoutingError } from "./types";

let configValidated = false;

function validatePolicyShape(
  surface: ModelSurface,
  policyName: string,
  raw: { candidates: AppModelId[]; preferred: AppModelId },
): void {
  if (!raw.candidates?.length) {
    throw new ModelRoutingError(
      `[model-routing] ${policyName}: candidates must be non-empty (surface=${surface})`,
    );
  }
  for (const id of raw.candidates) {
    const m = getModelById(id);
    if (!m) {
      throw new ModelRoutingError(
        `[model-routing] Unknown model id "${id}" in ${policyName} (surface=${surface})`,
      );
    }
    if (!m.enabled) {
      throw new ModelRoutingError(
        `[model-routing] Disabled model "${id}" in ${policyName} (surface=${surface})`,
      );
    }
  }
  if (!raw.candidates.includes(raw.preferred)) {
    throw new ModelRoutingError(
      `[model-routing] preferred "${raw.preferred}" must be in candidates for ${policyName} (surface=${surface})`,
    );
  }
  const pref = getModelById(raw.preferred);
  if (!pref?.enabled) {
    throw new ModelRoutingError(
      `[model-routing] preferred "${raw.preferred}" invalid for ${policyName}`,
    );
  }
}

function ensureModelConfigValidated(): void {
  if (configValidated) {
    return;
  }
  for (const [group, policy] of Object.entries(MODEL_CONFIG.chat)) {
    if (policy) {
      validatePolicyShape("chat", `chat.${group}`, policy);
    }
  }
  const workflowSurfaces = [
    "semantic-listing",
    "amazon-search-terms",
    "image-plans",
    "image-studio",
  ] as const;
  for (const surface of workflowSurfaces) {
    validatePolicyShape(surface, surface, MODEL_CONFIG[surface]);
  }
  configValidated = true;
}

/** Raw routing slice from `MODEL_CONFIG` (after one-time validation). */
export function getRawSurfacePolicy(
  surface: ModelSurface,
  userGroup?: UserGroup,
): SurfaceModelPolicy {
  ensureModelConfigValidated();
  if (surface === "semantic-listing") {
    return MODEL_CONFIG["semantic-listing"];
  }
  if (surface === "amazon-search-terms") {
    return MODEL_CONFIG["amazon-search-terms"];
  }
  if (surface === "image-plans") {
    return MODEL_CONFIG["image-plans"];
  }
  if (surface === "image-studio") {
    return MODEL_CONFIG["image-studio"];
  }
  if (surface === "chat") {
    if (!userGroup) {
      throw new ModelRoutingError(
        "[model-routing] chat surface requires userGroup",
      );
    }
    const direct = MODEL_CONFIG.chat[userGroup];
    if (direct) {
      return direct;
    }
    const fallback =
      MODEL_CONFIG.chat.trial ?? MODEL_CONFIG.chat.guest;
    if (!fallback) {
      throw new ModelRoutingError(
        "[model-routing] chat policy missing and no trial/guest fallback",
      );
    }
    return fallback;
  }
  throw new ModelRoutingError(`[model-routing] Unsupported surface: ${surface}`);
}

/** Preferred OpenRouter model id for a surface (must exist and be enabled in the app catalog). */
export function getModelForSurface(input: {
  surface: ModelSurface;
  userGroup?: UserGroup;
}): AppModelId {
  ensureModelConfigValidated();
  const raw = getRawSurfacePolicy(input.surface, input.userGroup);
  const pref = getModelById(raw.preferred);
  if (!pref?.enabled) {
    throw new ModelRoutingError(
      `[model-routing] preferred "${raw.preferred}" invalid for surface=${input.surface}`,
    );
  }
  return pref.id;
}

/** Human-readable label for a workflow surface's preferred model. */
export function getSurfaceModelLabel(
  surface: Exclude<ModelSurface, "chat">,
): string {
  const id = getModelForSurface({ surface });
  return getModelById(id)?.label ?? id;
}
