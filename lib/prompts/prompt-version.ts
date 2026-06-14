import "server-only";

import { getLoadedPromptFiles } from "./load-prompt";

export const DEFAULT_AMAZON_PROMPT_VERSION = "v2";

export const DEFAULT_SEARCH_TERMS_PROMPT_VERSION = "v2";

export const DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION = "v3";

/** Search Terms selection prompts — separate from listing identity versions. */
const SEARCH_TERMS_PROMPT_PATHS: Record<string, string> = {
  v1: "amazon/search-terms-v1.md",
  v2: "amazon/search-terms-v2.md",
};

/** Search Terms relevance (Layer 2) prompts — separate from Brand/IP detection. */
const SEARCH_TERMS_RELEVANCE_PROMPT_PATHS: Record<string, string> = {
  v1: "amazon/search-terms-relevance-v1.md",
  v2: "amazon/search-terms-relevance-v2.md",
  v3: "amazon/search-terms-relevance-v3.md",
  v4: "amazon/search-terms-relevance-v4.md",
};

/** @deprecated Use getSearchTermsPromptPath() */
export const SEARCH_TERMS_PROMPT_PATH = SEARCH_TERMS_PROMPT_PATHS.v2;

const AMAZON_IDENTITY_PATHS: Record<string, string> = {
  v1: "listing/identity-v1.md",
  v2: "listing/identity-v2.md",
  v3: "listing/identity-v3.md",
};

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
  const file = `src/private/prompts/${relativePath}`;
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
