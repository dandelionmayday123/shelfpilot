import type { PromptLayer } from "@/lib/queue/job-types";
import { loadPrompt } from "@/lib/prompts/load-prompt";
import {
  DEFAULT_AMAZON_PROMPT_VERSION,
  getAmazonPromptPath,
  logPromptVersionDebug,
} from "@/lib/prompts/prompt-version";

/**
 * System identity for the unified semantic listing call.
 *
 * Prompt body is loaded from versioned markdown under `config/prompts/amazon/listing/`.
 */
const amazonIdentityPath = getAmazonPromptPath(DEFAULT_AMAZON_PROMPT_VERSION);
const amazonIdentityContent = loadPrompt(amazonIdentityPath);
logPromptVersionDebug(
  "amazon",
  DEFAULT_AMAZON_PROMPT_VERSION,
  amazonIdentityPath
);

export {
  DEFAULT_AMAZON_PROMPT_VERSION,
  getAmazonPromptPath,
} from "@/lib/prompts/prompt-version";

export const semanticIdentityLayer: PromptLayer = {
  id: "semantic-identity",
  priority: 10,
  content: amazonIdentityContent,
};
