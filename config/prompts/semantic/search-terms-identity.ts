import type { PromptLayer } from "@/lib/queue/job-types";
import { loadPrompt } from "@/lib/prompts/load-prompt";
import {
  DEFAULT_SEARCH_TERMS_PROMPT_VERSION,
  getSearchTermsPromptPath,
  logPromptVersionDebug,
} from "@/lib/prompts/prompt-version";

/**
 * System identity for the Amazon Search Terms selection call.
 *
 * Prompt body is loaded from versioned markdown under `prompts/amazon/`.
 * Not mixed with listing identity version paths.
 */
const searchTermsPath = getSearchTermsPromptPath(
  DEFAULT_SEARCH_TERMS_PROMPT_VERSION
);
const searchTermsContent = loadPrompt(searchTermsPath);
logPromptVersionDebug(
  "amazon-search-terms",
  DEFAULT_SEARCH_TERMS_PROMPT_VERSION,
  searchTermsPath
);

export const searchTermsIdentityLayer: PromptLayer = {
  id: "search-terms-identity",
  priority: 10,
  content: searchTermsContent,
};
