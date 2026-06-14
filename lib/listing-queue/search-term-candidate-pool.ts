import type { KeywordUniverseItem } from "./keyword-universe";

const parsedMax = Number(process.env.SEARCH_TERMS_MAX_CANDIDATES);

export const SEARCH_TERMS_MAX_CANDIDATES =
  Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : 1000;

export type CandidatePoolInput = {
  universe: KeywordUniverseItem[];
  maxCandidates?: number;
};

export type CandidatePoolStats = {
  originalCount: number;
  candidateCount: number;
  droppedCount: number;
};

export type CandidatePoolResult = {
  candidates: KeywordUniverseItem[];
  stats: CandidatePoolStats;
};

/**
 * Token protection layer: when the universe exceeds the cap, keep the top N
 * items (caller should pass a volume-sorted universe from buildKeywordUniverse).
 */
export function buildSearchTermCandidatePool(
  input: CandidatePoolInput
): CandidatePoolResult {
  const limit = input.maxCandidates ?? SEARCH_TERMS_MAX_CANDIDATES;
  const originalCount = input.universe.length;

  if (originalCount <= limit) {
    return {
      candidates: input.universe,
      stats: {
        originalCount,
        candidateCount: originalCount,
        droppedCount: 0,
      },
    };
  }

  const candidates = input.universe.slice(0, limit);
  return {
    candidates,
    stats: {
      originalCount,
      candidateCount: limit,
      droppedCount: originalCount - limit,
    },
  };
}
