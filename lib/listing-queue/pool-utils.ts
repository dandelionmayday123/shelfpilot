import {
  keywordLookupKey,
  resolveSelectedKeywordsFromPool,
} from "./keywords";

export type PoolKeywordDropReason = "non_pool_keyword";

export type PoolKeywordDrop = {
  term: string;
  reason: PoolKeywordDropReason;
};

export type ValidatePoolKeywordsResult = {
  keywords: string[];
  dropped: PoolKeywordDrop[];
};

/**
 * Validate LLM-returned keywords against a candidate pool.
 * Drops non-pool terms, case-insensitively dedupes, and returns pool-canonical casing.
 */
export function validatePoolKeywords(
  rawKeywords: string[],
  candidatePool: string[]
): ValidatePoolKeywordsResult {
  const poolKeys = new Set(candidatePool.map((k) => keywordLookupKey(k)));
  const keywords: string[] = [];
  const dropped: PoolKeywordDrop[] = [];
  const seen = new Set<string>();

  for (const raw of rawKeywords) {
    const trimmed = raw.trim();
    if (!trimmed) {
      continue;
    }

    const key = keywordLookupKey(trimmed);
    if (!poolKeys.has(key)) {
      dropped.push({ term: trimmed, reason: "non_pool_keyword" });
      continue;
    }
    if (seen.has(key)) {
      continue;
    }

    const canon = resolveSelectedKeywordsFromPool([trimmed], candidatePool)[0];
    if (!canon) {
      continue;
    }

    seen.add(key);
    keywords.push(canon);
  }

  return { keywords, dropped };
}
