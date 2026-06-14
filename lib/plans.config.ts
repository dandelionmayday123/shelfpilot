import {
  TRIAL_MODEL_IDS,
  BASIC_MODEL_IDS,
  PRO_MODEL_IDS,
  allowedModelIds,
} from "./ai/model-catalog";

export type PlanId = "trial" | "basic" | "pro";

export type PlanStatus = "active" | "coming_soon";

/** User-facing readable strings (short copy) */
export type LimitsReadable = {
  zh: string;
  en: string;
};

/**
 * Single source of truth for subscription plans, UI, and backend enforcement.
 * Plans without `price` / `currencySymbol` / `priceSuffix` have no pricing row on /pricing.
 */
export interface PlanConfig {
  id: PlanId;
  /** English label; portal may still localize via i18n keys */
  name: string;
  description: LimitsReadable;
  status: PlanStatus;

  currencySymbol?: string;
  price?: number;
  priceSuffix?: LimitsReadable;

  maxInputCharsPerRequest: number;
  maxOutputCharsPerChunk: number;

  /** Messages allowed per day or month (see messageLimitPeriod) */
  messageLimit: number;
  messageLimitPeriod: "daily" | "monthly";

  hourlyRequestLimit: number;

  allowedModels: string[];

  /** OpenRouter max_tokens ceiling (full reply buffered then sliced for display) */
  maxOutputTokens: number;

  /** Internal credits */
  creditsEnabled: boolean;
  softCreditCap: number;
  hardCreditCap: number;
}

export const plansConfig: Record<PlanId, PlanConfig> = {
  trial: {
    id: "trial",
    name: "Trial Day Pass",
    description: {
      zh: "免费模型池，适合体验与轻量对话。",
      en: "Free model pool for trying the product.",
    },
    status: "active",
    currencySymbol: "¥",
    price: 8,
    priceSuffix: { zh: "/天", en: "/day" },

    maxInputCharsPerRequest: 3_000,
    maxOutputCharsPerChunk: 1_500,
    messageLimit: 20,
    messageLimitPeriod: "daily",
    hourlyRequestLimit: 20,

    allowedModels: [...TRIAL_MODEL_IDS],

    maxOutputTokens: 4_096,
    creditsEnabled: false,
    softCreditCap: 0,
    hardCreditCap: 0,
  },

  basic: {
    id: "basic",
    name: "Basic",
    description: {
      zh: "更高用量与免费模型池。",
      en: "Higher limits on the free model pool.",
    },
    status: "active",
    currencySymbol: "¥",
    price: 29,
    priceSuffix: { zh: "/月", en: "/mo" },

    maxInputCharsPerRequest: 8_192,
    maxOutputCharsPerChunk: 4_000,
    messageLimit: 500,
    messageLimitPeriod: "monthly",
    hourlyRequestLimit: 60,

    allowedModels: [...BASIC_MODEL_IDS],

    maxOutputTokens: 4_096,
    creditsEnabled: true,
    softCreditCap: 100,
    hardCreditCap: 200,
  },

  pro: {
    id: "pro",
    name: "Pro",
    description: {
      zh: "含 Pro 级模型，适合日常重度使用。",
      en: "Includes Pro-tier models for daily heavy use.",
    },
    status: "active",
    currencySymbol: "¥",
    price: 99,
    priceSuffix: { zh: "/月", en: "/mo" },

    maxInputCharsPerRequest: 32_768,
    maxOutputCharsPerChunk: 8_000,
    messageLimit: 2_000,
    messageLimitPeriod: "monthly",
    hourlyRequestLimit: 120,

    allowedModels: [...PRO_MODEL_IDS],

    maxOutputTokens: 8_192,
    creditsEnabled: true,
    softCreditCap: 500,
    hardCreditCap: 1_000,
  },
};

export const DEFAULT_PLAN_ID: PlanId = "trial";

export const PLAN_ORDER: PlanId[] = ["trial", "basic", "pro"];

/** Map legacy / removed plan ids to a real PlanId (limits + models). */
export function normalizePlanIdForConfig(planId: string | undefined): PlanId {
  if (!planId) return DEFAULT_PLAN_ID;
  if (planId === "free") return "trial";
  if (planId === "premium" || planId === "enterprise") return "pro";
  if (planId in plansConfig) return planId as PlanId;
  return DEFAULT_PLAN_ID;
}

export function getPlanConfig(planId: string | undefined): PlanConfig {
  return plansConfig[normalizePlanIdForConfig(planId)];
}

export function isModelAllowed(
  planId: string | undefined,
  modelId: string,
): boolean {
  if (!allowedModelIds.has(modelId)) return false;
  const config = getPlanConfig(planId);
  return config.allowedModels.includes(modelId);
}
