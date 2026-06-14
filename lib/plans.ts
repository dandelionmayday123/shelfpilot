import {
  type PlanConfig,
  type PlanId,
  type PlanStatus,
  plansConfig,
  getPlanConfig,
  isModelAllowed as isModelAllowedConfig,
  DEFAULT_PLAN_ID,
  PLAN_ORDER,
} from "./plans.config";

export type { PlanId, PlanConfig, PlanStatus };
export { plansConfig, PLAN_ORDER, DEFAULT_PLAN_ID };

/** @deprecated Use PlanConfig. For backward compatibility, maps to UI-friendly shape. */
export interface Plan {
  id: PlanId;
  monthlyPrice: number;
  currency: string;
  models: string[];
  maxInputCharsPerRequest: number;
  maxOutputCharsPerChunk: number;
  maxOutputTokens: number;
  requestsPerHour: number;
}

function configToPlan(config: PlanConfig): Plan {
  return {
    id: config.id,
    monthlyPrice: config.price ?? 0,
    currency:
      config.currencySymbol === undefined
        ? "CNY"
        : config.currencySymbol === "¥"
          ? "CNY"
          : "USD",
    models: [...config.allowedModels],
    maxInputCharsPerRequest: config.maxInputCharsPerRequest,
    maxOutputCharsPerChunk: config.maxOutputCharsPerChunk,
    maxOutputTokens: config.maxOutputTokens,
    requestsPerHour: config.hourlyRequestLimit,
  };
}

/** UI-friendly plan record. Use getPlan() for a specific plan. */
export const plans: Record<PlanId, Plan> = Object.fromEntries(
  (Object.keys(plansConfig) as PlanId[]).map((id) => [
    id,
    configToPlan(plansConfig[id]),
  ]),
) as Record<PlanId, Plan>;

/** @deprecated Use DEFAULT_PLAN_ID */
export const DEFAULT_PLAN = DEFAULT_PLAN_ID;

export function getPlan(planId: string | undefined): Plan {
  return configToPlan(getPlanConfig(planId));
}

export function isModelAllowed(planId: string | undefined, modelId: string): boolean {
  return isModelAllowedConfig(planId, modelId);
}
