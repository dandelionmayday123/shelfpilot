/**
 * Column selection rules for keyword CSV imports.
 *
 * Categories are used only to decide which original CSV headers to keep
 * in the LLM prompt — headers are never renamed to unified field names.
 */

export type KeywordColumnCategory =
  | "keyword"
  | "traffic"
  | "searchVolume"
  | "rank"
  | "relevance";

export type CategoryRule = {
  /** Priority header aliases (original header text compared loosely). */
  aliases: string[];
  /**
   * Fallback when no alias matched: keep headers whose text contains any fragment.
   * Skipped entirely when at least one alias matched for this category.
   */
  contains?: string[];
  /**
   * Max columns to keep from `contains` fallback (CSV header order).
   * Only applies when alias matched zero columns. Defaults to `DEFAULT_CONTAINS_MAX`.
   */
  containsMax?: number;
};

/** Category resolution order — earlier categories claim headers first. */
export const KEYWORD_COLUMN_CATEGORY_ORDER: KeywordColumnCategory[] = [
  "keyword",
  "traffic",
  "searchVolume",
  "rank",
  "relevance",
];

export const KEYWORD_COLUMN_CATEGORIES: Record<
  KeywordColumnCategory,
  CategoryRule
> = {
  keyword: {
    aliases: ["流量词", "关键词", "搜索词", "keyword", "search term"],
    contains: ["词"],
    containsMax: 1,
  },
  traffic: {
    aliases: ["流量占比", "流量总和", "流量份额", "traffic share"],
    contains: ["流量"],
    containsMax: 3,
  },
  searchVolume: {
    aliases: ["月搜索量", "周平均搜索量", "搜索量", "search volume"],
    contains: ["搜索"],
    containsMax: 3,
  },
  rank: {
    aliases: ["ABA周排名", "周平均关键词排名", "ABA排名", "aba rank"],
    contains: ["排名"],
    containsMax: 3,
  },
  relevance: {
    aliases: ["相关性档位", "相关性得分", "relevance"],
    contains: ["相关"],
    containsMax: 3,
  },
};

/** Default `containsMax` when a category omits it. */
export const DEFAULT_CONTAINS_MAX = 3;

/**
 * Headers matching any pattern are excluded before alias / contains matching
 * (e.g. per-competitor ASIN breakdown columns from 西柚 exports).
 */
export const COLUMN_SELECTOR_DENY_PATTERNS: RegExp[] = [/^B[A-Z0-9]{9}-/i];

export function isDeniedColumnHeader(header: string): boolean {
  const trimmed = header.trim();
  if (!trimmed) {
    return true;
  }
  return COLUMN_SELECTOR_DENY_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/** Default keyword header label for plain-text keyword imports (no CSV). */
export const DEFAULT_KEYWORD_HEADER_LABEL =
  KEYWORD_COLUMN_CATEGORIES.keyword.aliases[0] ?? "关键词";

/** Lowercase + collapse whitespace, preserving CJK characters. */
export function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Permissive substring match (after normalization). Exact equality is a stronger signal. */
export function aliasMatches(header: string, alias: string): boolean {
  const h = normalizeHeader(header);
  const a = normalizeHeader(alias);
  if (!h || !a) {
    return false;
  }
  return h === a || h.includes(a);
}
