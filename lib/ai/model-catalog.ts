/**
 * Model catalog: single source of truth for model metadata.
 * Plan/model access must only reference ids defined in MODEL_CATALOG.
 *
 * Feature-level routing (candidates + preferred per surface) lives in
 * `lib/models/config.ts` (`MODEL_CONFIG`); resolve via `lib/models/getModel.ts`.
 */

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

export type ChatModel = {
  id: string;
  name: string;
  provider: ModelProvider;
  description: string;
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

export const MODEL_CATALOG = [
  {
    id: "openai/gpt-5.5",
    name: "GPT-5.5",
    provider: "openai",
    description: "Premium multimodal model for image planning",
  },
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
    id: "openai/gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "openai",
    description: "OpenAI fast efficient multimodal model",
  },
  {
    id: "openai/gpt-4.1-mini",
    name: "GPT-4.1 Mini",
    provider: "openai",
    description: "OpenAI efficient model for classification and structured tasks",
  },
] as const satisfies readonly ChatModel[];

export const chatModels: ChatModel[] = [...MODEL_CATALOG];

/** Trial & Basic: free-model pool only */
export const TRIAL_BASIC_MODEL_IDS = [
  "openai/gpt-4o-mini"
] as const;

/** Pro adds fast paid models */
export const PRO_ADDITIONAL_IDS = [
  "openai/gpt-4.1-mini",
  "openai/gpt-5.5",
  "openai/gpt-5.4-mini",
  "openai/gpt-5-mini",
] as const;

/** Premium adds high-end models */
export const PREMIUM_ADDITIONAL_IDS = [
  "openai/gpt-5.5",
  "openai/gpt-5.4-mini",
  "openai/gpt-5-mini"
] as const;

export const TRIAL_MODEL_IDS = [...TRIAL_BASIC_MODEL_IDS];
export const BASIC_MODEL_IDS = [...TRIAL_BASIC_MODEL_IDS];
export const PRO_MODEL_IDS = [...TRIAL_BASIC_MODEL_IDS, ...PRO_ADDITIONAL_IDS];
export const PREMIUM_MODEL_IDS = [
  ...TRIAL_BASIC_MODEL_IDS,
  ...PRO_ADDITIONAL_IDS,
  ...PREMIUM_ADDITIONAL_IDS,
];

/** Credit users and bypass users can access the full catalog */
export const ALL_MODEL_IDS = chatModels.map((model) => model.id);

export const DEFAULT_CHAT_MODEL = "openai/gpt-4o-mini";

export const allowedModelIds = new Set(ALL_MODEL_IDS);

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
  return chatModels.find((model) => model.id === modelId);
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