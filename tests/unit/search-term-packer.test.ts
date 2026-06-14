import { describe, expect, it } from "vitest";
import { packSearchTerms } from "@/lib/listing-queue/search-term-packer";

function packedTokens(packed: string): string[] {
  return packed.length === 0 ? [] : packed.split(" ");
}

function expectUniquePackedTokens(result: ReturnType<typeof packSearchTerms>): void {
  expect(result.includedTokenCount).toBe(packedTokens(result.packed).length);
  expect(new Set(packedTokens(result.packed)).size).toBe(result.includedTokenCount);
}

describe("packSearchTerms", () => {
  it("returns empty result for an empty array", () => {
    const result = packSearchTerms([]);

    expect(result).toEqual({
      packed: "",
      byteCount: 0,
      includedCount: 0,
      excludedCount: 0,
      includedTokenCount: 0,
      includedKeywords: [],
      excludedKeywords: [],
    });
  });

  describe("token packing", () => {
    it("removes stop words", () => {
      const result = packSearchTerms([
        "belt for women",
        "canvas and cloth belt",
        "web belt with buckle",
      ]);

      expect(result.packed).toBe("belt women canvas cloth web buckle");
      expect(result.packed).not.toMatch(/\b(for|and|with)\b/);
      expectUniquePackedTokens(result);
    });

    it("removes duplicate tokens across keywords", () => {
      const result = packSearchTerms([
        "canvas belt",
        "checkered belt",
        "canvas checkered belt",
      ]);

      expect(packedTokens(result.packed)).toEqual([
        "canvas",
        "belt",
        "checkered",
      ]);
      expect(result.includedKeywords).toEqual([
        "canvas belt",
        "checkered belt",
      ]);
      expect(result.excludedKeywords).toEqual(["canvas checkered belt"]);
      expectUniquePackedTokens(result);
    });

    it("deduplicates tokens case-insensitively", () => {
      const result = packSearchTerms([
        "Canvas Belt",
        "CANVAS belt",
        "checkered Belt",
      ]);

      expect(packedTokens(result.packed)).toEqual(["canvas", "belt", "checkered"]);
      expect(result.includedKeywords).toEqual(["Canvas Belt", "checkered Belt"]);
      expect(result.excludedKeywords).toEqual(["CANVAS belt"]);
      expectUniquePackedTokens(result);
    });

    it("deduplicates singular and plural variants with first-seen winning", () => {
      const singularFirst = packSearchTerms(["cool belt", "cool belts"]);
      expect(singularFirst.packed).toBe("cool belt");
      expect(singularFirst.includedKeywords).toEqual(["cool belt"]);
      expect(singularFirst.excludedKeywords).toEqual(["cool belts"]);
      expectUniquePackedTokens(singularFirst);

      const pluralFirst = packSearchTerms(["cool belts", "cool belt"]);
      expect(pluralFirst.packed).toBe("cool belts");
      expect(pluralFirst.includedKeywords).toEqual(["cool belts"]);
      expect(pluralFirst.excludedKeywords).toEqual(["cool belt"]);
      expectUniquePackedTokens(pluralFirst);
    });

    it("keeps byteCount at or below 250", () => {
      const keywords = Array.from({ length: 40 }, (_, index) => `keyword-${index}`);
      const result = packSearchTerms(keywords);

      expect(result.byteCount).toBeLessThanOrEqual(250);
      expect(result.byteCount).toBe(Buffer.byteLength(result.packed, "utf8"));
      expectUniquePackedTokens(result);
    });

    it("continues scanning keyword pool after duplicate-heavy phrases", () => {
      const keywords = [
        "belt belt belt",
        "belt for men",
        "boys belt",
        "canvas belt",
        "plaid belt women",
        "fabric belt women",
        "web belt women",
      ];

      const result = packSearchTerms(keywords);

      expect(packedTokens(result.packed)).toEqual([
        "belt",
        "men",
        "boys",
        "canvas",
        "plaid",
        "women",
        "fabric",
        "web",
      ]);
      expect(result.includedKeywords).toEqual([
        "belt belt belt",
        "belt for men",
        "boys belt",
        "canvas belt",
        "plaid belt women",
        "fabric belt women",
        "web belt women",
      ]);
      expect(result.excludedKeywords).toEqual([]);
      expect(result.includedCount + result.excludedCount).toBe(keywords.length);
      expectUniquePackedTokens(result);
    });

    it("populates includedTokenCount with the final unique token count", () => {
      const result = packSearchTerms([
        "ratchet belt for women",
        "checkered belt",
        "cool belts",
      ]);

      expect(result.includedTokenCount).toBe(5);
      expect(result.includedTokenCount).toBe(packedTokens(result.packed).length);
      expect(result.packed).toBe("ratchet belt women checkered cool");
    });
  });

  it("packs unique tokens in search-volume order with single spaces", () => {
    const result = packSearchTerms([
      "garlic press",
      "kitchen tool",
      "stainless steel",
    ]);

    expect(result.packed).toBe("garlic press kitchen tool stainless steel");
    expect(result.byteCount).toBe(Buffer.byteLength(result.packed, "utf8"));
    expect(result.includedCount).toBe(3);
    expect(result.excludedCount).toBe(0);
    expect(result.includedKeywords).toEqual([
      "garlic press",
      "kitchen tool",
      "stainless steel",
    ]);
    expect(result.excludedKeywords).toEqual([]);
    expectUniquePackedTokens(result);
  });

  it("counts UTF-8 multibyte characters by byte length", () => {
    const result = packSearchTerms(["中文", "关键词", "测试"]);

    expect(Buffer.byteLength("中文", "utf8")).toBe(6);
    expect(result.packed).toBe("中文 关键词 测试");
    expect(result.byteCount).toBe(Buffer.byteLength(result.packed, "utf8"));
    expect(result.includedKeywords).toEqual(["中文", "关键词", "测试"]);
    expectUniquePackedTokens(result);
  });

  it("includes tokens that fill the byte limit exactly", () => {
    const first = "a".repeat(120);
    const second = "b".repeat(129);
    const result = packSearchTerms([first, second]);

    expect(result.packed).toBe(`${first} ${second}`);
    expect(result.byteCount).toBe(250);
    expect(result.includedCount).toBe(2);
    expect(result.excludedCount).toBe(0);
    expectUniquePackedTokens(result);
  });

  it("skips overflowing tokens but still scans later keywords", () => {
    const first = "a".repeat(120);
    const second = "b".repeat(129);
    const third = "overflow";
    const result = packSearchTerms([first, second, third]);

    expect(result.includedKeywords).toEqual([first, second]);
    expect(result.excludedKeywords).toEqual([third]);
    expect(result.byteCount).toBe(250);
    expect(result.packed).toBe(`${first} ${second}`);
    expectUniquePackedTokens(result);
  });

  it("packs women's belt fixture with high byte utilization", () => {
    const keywords = [
      "emo belt",
      "thin black belt",
      "women",
      "canvas belt",
      "cool belts",
      "thick black belt",
      "ratchet belt for women",
      "cool belt",
      "womens ratchet belt",
      "checkered belt",
      "cloth belt",
      "rainbow belt",
      "ratchet belts for women",
      "canvas belt women",
      "streetwear belt",
      "polka dot belt",
      "fabric belt women",
      "web belt women",
      "utility belt women",
      "plaid belt",
      "checker belt",
      "black and white belt",
      "plus size belts",
      "skater belt",
      "funky belt",
      "y2k belt",
      "western belt women",
      "studded belt",
      "grommet belt",
      "chain belt",
      "wide belt women",
      "skinny belt",
      "dress belt women",
      "casual belt women",
      "belt for women",
      "ladies belt",
      "female belt",
      "waist belt",
      "hip belt",
      "fashion belt women",
    ];

    const result = packSearchTerms(keywords);

    expect(result.byteCount).toBeLessThanOrEqual(250);
    expect(result.byteCount).toBeGreaterThanOrEqual(240);
    expect(packedTokens(result.packed).filter((token) => token === "belt")).toHaveLength(
      1
    );
    expect(result.packed).not.toMatch(/\bfor\b/);
    expectUniquePackedTokens(result);
  });
});
