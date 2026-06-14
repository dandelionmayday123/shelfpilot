import { describe, expect, it } from "vitest";
import { buildKeywordUniverse } from "@/lib/listing-queue/keyword-universe";
import { buildSearchTermCandidatePool } from "@/lib/listing-queue/search-term-candidate-pool";
import type { RawKeywordPromptRow } from "@/lib/queue/job-types";

const KEYWORD_HEADER = "关键词";
const VOLUME_HEADER = "月搜索量";
const SELECTED_HEADERS = [KEYWORD_HEADER, VOLUME_HEADER];

function makeRows(count: number): RawKeywordPromptRow[] {
  return Array.from({ length: count }, (_, i) => ({
    [KEYWORD_HEADER]: `keyword-${i}`,
    [VOLUME_HEADER]: String(count - i),
  }));
}

describe("buildSearchTermCandidatePool", () => {
  it("keeps all 500 keywords when under the default cap", () => {
    const universe = buildKeywordUniverse(makeRows(500), SELECTED_HEADERS);
    const result = buildSearchTermCandidatePool({ universe, maxCandidates: 1000 });

    expect(universe).toHaveLength(500);
    expect(result.stats).toEqual({
      originalCount: 500,
      candidateCount: 500,
      droppedCount: 0,
    });
    expect(result.candidates).toHaveLength(500);
  });

  it("keeps top 1000 by volume when universe has 1500 keywords", () => {
    const universe = buildKeywordUniverse(makeRows(1500), SELECTED_HEADERS);
    const result = buildSearchTermCandidatePool({ universe, maxCandidates: 1000 });

    expect(universe).toHaveLength(1500);
    expect(result.stats).toEqual({
      originalCount: 1500,
      candidateCount: 1000,
      droppedCount: 500,
    });
    expect(result.candidates).toHaveLength(1000);
    expect(result.candidates[0]?.keyword).toBe("keyword-0");
    expect(result.candidates[0]?.searchVolume).toBe(1500);
    expect(result.candidates[999]?.keyword).toBe("keyword-999");
    expect(result.candidates[999]?.searchVolume).toBe(501);
    expect(result.candidates.some((item) => item.keyword === "keyword-1000")).toBe(
      false
    );
  });
});

describe("buildKeywordUniverse", () => {
  it("keeps the highest search volume when keywords duplicate", () => {
    const promptRows: RawKeywordPromptRow[] = [
      { [KEYWORD_HEADER]: "Garlic Press", [VOLUME_HEADER]: "100" },
      { [KEYWORD_HEADER]: "garlic press", [VOLUME_HEADER]: "500" },
      { [KEYWORD_HEADER]: "  GARLIC PRESS  ", [VOLUME_HEADER]: "200" },
    ];

    const universe = buildKeywordUniverse(promptRows, SELECTED_HEADERS);

    expect(universe).toHaveLength(1);
    expect(universe[0]?.keyword).toBe("garlic press");
    expect(universe[0]?.searchVolume).toBe(500);
  });
});
