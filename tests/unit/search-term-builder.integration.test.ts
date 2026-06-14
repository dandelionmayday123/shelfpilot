import { describe, expect, it, vi } from "vitest";
import type { RawKeywordPromptRow } from "@/lib/queue/job-types";
import type { DetectedEntity } from "@/lib/listing-queue/search-term-types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/compliance/persist-detected-entities", () => ({
  persistDetectedEntities: vi.fn(async () => ({
    upserted: 0,
    warnings: [],
  })),
}));

import { runSearchTermSelection } from "@/lib/listing-queue/search-term-builder";

const INTEGRATION_ENABLED =
  process.env.RUN_SEARCH_TERM_BUILDER_INTEGRATION === "true";

const KEYWORD_HEADER = "关键词";
const VOLUME_HEADER = "月搜索量";
const SELECTED_HEADERS = [KEYWORD_HEADER, VOLUME_HEADER];

/** Realistic garlic-press style universe with brand/IP/subjective noise terms. */
const GARLIC_PRESS_PROMPT_ROWS: RawKeywordPromptRow[] = [
  { [KEYWORD_HEADER]: "garlic press", [VOLUME_HEADER]: "14800" },
  { [KEYWORD_HEADER]: "garlic crusher", [VOLUME_HEADER]: "9200" },
  { [KEYWORD_HEADER]: "garlic mincer", [VOLUME_HEADER]: "6100" },
  { [KEYWORD_HEADER]: "stainless steel garlic press", [VOLUME_HEADER]: "5400" },
  { [KEYWORD_HEADER]: "garlic press tool", [VOLUME_HEADER]: "4800" },
  { [KEYWORD_HEADER]: "heavy duty garlic press", [VOLUME_HEADER]: "3600" },
  { [KEYWORD_HEADER]: "kitchen garlic press", [VOLUME_HEADER]: "2900" },
  { [KEYWORD_HEADER]: "manual garlic press", [VOLUME_HEADER]: "2400" },
  { [KEYWORD_HEADER]: "garlic press rocker", [VOLUME_HEADER]: "2100" },
  { [KEYWORD_HEADER]: "garlic press and slicer", [VOLUME_HEADER]: "1800" },
  { [KEYWORD_HEADER]: "best garlic press", [VOLUME_HEADER]: "5200" },
  { [KEYWORD_HEADER]: "stanley garlic press", [VOLUME_HEADER]: "4100" },
  { [KEYWORD_HEADER]: "pokemon kitchen gadget", [VOLUME_HEADER]: "1200" },
  { [KEYWORD_HEADER]: "nike running shoe", [VOLUME_HEADER]: "99000" },
  { [KEYWORD_HEADER]: "disney garlic press", [VOLUME_HEADER]: "800" },
  { [KEYWORD_HEADER]: "B08XYZ1234 accessory", [VOLUME_HEADER]: "300" },
  { [KEYWORD_HEADER]: "garlic press on sale", [VOLUME_HEADER]: "650" },
  { [KEYWORD_HEADER]: "premium quality garlic press", [VOLUME_HEADER]: "900" },
  { [KEYWORD_HEADER]: "garlic twister", [VOLUME_HEADER]: "1700" },
  { [KEYWORD_HEADER]: "garlic smasher", [VOLUME_HEADER]: "1500" },
];

function assertDetectedEntities(entities: DetectedEntity[]): void {
  for (const entity of entities) {
    expect(entity.term.trim().length).toBeGreaterThan(0);
    expect(typeof entity.confidence).toBe("number");
    expect(entity.confidence).toBeGreaterThanOrEqual(0);
    expect(entity.confidence).toBeLessThanOrEqual(1);
  }
}

describe.skipIf(!INTEGRATION_ENABLED)(
  "search-term-builder integration",
  () => {
    it(
      "runs a real LLM selection against a realistic keyword universe",
      async () => {
        const result = await runSearchTermSelection({
          productInfo: [
            "Stainless steel manual garlic press for home kitchen use.",
            "Ergonomic handle, easy squeeze, dishwasher safe.",
            "No brand affiliation with Stanley, Nike, Disney, or Pokemon.",
          ].join(" "),
          marketplace: "US",
          promptRows: GARLIC_PRESS_PROMPT_ROWS,
          selectedHeaders: SELECTED_HEADERS,
          brand: { name: "KitchenMate", placement: "start" },
        });

        expect(result.raw.trim().length).toBeGreaterThan(0);
        expect(result.selection.selectedKeywords.length).toBeGreaterThan(0);
        assertDetectedEntities(result.selection.detectedBrands);
        assertDetectedEntities(result.selection.detectedIPTerms);
        expect(Array.isArray(result.selection.warnings)).toBe(true);
        expect(Array.isArray(result.warnings)).toBe(true);

        console.log(
          JSON.stringify(
            {
              selectedKeywordCount: result.selection.selectedKeywords.length,
              detectedBrandCount: result.selection.detectedBrands.length,
              detectedIPCount: result.selection.detectedIPTerms.length,
              warningCount:
                (result.selection.warnings?.length ?? 0) + result.warnings.length,
              selectedKeywords: result.selection.selectedKeywords.slice(0, 8),
              detectedBrands: result.selection.detectedBrands,
              detectedIPTerms: result.selection.detectedIPTerms,
              warnings: result.selection.warnings,
            },
            null,
            2
          )
        );
      },
      180_000
    );
  }
);
