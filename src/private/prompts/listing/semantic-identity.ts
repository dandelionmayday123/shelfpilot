import type { PromptLayer } from "@/lib/queue/job-types";
import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

export const DEFAULT_AMAZON_PROMPT_VERSION = "v2";

const AMAZON_IDENTITY_PATHS: Record<string, string> = {
  v1: "identity-v1.md",
  v2: "identity-v2.md",
  v3: "identity-v3.md",
};

const loadedFiles: string[] = [];

export function getAmazonPromptPath(version: string): string {
  const relativePath = AMAZON_IDENTITY_PATHS[version];
  if (!relativePath) {
    throw new Error(`Unsupported Amazon prompt version: ${version}`);
  }
  return relativePath;
}

function loadPrivateListingPrompt(relativePath: string): string {
  const absolutePath = path.join(
    process.cwd(),
    "src/private/prompts/listing",
    relativePath
  );
  const content = readFileSync(absolutePath, "utf8");
  const displayPath = `src/private/prompts/listing/${relativePath}`;
  if (!loadedFiles.includes(displayPath)) {
    loadedFiles.push(displayPath);
  }
  return content;
}

function logPromptVersionDebug(
  marketplace: string,
  version: string,
  relativePath: string
): void {
  if (process.env.DEBUG_PROMPT_VERSION !== "true") {
    return;
  }

  const divider = "=".repeat(50);
  console.log(`
${divider}
[PROMPT VERSION]
${divider}

${marketplace}: ${version}

file:
src/private/prompts/listing/${relativePath}

${divider}

[LOADED PROMPT FILES]

${loadedFiles.map((entry) => `* ${entry}`).join("\n")}

${divider}
`);
}

/**
 * Who the model is in this call and what its overall job is.
 *
 * Prompt body is loaded from versioned markdown under `src/private/prompts/listing`.
 */
const amazonIdentityPath = getAmazonPromptPath(DEFAULT_AMAZON_PROMPT_VERSION);
const amazonIdentityContent = loadPrivateListingPrompt(amazonIdentityPath);
logPromptVersionDebug(
  "amazon",
  DEFAULT_AMAZON_PROMPT_VERSION,
  amazonIdentityPath
);

export const semanticIdentityLayer: PromptLayer = {
  id: "semantic-identity",
  priority: 10,
  content: amazonIdentityContent,
};
