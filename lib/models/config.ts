import { CHAT_MODEL_CONFIG } from "@/config/models/chat";
import { WORKFLOW_MODEL_CONFIG } from "@/config/models/workflow";
import type { ModelRoutingConfig } from "./types";

/**
 * Composed routing config — sources live in `/config/models/*`.
 * Metadata (labels, plan UI pools) still lives in `lib/ai/model-catalog.ts`.
 */
export const MODEL_CONFIG = {
  chat: CHAT_MODEL_CONFIG,
  "semantic-listing": WORKFLOW_MODEL_CONFIG.semanticListing,
  "amazon-search-terms": WORKFLOW_MODEL_CONFIG.searchTerms,
  "image-plans": WORKFLOW_MODEL_CONFIG.imagePlans,
} as const satisfies ModelRoutingConfig;
