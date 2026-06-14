/**
 * Local Search Terms debug runner.
 *
 * Usage:
 *   DEBUG_SEARCH_TERM_BUILDER=true CSV_PATH=tests/西柚关键词-表格\ 1.csv pnpm tsx scripts/debug-search-terms.ts
 *
 * Optional env:
 *   PRODUCT_INFO  — product context for the LLM (defaults to belt fixture copy)
 *   MARKETPLACE   — default US
 *   BRAND_NAME    — exclude brand in prompt (optional)
 */

import { config as loadEnv } from "dotenv";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: false });

type NodeModuleWithLoad = typeof import("node:module") & {
  _load(
    request: string,
    parent: NodeModule,
    isMain: boolean
  ): unknown;
};

const require = createRequire(import.meta.url);
const Module = require("module") as NodeModuleWithLoad;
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

const DEFAULT_PRODUCT_INFO = [
  "Elastic woven belt for boys and teens with checkered and plaid patterns.",
  "Black-and-white checker design for skate and casual outfits.",
  "Adjustable stretch fit; one size fits most youth waist sizes.",
  "Fabric belt without metal buckle branding from Vans, Disney, or Marvel.",
].join(" ");

function resolveCsvPath(raw: string): string {
  return path.isAbsolute(raw) ? raw : path.join(process.cwd(), raw);
}

async function main(): Promise<void> {
  const csvPathRaw = process.env.CSV_PATH?.trim();
  if (!csvPathRaw) {
    console.error("CSV_PATH is required, e.g. CSV_PATH=tests/foo.csv");
    process.exit(1);
  }

  const csvPath = resolveCsvPath(csvPathRaw);
  const csvText = readFileSync(csvPath, "utf8");

  const { importKeywordsFromCsv } = await import("@/lib/queue/keyword-import");
  const { runSearchTermSelection } = await import(
    "@/lib/listing-queue/search-term-builder"
  );

  const imported = importKeywordsFromCsv(csvText, path.basename(csvPath));
  if (imported.promptRows.length === 0) {
    console.error("No keyword rows parsed from CSV.");
    process.exit(1);
  }

  console.log(
    `[debug-search-terms] loaded ${imported.promptRows.length} prompt rows from ${csvPath}`
  );
  console.log(
    `[debug-search-terms] selected headers: ${imported.selectedHeaders.join(", ")}`
  );

  const productInfo = process.env.PRODUCT_INFO?.trim() || DEFAULT_PRODUCT_INFO;
  const marketplace = process.env.MARKETPLACE?.trim() || "US";
  const brandName = process.env.BRAND_NAME?.trim();

  const result = await runSearchTermSelection({
    productInfo,
    marketplace,
    promptRows: imported.promptRows,
    selectedHeaders: imported.selectedHeaders,
    ...(brandName
      ? { brand: { name: brandName, placement: "start" as const } }
      : {}),
  });

  const payload = {
    selectedKeywords: result.selection.selectedKeywords,
    detectedBrands: result.selection.detectedBrands,
    detectedIPTerms: result.selection.detectedIPTerms,
    excludedTerms: result.selection.excludedTerms,
    warnings: result.selection.warnings ?? [],
    pipelineWarnings: result.warnings.map((w) => ({
      source: w.source,
      code: w.code,
      detail: w.detail,
    })),
  };

  console.log("\n[Search Term Builder Result]\n");
  console.log(JSON.stringify(payload, null, 2));
}

main().catch((error) => {
  console.error("[debug-search-terms] failed:", error);
  process.exit(1);
});
