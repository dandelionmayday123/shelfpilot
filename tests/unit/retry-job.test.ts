import { describe, expect, it } from "vitest";
import { JOB_TITLE_MAX } from "@/lib/queue/job-limits";
import {
  buildCreateJobInputFromJob,
  buildRetryTitle,
} from "@/lib/queue/retry-job";
import type { JobDTO } from "@/lib/queue/job-types";

function makeJob(overrides: Partial<JobDTO> = {}): JobDTO {
  return {
    id: "job-1",
    title: "Summer dress",
    marketplace: "US",
    productInfo: "Light cotton dress",
    keywords: "dress,summer",
    state: "generating",
    stageData: {},
    reviewNotes: "",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("buildRetryTitle", () => {
  it("appends 重试 to a plain title", () => {
    expect(buildRetryTitle("Summer dress")).toBe("Summer dress重试");
  });

  it("trims trailing whitespace before appending", () => {
    expect(buildRetryTitle("Summer dress  ")).toBe("Summer dress重试");
  });

  it("appends 2 when the title already ends with 重试", () => {
    expect(buildRetryTitle("Summer dress重试")).toBe("Summer dress重试2");
  });

  it("truncates to JOB_TITLE_MAX while keeping the suffix when possible", () => {
    const base = "a".repeat(JOB_TITLE_MAX - 2);
    const result = buildRetryTitle(base);
    expect(result.length).toBe(JOB_TITLE_MAX);
    expect(result).toBe(`${base}重试`);
  });

  it("hard-truncates when the base title already fills JOB_TITLE_MAX", () => {
    const longBase = "a".repeat(JOB_TITLE_MAX);
    const result = buildRetryTitle(longBase);
    expect(result.length).toBe(JOB_TITLE_MAX);
    expect(result).toBe(longBase);
  });

  it("truncates when appending 2 to an already-suffixed title", () => {
    const base = `${"b".repeat(JOB_TITLE_MAX - 2)}重试`;
    expect(base.length).toBe(JOB_TITLE_MAX);
    const result = buildRetryTitle(base);
    expect(result.length).toBe(JOB_TITLE_MAX);
    expect(result).toBe(base);
  });
});

describe("buildCreateJobInputFromJob", () => {
  it("copies authoring fields from the source job", () => {
    const source = makeJob({
      title: "Original",
      marketplace: "DE",
      productInfo: "Product copy",
      keywords: "kw1,kw2",
      stageData: {
        outputLanguage: "de",
        titleCharacterCount: 200,
        bulletCharacterCount: 180,
        bulletCount: 5,
        competitorRefs: [{ id: "comp-1", title: "Comp", content: "Body" }],
        keywordSource: {
          importStats: {
            importedRowCount: 1,
            parsedKeywordCount: 1,
            skippedRowCount: 0,
          },
          promptRows: [{ keyword: "dress" }],
          selectedHeaders: ["keyword"],
        },
        generationConstraints: {
          mustInclude: ["cotton"],
          mustNotInclude: ["plastic"],
          titleRequired: ["summer"],
        },
        brand: { name: "Acme", placement: "start" },
      },
    });

    const input = buildCreateJobInputFromJob(source, "Original重试");

    expect(input).toEqual({
      title: "Original重试",
      marketplace: "DE",
      productInfo: "Product copy",
      keywords: "kw1,kw2",
      outputLanguage: "de",
      titleCharacterCount: 200,
      bulletCharacterCount: 180,
      bulletCount: 5,
      competitorRefs: [{ id: "comp-1", title: "Comp", content: "Body" }],
      keywordSource: source.stageData.keywordSource,
      generationConstraints: source.stageData.generationConstraints,
      brand: { name: "Acme", placement: "start" },
    });
  });

  it("does not copy listing, searchTerms, or semantic artifacts", () => {
    const source = makeJob({
      stageData: {
        outputLanguage: "en",
        keywords: {
          generatedAt: "2026-01-01T00:00:00.000Z",
          promptRows: [{ keyword: "dress" }],
        },
        listing: {
          title: "Generated title",
          bullets: ["Bullet 1"],
          description: "Desc",
          generatedAt: "2026-01-01T00:00:00.000Z",
        },
        searchTerms: {
          selectedKeywords: ["dress"],
          packed: "dress",
          byteCount: 5,
          includedCount: 1,
          excludedCount: 0,
          includedKeywords: ["dress"],
          excludedKeywords: [],
          detectedBrands: [],
          detectedIPTerms: [],
          excludedTerms: [],
          generatedAt: "2026-01-01T00:00:00.000Z",
        },
        selfEval: {
          score: 0.9,
          dimensions: {
            readability: 0.9,
            naturalness: 0.9,
            stuffingRisk: 0.1,
          },
          passed: true,
        },
      },
    });

    const input = buildCreateJobInputFromJob(source, "Clone");

    expect(input).toEqual({
      title: "Clone",
      marketplace: source.marketplace,
      productInfo: source.productInfo,
      keywords: source.keywords,
      outputLanguage: "en",
    });
    expect(input).not.toHaveProperty("listing");
    expect(input).not.toHaveProperty("searchTerms");
    expect(input.keywordSource).toBeUndefined();
    // Raw keyword text is preserved; semantic artifacts live only on stageData.keywords.
    expect(input.keywords).toBe("dress,summer");
  });

  it("omits optional fields when absent on the source job", () => {
    const input = buildCreateJobInputFromJob(makeJob(), "Retry title");

    expect(input).toEqual({
      title: "Retry title",
      marketplace: "US",
      productInfo: "Light cotton dress",
      keywords: "dress,summer",
    });
  });
});
