import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { generateTextMock } = vi.hoisted(() => ({
  generateTextMock: vi.fn(),
}));

vi.mock("ai", () => ({
  generateText: generateTextMock,
}));

vi.mock("@/lib/listing-queue/model-resolver", () => ({
  getWorkflowGenerateModel: vi.fn(() => "mock-search-terms-relevance-model"),
}));

import {
  parseRelevanceDetectionOutput,
  runRelevanceDetection,
} from "@/lib/listing-queue/search-term-relevance-builder";

describe("parseRelevanceDetectionOutput", () => {
  const pool = [
    "seatbelt extender",
    "boys belt",
    "canvas belt",
    "black white belt",
  ];

  it("parses irrelevantKeywords with pool-canonical casing", () => {
    const raw = JSON.stringify({
      irrelevantKeywords: ["seatbelt extender", "boys belt"],
    });

    const { detection, parserWarnings } = parseRelevanceDetectionOutput(
      raw,
      pool
    );

    expect(detection.irrelevantKeywords).toEqual([
      "seatbelt extender",
      "boys belt",
    ]);
    expect(parserWarnings).toHaveLength(0);
  });

  it("case-insensitively dedupes and keeps pool-canonical casing", () => {
    const raw = JSON.stringify({
      irrelevantKeywords: ["boys belt", "Boys Belt"],
    });

    const { detection } = parseRelevanceDetectionOutput(raw, pool);

    expect(detection.irrelevantKeywords).toEqual(["boys belt"]);
  });

  it("drops hallucinated rewritten keywords with non_pool_keyword warning", () => {
    const raw = JSON.stringify({
      irrelevantKeywords: ["black and white belt"],
    });

    const { detection, parserWarnings } = parseRelevanceDetectionOutput(
      raw,
      pool
    );

    expect(detection.irrelevantKeywords).toEqual([]);
    expect(parserWarnings).toEqual([
      {
        source: "parser",
        code: "non_pool_keyword",
        detail: { term: "black and white belt" },
      },
    ]);
    expect(detection.warnings).toContain("non_pool_keyword");
  });

  it("ignores unknown fields and non-string array entries", () => {
    const raw = JSON.stringify({
      irrelevantKeywords: ["seatbelt extender", { term: "boys belt" }],
      confidence: 0.9,
      analysis: ["foo"],
      relevant: ["canvas belt"],
    });

    const { detection } = parseRelevanceDetectionOutput(raw, pool);

    expect(detection.irrelevantKeywords).toEqual(["seatbelt extender"]);
  });

  it("returns empty result when JSON parse fails", () => {
    const { detection, parserWarnings } = parseRelevanceDetectionOutput(
      "not json",
      pool
    );

    expect(detection.irrelevantKeywords).toEqual([]);
    expect(detection.warnings).toContain("search_term_parse_failed");
    expect(parserWarnings.some((w) => w.code === "search_term_parse_failed")).toBe(
      true
    );
  });

  it("treats non-array irrelevantKeywords as empty", () => {
    const raw = JSON.stringify({
      irrelevantKeywords: "seatbelt extender",
    });

    const { detection } = parseRelevanceDetectionOutput(raw, pool);

    expect(detection.irrelevantKeywords).toEqual([]);
  });
});

describe("runRelevanceDetection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns RelevanceDetectionResult from a mocked LLM call", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        irrelevantKeywords: ["seatbelt extender"],
      }),
    });

    const result = await runRelevanceDetection({
      productInfo: "Boys canvas western belt with metal buckle.",
      marketplace: "US",
      browseNode: "Women's Belts",
      candidates: ["seatbelt extender", "boys belt", "canvas belt"],
    });

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result.detection.irrelevantKeywords).toEqual(["seatbelt extender"]);
    expect(result.rawResponse).toContain("seatbelt extender");
    expect(result.warnings).toHaveLength(0);
  });
});
