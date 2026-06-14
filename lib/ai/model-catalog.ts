/**
 * Model catalog: single source of truth for model metadata.
 * Plan/model access must only reference ids defined in MODEL_CATALOG.
 *
 * Feature-level routing (candidates + preferred per surface) lives in
 * `lib/models/config.ts` (`MODEL_CONFIG`); resolve via `lib/models/getModel.ts`.
 */

import { IMAGE_STUDIO_MODEL_CONFIG } from "@/config/models/image-studio";

export type ModelProvider =
  | "stepfun"
  | "nvidia"
  | "arcee-ai"
  | "z-ai"
  | "google"
  | "openai"
  | "anthropic"
  | "minimax"
  | "moonshotai"
  | "xai"
  | "deepseek";

export type PlanCode = "trial" | "basic" | "pro" | "premium" | "credit";

/** i18n key for the short badge shown in the chat model picker. */
export type ChatModelBadgeKey =
  | "chat.modelBadge.default"
  | "chat.modelBadge.flagship"
  | "chat.modelBadge.bestValue"
  | "chat.modelBadge.fast"
  | "chat.modelBadge.analysis"
  | "chat.modelBadge.chinese";

export type ChatModel = {
  id: string;
  name: string;
  provider: ModelProvider;
  description: string;
  badgeKey?: ChatModelBadgeKey;
};

const PROVIDER_NAMES: Record<ModelProvider, string> = {
  stepfun: "StepFun",
  nvidia: "NVIDIA",
  "arcee-ai": "Arcee",
  "z-ai": "Z-AI",
  google: "Google",
  openai: "OpenAI",
  anthropic: "Anthropic",
  minimax: "MiniMax",
  moonshotai: "Moonshot AI",
  xai: "xAI",
  deepseek: "DeepSeek",
};

/** Models shown in the chat picker (one flagship + one value tier per vendor). */
export const CHAT_MODELS = [
  {
    id: "openai/gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "openai",
    description: "Fast, affordable everyday chat",
    badgeKey: "chat.modelBadge.fast",
  },
  {
    id: "openai/gpt-5.5",
    name: "GPT-5.5",
    provider: "openai",
    description: "Default — OpenAI flagship for complex reasoning and long-form writing",
    badgeKey: "chat.modelBadge.default",
  },
  {
    id: "anthropic/claude-sonnet-4.6",
    name: "Claude Sonnet 4.6",
    provider: "anthropic",
    description: "Balanced quality and speed for listing copy and analysis",
    badgeKey: "chat.modelBadge.flagship",
  },
  {
    id: "anthropic/claude-haiku-4.5",
    name: "Claude Haiku 4.5",
    provider: "anthropic",
    description: "Fast, low-cost responses for quick tasks",
    badgeKey: "chat.modelBadge.fast",
  },
  {
    id: "google/gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash Lite",
    provider: "google",
    description: "Ultra-low cost for high-volume Q&A and translation",
    badgeKey: "chat.modelBadge.bestValue",
  },
  {
    id: "google/gemini-2.5-pro-preview-06-05",
    name: "Gemini 2.5 Pro",
    provider: "google",
    description: "Deep analysis and long-context tasks",
    badgeKey: "chat.modelBadge.analysis",
  },
  {
    id: "deepseek/deepseek-v3.2",
    name: "DeepSeek V3.2",
    provider: "deepseek",
    description: "Strong Chinese + English at low cost",
    badgeKey: "chat.modelBadge.chinese",
  },
  {
    id: "moonshotai/kimi-k2.5",
    name: "Kimi K2.5",
    provider: "moonshotai",
    description: "Long-context Chinese assistant",
    badgeKey: "chat.modelBadge.chinese",
  },
] as const satisfies readonly ChatModel[];

const IMAGE_GENERATION_MODELS = [
  {
    id: "google/gemini-2.5-flash-image",
    name: "Gemini 2.5 Flash Image",
    provider: "google",
    description: "Multimodal image generation for Image Studio",
  },
  {
    id: "openai/gpt-5.4-image-2",
    name: "GPT-5.4 Image 2",
    provider: "openai",
    description: "OpenAI high-quality image generation for Image Studio",
  },
  {
    id: "openai/gpt-5-image-mini",
    name: "GPT-5 Image Mini",
    provider: "openai",
    description: "OpenAI efficient image generation for Image Studio",
  },
  {
    id: "openai/gpt-5-image",
    name: "GPT-5 Image",
    provider: "openai",
    description: "OpenAI image generation for Image Studio",
  },
] as const satisfies readonly ChatModel[];

/** Used by workflow surfaces; not shown in chat picker. */
const WORKFLOW_ONLY_MODELS = [
  {
    id: "openai/gpt-5.4-mini",
    name: "GPT-5.4 Mini",
    provider: "openai",
    description: "Pro tier — efficient for writing and analysis",
  },
  {
    id: "openai/gpt-5-mini",
    name: "GPT-5 Mini",
    provider: "openai",
    description: "Pro tier — efficient for writing and analysis",
  },
  {
    id: "openai/gpt-4.1-mini",
    name: "GPT-4.1 Mini",
    provider: "openai",
    description: "OpenAI efficient model for classification and structured tasks",
  },
] as const satisfies readonly ChatModel[];

export const MODEL_CATALOG = [
  ...CHAT_MODELS,
  ...IMAGE_GENERATION_MODELS,
  ...WORKFLOW_ONLY_MODELS,
] as const satisfies readonly ChatModel[];

/** Text chat picker — excludes image-generation and workflow-only models. */
export const chatModels: ChatModel[] = [...CHAT_MODELS];

/** Trial & Basic: free / low-cost pool */
export const TRIAL_BASIC_MODEL_IDS = [
  "openai/gpt-4o-mini",
  "google/gemini-2.5-flash-lite",
] as const;

/** Pro tier unlocks flagship and specialty chat models. */
export const PRO_ADDITIONAL_IDS = [
  "openai/gpt-5.5",
  "anthropic/claude-sonnet-4.6",
  "anthropic/claude-haiku-4.5",
  "google/gemini-2.5-pro-preview-06-05",
  "deepseek/deepseek-v3.2",
  "moonshotai/kimi-k2.5",
] as const;

export const TRIAL_MODEL_IDS = [...TRIAL_BASIC_MODEL_IDS];
export const BASIC_MODEL_IDS = [...TRIAL_BASIC_MODEL_IDS];
export const PRO_MODEL_IDS = [...TRIAL_BASIC_MODEL_IDS, ...PRO_ADDITIONAL_IDS];
export const PREMIUM_ADDITIONAL_IDS = [...PRO_ADDITIONAL_IDS] as const;
export const PREMIUM_MODEL_IDS = [...PRO_MODEL_IDS];

/** Credit users and bypass users can access the full chat catalog */
export const ALL_MODEL_IDS = chatModels.map((model) => model.id);

export const DEFAULT_CHAT_MODEL = "openai/gpt-5.5";

export const allowedModelIds = new Set([
  ...ALL_MODEL_IDS,
  ...WORKFLOW_ONLY_MODELS.map((m) => m.id),
  ...IMAGE_GENERATION_MODELS.map((m) => m.id),
]);

export const modelsByProvider = chatModels.reduce(
  (acc, model) => {
    if (!acc[model.provider]) acc[model.provider] = [];
    acc[model.provider].push(model);
    return acc;
  },
  {} as Record<ModelProvider, ChatModel[]>,
);

export function getProviderDisplayName(provider: ModelProvider): string {
  return PROVIDER_NAMES[provider] ?? provider;
}

export function getModelById(modelId: string): ChatModel | undefined {
  return MODEL_CATALOG.find((model) => model.id === modelId);
}

export function getAllowedModelIdsForPlan(planCode: PlanCode): string[] {
  switch (planCode) {
    case "trial":
      return [...TRIAL_MODEL_IDS];
    case "basic":
      return [...BASIC_MODEL_IDS];
    case "pro":
      return [...PRO_MODEL_IDS];
    case "premium":
      return [...PREMIUM_MODEL_IDS];
    case "credit":
      return [...ALL_MODEL_IDS];
    default:
      return [...TRIAL_MODEL_IDS];
  }
}

export function getAccessibleModelIds(params: {
  planCode?: PlanCode | null;
  isBypassBilling?: boolean;
}): string[] {
  const { planCode, isBypassBilling } = params;

  if (isBypassBilling) {
    return [...ALL_MODEL_IDS];
  }

  if (planCode === "credit") {
    return [...ALL_MODEL_IDS];
  }

  if (!planCode) {
    return [...TRIAL_MODEL_IDS];
  }

  return getAllowedModelIdsForPlan(planCode);
}

export function canAccessModel(params: {
  modelId: string;
  planCode?: PlanCode | null;
  isBypassBilling?: boolean;
}): boolean {
  const accessibleModelIds = getAccessibleModelIds({
    planCode: params.planCode,
    isBypassBilling: params.isBypassBilling,
  });

  return accessibleModelIds.includes(params.modelId);
}
