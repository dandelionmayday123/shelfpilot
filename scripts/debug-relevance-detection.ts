/**
 * Local Relevance Detection (Layer 2) debug runner.
 *
 * Usage:
 *   pnpm tsx scripts/debug-relevance-detection.ts
 *
 * Prints `--- LLM RAW ---` with the model's full response (use to debug parse failures).
 *
 * Optional env:
 *   PRODUCT_INFO   — default women's belt fixture
 *   BROWSE_NODE    — default Women's Belts
 *   MARKETPLACE    — default US
 *   CANDIDATES_JSON — override candidate array JSON
 */

import { config as loadEnv } from "dotenv";
import { createRequire } from "node:module";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: false });

const require = createRequire(import.meta.url);
const Module = require("module") as typeof import("node:module");
const originalLoad = Module._load;
Module._load = function (
  request: string,
  parent: NodeModule,
  isMain: boolean
): unknown {
  if (request === "server-only") {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const DEFAULT_PRODUCT_INFO = ["Women's Belts", "Canvas Checkered Belt"].join(
  "\n"
);

const DEFAULT_CANDIDATES = [
  "seatbelt extender",
  "boys belt",
  "kids belt",
  "mens canvas belt",
  "plaid belt",
  "checkered belt",
  "black and white checkered belt",
  "checker belt",
  "canvas belt women",
  "fabric belt women",
  "cool belts",
  "streetwear belt",
  "plus size belts",
  "ratchet belt for women",
  "women belt",
  "boys checkered pants",
  "belt size chart",
];

async function main(): Promise<void> {
  const { assembleRelevancePrompt } = await import(
    "@/lib/listing-queue/search-term-relevance-assembler"
  );
  const { runRelevanceDetection } = await import(
    "@/lib/listing-queue/search-term-relevance-builder"
  );
  const { getSearchTermsRelevancePromptPath, DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION } =
    await import("@/lib/prompts/prompt-version");

  const productInfo = process.env.PRODUCT_INFO?.trim() || DEFAULT_PRODUCT_INFO;
  const marketplace = process.env.MARKETPLACE?.trim() || "US";
  const browseNode = process.env.BROWSE_NODE?.trim() || "Women's Belts";
  const candidates = process.env.CANDIDATES_JSON
    ? (JSON.parse(process.env.CANDIDATES_JSON) as string[])
    : DEFAULT_CANDIDATES;

  console.log(
    `[debug-relevance] prompt: ${getSearchTermsRelevancePromptPath(DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION)}`
  );

  const assembled = assembleRelevancePrompt({
    productInfo,
    marketplace,
    browseNode,
    candidates,
  });

  console.log("\n--- USER PROMPT ---\n");
  console.log(assembled.user);

  const result = await runRelevanceDetection({
    productInfo,
    marketplace,
    browseNode,
    candidates,
  });

  console.log("\n--- LLM RAW ---\n");
  console.log(result.rawResponse);

  console.log("\n--- PARSED ---\n");
  console.log(
    JSON.stringify(
      {
        irrelevantKeywords: result.detection.irrelevantKeywords,
        detectionWarnings: result.detection.warnings ?? [],
        pipelineWarnings: result.warnings.map((w) => ({
          source: w.source,
          code: w.code,
          detail: w.detail,
        })),
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
