import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { generateTextMock, upsertMock } = vi.hoisted(() => ({
  generateTextMock: vi.fn(),
  upsertMock: vi.fn(),
}));

vi.mock("ai", () => ({
  generateText: generateTextMock,
}));

vi.mock("@/lib/listing-queue/model-resolver", () => ({
  getWorkflowGenerateModel: vi.fn(() => "mock-search-terms-model"),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    entityDictionary: {
      upsert: upsertMock,
    },
  },
}));

import {
  parseBrandIpDetectionOutput,
  parseSearchTermSelectionOutput,
  runBrandIpDetection,
  runSearchTermSelection,
} from "@/lib/listing-queue/search-term-builder";

describe("parseBrandIpDetectionOutput", () => {
  const pool = ["Nike Belt", "gucci belt", "spiderman belt", "boys belt"];

  it("parses detectedBrands and detectedIPTerms from pool keywords", () => {
    const raw = JSON.stringify({
      detectedBrands: ["nike belt", "gucci belt"],
      detectedIPTerms: ["spiderman belt"],
    });

    const { detection, parserWarnings } = parseBrandIpDetectionOutput(raw, pool);

    expect(detection.detectedBrands).toEqual(["Nike Belt", "gucci belt"]);
    expect(detection.detectedIPTerms).toEqual(["spiderman belt"]);
    expect(parserWarnings).toHaveLength(0);
  });

  it("case-insensitively dedupes and keeps pool-canonical casing", () => {
    const raw = JSON.stringify({
      detectedBrands: ["Nike Belt", "nike belt"],
      detectedIPTerms: [],
    });

    const { detection } = parseBrandIpDetectionOutput(raw, pool);

    expect(detection.detectedBrands).toEqual(["Nike Belt"]);
  });

  it("drops non-pool keywords with non_pool_keyword warning", () => {
    const raw = JSON.stringify({
      detectedBrands: ["adjustable belt"],
      detectedIPTerms: ["spiderman belt", "phantom ip belt"],
    });

    const { detection, parserWarnings } = parseBrandIpDetectionOutput(raw, pool);

    expect(detection.detectedBrands).toEqual([]);
    expect(detection.detectedIPTerms).toEqual(["spiderman belt"]);
    expect(parserWarnings.filter((w) => w.code === "non_pool_keyword")).toHaveLength(
      2
    );
    expect(detection.warnings).toContain("non_pool_keyword");
  });

  it("ignores legacy fields selectedKeywords, excludedTerms, and confidence objects", () => {
    const raw = JSON.stringify({
      selectedKeywords: ["boys belt"],
      detectedBrands: [{ term: "Nike", confidence: 0.95 }],
      detectedIPTerms: ["spiderman belt"],
      excludedTerms: [{ term: "best belt", reason: "subjective_claim" }],
      confidence: 0.9,
      extraField: "ignored",
    });

    const { detection } = parseBrandIpDetectionOutput(raw, pool);

    expect(detection.detectedBrands).toEqual([]);
    expect(detection.detectedIPTerms).toEqual(["spiderman belt"]);
  });

  it("returns empty arrays when JSON parse fails", () => {
    const { detection, parserWarnings } = parseBrandIpDetectionOutput(
      "not json",
      pool
    );

    expect(detection.detectedBrands).toEqual([]);
    expect(detection.detectedIPTerms).toEqual([]);
    expect(detection.warnings).toContain("search_term_parse_failed");
    expect(parserWarnings.some((w) => w.code === "search_term_parse_failed")).toBe(
      true
    );
  });

  it("treats non-array detected fields as empty", () => {
    const raw = JSON.stringify({
      detectedBrands: "nike belt",
      detectedIPTerms: null,
    });

    const { detection } = parseBrandIpDetectionOutput(raw, pool);

    expect(detection.detectedBrands).toEqual([]);
    expect(detection.detectedIPTerms).toEqual([]);
  });
});

describe("parseSearchTermSelectionOutput", () => {
  const pool = ["garlic press", "garlic crusher", "garlic mincer"];

  it("parses selectedKeywords and coerces legacy detectedBrands strings", () => {
    const raw = JSON.stringify({
      selectedKeywords: ["garlic press", "garlic crusher"],
      detectedBrands: ["Stanley"],
      detectedIPTerms: [{ term: "Pokemon", confidence: 0.99 }],
      excludedTerms: [{ term: "best garlic press", reason: "subjective_claim" }],
    });

    const { selection, parserWarnings } = parseSearchTermSelectionOutput(
      raw,
      pool
    );

    expect(selection.selectedKeywords).toEqual(["garlic press", "garlic crusher"]);
    expect(selection.detectedBrands).toEqual([
      { term: "Stanley", confidence: 1 },
    ]);
    expect(selection.detectedIPTerms).toEqual([
      { term: "Pokemon", confidence: 0.99 },
    ]);
    expect(parserWarnings).toHaveLength(0);
  });

  it("drops non-pool keywords with non_pool_keyword warning", () => {
    const raw = JSON.stringify({
      selectedKeywords: ["garlic press", "phantom keyword"],
      detectedBrands: [],
      detectedIPTerms: [],
      excludedTerms: [],
    });

    const { selection, parserWarnings } = parseSearchTermSelectionOutput(
      raw,
      pool
    );

    expect(selection.selectedKeywords).toEqual(["garlic press"]);
    expect(parserWarnings.some((w) => w.code === "non_pool_keyword")).toBe(true);
    expect(selection.warnings).toContain("non_pool_keyword");
  });

  it("records invalid_confidence and invalid_reason warnings", () => {
    const raw = JSON.stringify({
      selectedKeywords: [],
      detectedBrands: [{ term: "Stanley", confidence: "high" }],
      detectedIPTerms: [],
      excludedTerms: [{ term: "foo", reason: "not_a_real_reason" }],
    });

    const { selection, parserWarnings } = parseSearchTermSelectionOutput(
      raw,
      pool
    );

    expect(selection.detectedBrands).toEqual([
      { term: "Stanley", confidence: 0.5 },
    ]);
    expect(selection.excludedTerms).toEqual([]);
    expect(parserWarnings.some((w) => w.code === "invalid_confidence")).toBe(
      true
    );
    expect(parserWarnings.some((w) => w.code === "invalid_reason")).toBe(true);
  });
});

describe("runBrandIpDetection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    upsertMock.mockResolvedValue({
      id: "ent_1",
      term: "nike belt",
      normalizedTerm: "nike belt",
      entityType: "brand",
      confidence: 1,
      seenCount: 1,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
      source: "search_terms",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  it("returns BrandIpDetectionResult from a mocked LLM call", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        detectedBrands: ["nike belt", "gucci belt"],
        detectedIPTerms: ["spiderman belt"],
      }),
    });

    const result = await runBrandIpDetection({
      productInfo: "Boys canvas belt",
      marketplace: "US",
      promptRows: [
        { 关键词: "nike belt", 月搜索量: "1200" },
        { 关键词: "gucci belt", 月搜索量: "800" },
        { 关键词: "spiderman belt", 月搜索量: "500" },
        { 关键词: "boys belt", 月搜索量: "300" },
      ],
      selectedHeaders: ["关键词", "月搜索量"],
    });

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result.detection.detectedBrands).toEqual(["nike belt", "gucci belt"]);
    expect(result.detection.detectedIPTerms).toEqual(["spiderman belt"]);
    expect(result.rawResponse).toContain("nike belt");
    expect(upsertMock).toHaveBeenCalledTimes(3);
    expect(upsertMock.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        create: expect.objectContaining({
          term: "nike belt",
          entityType: "brand",
          confidence: 1,
        }),
      })
    );
  });

  it("drops non-pool keywords and records warnings", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        detectedBrands: ["adjustable belt"],
        detectedIPTerms: [],
      }),
    });

    const result = await runBrandIpDetection({
      productInfo: "Boys canvas belt",
      marketplace: "US",
      promptRows: [{ 关键词: "boys belt", 月搜索量: "300" }],
      selectedHeaders: ["关键词", "月搜索量"],
    });

    expect(result.detection.detectedBrands).toEqual([]);
    expect(result.warnings.some((w) => w.code === "non_pool_keyword")).toBe(true);
    expect(upsertMock).not.toHaveBeenCalled();
  });
});

describe("runSearchTermSelection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    upsertMock.mockResolvedValue({
      id: "ent_1",
      term: "Stanley",
      normalizedTerm: "stanley",
      entityType: "brand",
      confidence: 1,
      seenCount: 1,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
      source: "search_terms",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  it("returns SearchTermSelectionResult from a mocked LLM call", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        selectedKeywords: ["garlic press"],
        detectedBrands: [{ term: "Stanley", confidence: 0.95 }],
        detectedIPTerms: [],
        excludedTerms: [],
        warnings: [],
      }),
    });

    const result = await runSearchTermSelection({
      productInfo: "Stainless steel garlic press",
      marketplace: "US",
      promptRows: [
        { 关键词: "garlic press", 月搜索量: "1200" },
        { 关键词: "garlic crusher", 月搜索量: "800" },
      ],
      selectedHeaders: ["关键词", "月搜索量"],
    });

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result.selection.selectedKeywords).toEqual(["garlic press"]);
    expect(result.selection.detectedBrands).toEqual([
      { term: "Stanley", confidence: 0.95 },
    ]);
    expect(result.raw).toContain("garlic press");
    expect(upsertMock).toHaveBeenCalled();
  });
});
