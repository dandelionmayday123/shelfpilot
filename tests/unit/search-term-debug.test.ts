import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isSearchTermBuilderDebugEnabled,
  logSearchTermBuilderSummary,
} from "@/lib/listing-queue/search-term-debug";

describe("search-term-debug", () => {
  const original = process.env.DEBUG_SEARCH_TERM_BUILDER;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.DEBUG_SEARCH_TERM_BUILDER;
    } else {
      process.env.DEBUG_SEARCH_TERM_BUILDER = original;
    }
    vi.restoreAllMocks();
  });

  it("is disabled unless DEBUG_SEARCH_TERM_BUILDER=true", () => {
    delete process.env.DEBUG_SEARCH_TERM_BUILDER;
    expect(isSearchTermBuilderDebugEnabled()).toBe(false);

    process.env.DEBUG_SEARCH_TERM_BUILDER = "true";
    expect(isSearchTermBuilderDebugEnabled()).toBe(true);
  });

  it("logs Search Term Builder Summary when debug is enabled", () => {
    process.env.DEBUG_SEARCH_TERM_BUILDER = "true";
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    logSearchTermBuilderSummary({
      candidateCount: 20,
      marketplace: "US",
      selection: {
        selectedKeywords: ["garlic press", "garlic crusher"],
        detectedBrands: [{ term: "Stanley", confidence: 0.9 }],
        detectedIPTerms: [{ term: "Pokemon", confidence: 0.95 }],
        excludedTerms: [],
        warnings: ["non_pool_keyword"],
      },
      pipelineWarnings: [
        { source: "parser", code: "non_pool_keyword", detail: { term: "x" } },
      ],
    });

    expect(logSpy).toHaveBeenCalledTimes(1);
    const output = String(logSpy.mock.calls[0]?.[0]);
    expect(output).toContain("[Search Term Builder Summary]");
    expect(output).toContain("candidateCount: 20");
    expect(output).toContain("selectedKeywordCount: 2");
    expect(output).toContain("detectedBrandCount: 1");
    expect(output).toContain("detectedIPCount: 1");
    expect(output).toContain("warningCount: 2");
  });

  it("does not log when debug is disabled", () => {
    delete process.env.DEBUG_SEARCH_TERM_BUILDER;
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    logSearchTermBuilderSummary({
      candidateCount: 5,
      selection: {
        selectedKeywords: [],
        detectedBrands: [],
        detectedIPTerms: [],
        excludedTerms: [],
      },
      pipelineWarnings: [],
    });

    expect(logSpy).not.toHaveBeenCalled();
  });
});
