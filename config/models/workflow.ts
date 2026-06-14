import type { SurfaceModelPolicy } from "@/lib/models/types";

/** Per-stage workflow model policies (queue + listing generation). */
export const WORKFLOW_MODEL_CONFIG = {
  semanticListing: {
    candidates: [
      "openai/gpt-4o-mini",
      "openai/gpt-5.4-mini",
      "openai/gpt-5-mini"
    ],
    preferred: "openai/gpt-5-mini",
  },
  searchTerms: {
    candidates: [
      "openai/gpt-4o-mini",
      "openai/gpt-4.1-mini",
    ],
    preferred: "openai/gpt-4.1-mini",
  },
  imagePlans: {
    candidates: ["openai/gpt-5.5"],
    preferred: "openai/gpt-5.5",
  },
} as const satisfies Record<string, SurfaceModelPolicy>;

export type WorkflowModelKey = keyof typeof WORKFLOW_MODEL_CONFIG;
