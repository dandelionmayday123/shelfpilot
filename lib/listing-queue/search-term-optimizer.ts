import type { KeywordUniverseItem } from "./keyword-universe";
import { keywordLookupKey } from "./keywords";
import {
  packSearchTerms,
  type SearchTermPackResult,
} from "./search-term-packer";
import type {
  BrandIpDetectionResult,
  RelevanceDetectionResult,
  SearchTermOptimizeResult,
} from "./search-term-types";

function toLookupKeySet(keywords: string[]): Set<string> {
  const keys = new Set<string>();
  for (const keyword of keywords) {
    const key = keywordLookupKey(keyword);
    if (key) {
      keys.add(key);
    }
  }
  return keys;
}

export type BrandIpRemovalResult = {
  candidates: string[];
  excludedByBrand: string[];
  excludedByIp: string[];
};

/**
 * Remove detected brand/IP keywords from the universe.
 * Preserves universe order in `candidates`.
 */
export function removeBrandIpFromUniverse(
  universe: KeywordUniverseItem[],
  detection: BrandIpDetectionResult
): BrandIpRemovalResult {
  const brandKeys = toLookupKeySet(detection.detectedBrands);
  const ipKeys = toLookupKeySet(detection.detectedIPTerms);

  const candidates: string[] = [];
  const excludedByBrand: string[] = [];
  const excludedByIp: string[] = [];

  for (const item of universe) {
    const key = keywordLookupKey(item.keyword);
    if (!key) {
      continue;
    }

    if (brandKeys.has(key)) {
      excludedByBrand.push(item.keyword);
      continue;
    }

    if (ipKeys.has(key)) {
      excludedByIp.push(item.keyword);
      continue;
    }

    candidates.push(item.keyword);
  }

  return {
    candidates,
    excludedByBrand,
    excludedByIp,
  };
}

/**
 * Token-pack filtered keywords into the Amazon Search Terms field.
 * Scans the full pool in search-volume order; outputs unique lowercased tokens.
 */
function packFilteredKeywordsAsTokens(
  filteredKeywords: string[]
): SearchTermPackResult {
  return packSearchTerms(filteredKeywords);
}

/**
 * Deterministic Search Terms pipeline: brand/IP removal → relevance removal → token pack.
 * Universe order (search volume descending) is preserved; no near dedupe.
 */
export function optimizeSearchTerms(
  universe: KeywordUniverseItem[],
  detection: BrandIpDetectionResult,
  relevance?: RelevanceDetectionResult
): SearchTermOptimizeResult {
  const { candidates, excludedByBrand, excludedByIp } = removeBrandIpFromUniverse(
    universe,
    detection
  );

  const irrelevantKeys = toLookupKeySet(relevance?.irrelevantKeywords ?? []);
  const filteredKeywords: string[] = [];
  const excludedByRelevance: string[] = [];

  for (const keyword of candidates) {
    const key = keywordLookupKey(keyword);
    if (!key) {
      continue;
    }

    if (irrelevantKeys.has(key)) {
      excludedByRelevance.push(keyword);
      continue;
    }

    filteredKeywords.push(keyword);
  }

  return {
    filteredKeywords,
    excludedByBrand,
    excludedByIp,
    excludedByRelevance,
    packResult: packFilteredKeywordsAsTokens(filteredKeywords),
  };
}
