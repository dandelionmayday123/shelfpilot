import { describe, expect, it } from "vitest";
import type { KeywordUniverseItem } from "@/lib/listing-queue/keyword-universe";
import { optimizeSearchTerms } from "@/lib/listing-queue/search-term-optimizer";
import type {
  BrandIpDetectionResult,
  RelevanceDetectionResult,
} from "@/lib/listing-queue/search-term-types";
import { removeBrandIpFromUniverse } from "@/lib/listing-queue/search-term-optimizer";

function universe(...items: Array<[string, number?]>): KeywordUniverseItem[] {
  return items.map(([keyword, searchVolume]) => ({
    keyword,
    ...(searchVolume !== undefined ? { searchVolume } : {}),
  }));
}

function detection(
  detectedBrands: string[] = [],
  detectedIPTerms: string[] = []
): BrandIpDetectionResult {
  return { detectedBrands, detectedIPTerms };
}

function relevance(irrelevantKeywords: string[] = []): RelevanceDetectionResult {
  return { irrelevantKeywords };
}

describe("optimizeSearchTerms", () => {
  it("removes detected brand keywords case-insensitively with universe casing", () => {
    const result = optimizeSearchTerms(
      universe(
        ["Nike Belt", 1000],
        ["boys belt", 800],
        ["gucci belt", 600]
      ),
      detection(["nike belt"], ["gucci belt"])
    );

    expect(result.excludedByBrand).toEqual(["Nike Belt"]);
    expect(result.excludedByIp).toEqual(["gucci belt"]);
    expect(result.excludedByRelevance).toEqual([]);
    expect(result.filteredKeywords).toEqual(["boys belt"]);
  });

  it("removes detected IP keywords", () => {
    const result = optimizeSearchTerms(
      universe(["spiderman belt", 900], ["canvas belt", 700]),
      detection([], ["spiderman belt"])
    );

    expect(result.excludedByBrand).toEqual([]);
    expect(result.excludedByIp).toEqual(["spiderman belt"]);
    expect(result.excludedByRelevance).toEqual([]);
    expect(result.filteredKeywords).toEqual(["canvas belt"]);
  });

  it("removes mixed brand and IP keywords while preserving volume order", () => {
    const result = optimizeSearchTerms(
      universe(
        ["nike belt", 1200],
        ["spiderman belt", 1000],
        ["boys belt", 800],
        ["gucci belt", 600],
        ["canvas belt", 400]
      ),
      detection(["nike belt", "gucci belt"], ["spiderman belt"])
    );

    expect(result.excludedByBrand).toEqual(["nike belt", "gucci belt"]);
    expect(result.excludedByIp).toEqual(["spiderman belt"]);
    expect(result.excludedByRelevance).toEqual([]);
    expect(result.filteredKeywords).toEqual(["boys belt", "canvas belt"]);
  });

  it("passes all keywords through when detection is empty", () => {
    const items = universe(["boys belt", 800], ["canvas belt", 400]);
    const result = optimizeSearchTerms(items, detection());

    expect(result.excludedByBrand).toEqual([]);
    expect(result.excludedByIp).toEqual([]);
    expect(result.excludedByRelevance).toEqual([]);
    expect(result.filteredKeywords).toEqual(["boys belt", "canvas belt"]);
    expect(result.packResult.includedKeywords).toEqual([
      "boys belt",
      "canvas belt",
    ]);
  });

  it("removes irrelevant keywords after brand/ip removal", () => {
    const items = universe(
      ["nike belt", 1200],
      ["harley quinn belt", 1000],
      ["seatbelt extender", 900],
      ["canvas belt", 800],
      ["women belt", 700]
    );

    const result = optimizeSearchTerms(
      items,
      detection(["nike belt"], ["harley quinn belt"]),
      relevance(["seatbelt extender"])
    );

    expect(result.excludedByBrand).toEqual(["nike belt"]);
    expect(result.excludedByIp).toEqual(["harley quinn belt"]);
    expect(result.excludedByRelevance).toEqual(["seatbelt extender"]);
    expect(result.filteredKeywords).toEqual(["canvas belt", "women belt"]);
  });

  it("exposes post-brand/ip candidates via removeBrandIpFromUniverse", () => {
    const items = universe(
      ["nike belt", 1200],
      ["harley quinn belt", 1000],
      ["canvas belt", 800]
    );

    const removed = removeBrandIpFromUniverse(
      items,
      detection(["nike belt"], ["harley quinn belt"])
    );

    expect(removed.excludedByBrand).toEqual(["nike belt"]);
    expect(removed.excludedByIp).toEqual(["harley quinn belt"]);
    expect(removed.candidates).toEqual(["canvas belt"]);
  });

  it("packs remaining keywords within the 250-byte limit", () => {
    const keywords = Array.from({ length: 40 }, (_, index) => `keyword-${index}`);
    const items = keywords.map((keyword, index) => ({
      keyword,
      searchVolume: 1000 - index,
    }));

    const result = optimizeSearchTerms(items, detection());

    expect(result.filteredKeywords).toEqual(keywords);
    expect(result.packResult.byteCount).toBeLessThanOrEqual(250);
    expect(result.packResult.includedCount).toBeGreaterThan(0);
    expect(result.packResult.excludedCount).toBeGreaterThan(0);
    expect(result.packResult.includedCount + result.packResult.excludedCount).toBe(
      keywords.length
    );
    expect(new Set(result.packResult.packed.split(" ")).size).toBe(
      result.packResult.packed.split(" ").length
    );
  });
});
