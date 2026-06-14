import type { ModelSurface } from "@/lib/models/types";

export type WorkflowStage = "semanticListing" | "searchTerms" | "imagePlans";

export type WorkflowStageConfig = {
  surface: ModelSurface;
  maxOutputTokens: number;
  temperature?: number;
};

/** Generation parameters for the unified semantic listing call. */
export const WORKFLOW_STAGE_CONFIG: Record<WorkflowStage, WorkflowStageConfig> = {
  semanticListing: {
    surface: "semantic-listing",
    maxOutputTokens: 24576,
    temperature: 0.5,
  },
  searchTerms: {
    surface: "amazon-search-terms",
    maxOutputTokens: 4096,
    temperature: 0.3,
  },
  imagePlans: {
    surface: "image-plans",
    maxOutputTokens: 8192,
    temperature: 0.4,
  },
};

export function getWorkflowStageConfig(
  stage: WorkflowStage
): WorkflowStageConfig {
  return WORKFLOW_STAGE_CONFIG[stage];
}

/** AI SDK call options derived from centralized stage config. */
export function getWorkflowGenerationOptions(stage: WorkflowStage): {
  maxOutputTokens: number;
  temperature?: number;
} {
  const cfg = getWorkflowStageConfig(stage);
  return {
    maxOutputTokens: cfg.maxOutputTokens,
    ...(cfg.temperature != null ? { temperature: cfg.temperature } : {}),
  };
}
