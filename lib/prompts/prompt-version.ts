import "server-only";

import { getLoadedPromptFiles } from "./load-prompt";

export const DEFAULT_AMAZON_PROMPT_VERSION = "v2";

export const DEFAULT_SEARCH_TERMS_PROMPT_VERSION = "v2";

export const DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION = "v3";

export const DEFAULT_IMAGE_PLANS_PROMPT_VERSION = "v1";

/** Search Terms selection prompts — under `config/prompts/amazon/search-terms/`. */
const SEARCH_TERMS_PROMPT_PATHS: Record<string, string> = {
  v1: "amazon/search-terms/search-terms-v1.md",
  v2: "amazon/search-terms/search-terms-v2.md",
};

/** Search Terms relevance (Layer 2) prompts — same directory as selection prompts. */
const SEARCH_TERMS_RELEVANCE_PROMPT_PATHS: Record<string, string> = {
  v1: "amazon/search-terms/search-terms-relevance-v1.md",
  v2: "amazon/search-terms/search-terms-relevance-v2.md",
  v3: "amazon/search-terms/search-terms-relevance-v3.md",
  v4: "amazon/search-terms/search-terms-relevance-v4.md",
};

/** @deprecated Use getSearchTermsPromptPath() */
export const SEARCH_TERMS_PROMPT_PATH = SEARCH_TERMS_PROMPT_PATHS.v2;

/** Listing identity prompts — under `config/prompts/amazon/listing/`. */
const AMAZON_IDENTITY_PATHS: Record<string, string> = {
  v1: "amazon/listing/identity-v1.md",
  v2: "amazon/listing/identity-v2.md",
  v3: "amazon/listing/identity-v3.md",
};

/** Image Plans identity prompts — under `config/prompts/amazon/image-plans/`. */
const IMAGE_PLANS_PROMPT_PATHS: Record<string, string> = {
  v1: "amazon/image-plans/identity-v1.md",
};

/** Image Studio templates — reserved under `config/prompts/amazon/image-studio/` (not wired yet). */

export function getAmazonPromptPath(version: string): string {
  const relativePath = AMAZON_IDENTITY_PATHS[version];
  if (!relativePath) {
    throw new Error(`Unsupported Amazon prompt version: ${version}`);
  }
  return relativePath;
}

export function getSearchTermsPromptPath(
  version: string = DEFAULT_SEARCH_TERMS_PROMPT_VERSION
): string {
  const relativePath = SEARCH_TERMS_PROMPT_PATHS[version];
  if (!relativePath) {
    throw new Error(`Unsupported Search Terms prompt version: ${version}`);
  }
  return relativePath;
}

export function getSearchTermsRelevancePromptPath(
  version: string = DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION
): string {
  const relativePath = SEARCH_TERMS_RELEVANCE_PROMPT_PATHS[version];
  if (!relativePath) {
    throw new Error(`Unsupported Search Terms relevance prompt version: ${version}`);
  }
  return relativePath;
}

export function getImagePlansPromptPath(
  version: string = DEFAULT_IMAGE_PLANS_PROMPT_VERSION
): string {
  const relativePath = IMAGE_PLANS_PROMPT_PATHS[version];
  if (!relativePath) {
    throw new Error(`Unsupported Image Plans prompt version: ${version}`);
  }
  return relativePath;
}

export function isDebugPromptVersionEnabled(): boolean {
  return process.env.DEBUG_PROMPT_VERSION === "true";
}

export function logPromptVersionDebug(
  marketplace: string,
  version: string,
  relativePath: string
): void {
  if (!isDebugPromptVersionEnabled()) {
    return;
  }

  const divider = "=".repeat(50);
  const file = `config/prompts/${relativePath}`;
  const files = getLoadedPromptFiles();

  console.log(`
${divider}
[PROMPT VERSION]
${divider}

${marketplace}: ${version}

file:
${file}

${divider}

[LOADED PROMPT FILES]

${files.map((entry) => `* ${entry}`).join("\n")}

${divider}
`);
}
