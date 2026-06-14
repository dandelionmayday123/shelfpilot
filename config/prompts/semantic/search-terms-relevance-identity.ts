import type { PromptLayer } from "@/lib/queue/job-types";
import { loadPrompt } from "@/lib/prompts/load-prompt";
import {
  DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION,
  getSearchTermsRelevancePromptPath,
  logPromptVersionDebug,
} from "@/lib/prompts/prompt-version";

/**
 * System identity for the Amazon Search Terms relevance (Layer 2) call.
 *
 * Prompt body is loaded from versioned markdown under `prompts/amazon/`.
 * Separate from Brand/IP detection and listing identity paths.
 */
const searchTermsRelevancePath = getSearchTermsRelevancePromptPath(
  DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION
);
const searchTermsRelevanceContent = loadPrompt(searchTermsRelevancePath);
logPromptVersionDebug(
  "amazon-search-terms-relevance",
  DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION,
  searchTermsRelevancePath
);

export const searchTermsRelevanceIdentityLayer: PromptLayer = {
  id: "search-terms-relevance-identity",
  priority: 10,
  content: searchTermsRelevanceContent,
};
