/**
 * Relevance Audit Report — Layer 2 full or fixture run with Markdown + JSON output.
 *
 * Usage (CSV + Brand/IP + Relevance, production-like):
 *   CSV_PATH="tests/西柚关键词-表格.csv" pnpm tsx scripts/debug-relevance-audit.ts
 *
 * Usage (candidates fixture only, skip Brand/IP):
 *   pnpm tsx scripts/debug-relevance-audit.ts
 *
 * Optional env:
 *   PRODUCT_INFO    — default women's belt fixture
 *   BROWSE_NODE     — default Women's Belts
 *   MARKETPLACE     — default US
 *   CANDIDATES_JSON — override candidate array; skips CSV/Brand/IP when set
 *   SKIP_BRAND_IP   — "true" to use CANDIDATES_JSON or fixture without Layer 1
 *   REPORT_DIR      — write reports under this dir (default: reports/relevance-audit)
 *   REPORT_PREFIX   — filename prefix (default: relevance-audit)
 */

import { config as loadEnv } from "dotenv";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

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

const FIXTURE_CANDIDATES = [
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

function resolvePath(raw: string): string {
  return path.isAbsolute(raw) ? raw : path.join(process.cwd(), raw);
}

async function resolveCandidates(input: {
  productInfo: string;
  marketplace: string;
  selectedHeaders: string[];
  promptRows: import("@/lib/queue/job-types").RawKeywordPromptRow[];
}): Promise<{
  candidates: string[];
  source: string;
}> {
  if (process.env.CANDIDATES_JSON?.trim()) {
    return {
      candidates: JSON.parse(process.env.CANDIDATES_JSON) as string[],
      source: "CANDIDATES_JSON",
    };
  }

  if (process.env.SKIP_BRAND_IP === "true" || !process.env.CSV_PATH?.trim()) {
    return {
      candidates: FIXTURE_CANDIDATES,
      source: "fixture",
    };
  }

  const { buildKeywordUniverse } = await import(
    "@/lib/listing-queue/keyword-universe"
  );
  const { runBrandIpDetection } = await import(
    "@/lib/listing-queue/search-term-builder"
  );
  const { removeBrandIpFromUniverse } = await import(
    "@/lib/listing-queue/search-term-optimizer"
  );

  const universe = buildKeywordUniverse(
    input.promptRows,
    input.selectedHeaders
  );

  const brandIpResult = await runBrandIpDetection({
    productInfo: input.productInfo,
    marketplace: input.marketplace,
    promptRows: input.promptRows,
    selectedHeaders: input.selectedHeaders,
  });

  const { candidates, excludedByBrand, excludedByIp } = removeBrandIpFromUniverse(
    universe,
    brandIpResult.detection
  );

  console.log(
    `[relevance-audit] Layer 1 removed brand=${excludedByBrand.length} ip=${excludedByIp.length}`
  );

  return {
    candidates,
    source: `csv:${process.env.CSV_PATH}`,
  };
}

async function main(): Promise<void> {
  const { runRelevanceDetection } = await import(
    "@/lib/listing-queue/search-term-relevance-builder"
  );
  const {
    buildRelevanceAuditReport,
    formatRelevanceAuditReportMarkdown,
    persistRelevanceAuditReport,
  } = await import("@/lib/listing-queue/search-term-relevance-audit");
  const {
    getSearchTermsRelevancePromptPath,
    DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION,
  } = await import("@/lib/prompts/prompt-version");

  const productInfo = process.env.PRODUCT_INFO?.trim() || DEFAULT_PRODUCT_INFO;
  const marketplace = process.env.MARKETPLACE?.trim() || "US";
  const browseNode = process.env.BROWSE_NODE?.trim() || "Women's Belts";
  const promptVersion = DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION;
  const promptPath = getSearchTermsRelevancePromptPath(promptVersion);
  const generatedAt = new Date().toISOString();

  let promptRows: import("@/lib/queue/job-types").RawKeywordPromptRow[] = [];
  let selectedHeaders: string[] = [];

  const csvPathRaw = process.env.CSV_PATH?.trim();
  if (csvPathRaw && !process.env.CANDIDATES_JSON?.trim()) {
    const csvPath = resolvePath(csvPathRaw);
    const { importKeywordsFromCsv } = await import("@/lib/queue/keyword-import");
    const imported = importKeywordsFromCsv(
      readFileSync(csvPath, "utf8"),
      path.basename(csvPath)
    );
    promptRows = imported.promptRows;
    selectedHeaders = imported.selectedHeaders;
    console.log(
      `[relevance-audit] loaded ${promptRows.length} rows from ${csvPath}`
    );
  }

  const { candidates, source } = await resolveCandidates({
    productInfo,
    marketplace,
    promptRows,
    selectedHeaders,
  });

  console.log(
    `[relevance-audit] candidates=${candidates.length} source=${source} prompt=${promptPath}`
  );

  const result = await runRelevanceDetection({
    productInfo,
    marketplace,
    browseNode,
    candidates,
  });

  const report = buildRelevanceAuditReport(
    candidates,
    result.detection.irrelevantKeywords
  );

  const markdown = formatRelevanceAuditReportMarkdown(report, {
    generatedAt,
    marketplace,
    productInfo,
    browseNode,
    promptVersion: promptPath,
  });

  const persisted = persistRelevanceAuditReport({
    report,
    reportDir: process.env.REPORT_DIR?.trim(),
    prefix: process.env.REPORT_PREFIX?.trim() || "relevance-audit",
    meta: {
      generatedAt,
      marketplace,
      productInfo,
      browseNode,
      promptVersion: promptPath,
    },
    rawResponse: result.rawResponse,
    extraJson: {
      candidateSource: source,
      detectionWarnings: result.detection.warnings ?? [],
      pipelineWarnings: result.warnings.map((w) => ({
        source: w.source,
        code: w.code,
        detail: w.detail,
      })),
    },
  });

  console.log("\n--- LLM RAW (Layer 2) ---\n");
  console.log(result.rawResponse);

  console.log("\n--- RELEVANCE AUDIT (JSON) ---\n");
  console.log(JSON.stringify(report, null, 2));

  console.log("\n--- RELEVANCE AUDIT (Markdown) ---\n");
  console.log(markdown);

  console.log(`\n[relevance-audit] wrote ${persisted.jsonPath}`);
  console.log(`[relevance-audit] wrote ${persisted.mdPath}`);
  if (persisted.rawPath) {
    console.log(`[relevance-audit] wrote ${persisted.rawPath}`);
  }
}

main().catch((error) => {
  console.error("[relevance-audit] failed:", error);
  process.exit(1);
});
