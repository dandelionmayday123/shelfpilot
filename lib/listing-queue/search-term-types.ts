import type { SearchTermPackResult } from "./search-term-packer";

/**
 * Layer 1 (LLM) — Brand/IP classifier output.
 * Values are full Keyword Universe phrases (string[]), not entity objects.
 */
export type BrandIpDetectionResult = {
  detectedBrands: string[];
  detectedIPTerms: string[];
  warnings?: string[];
};

/**
 * Layer 2 (LLM) — Product relevance classifier output.
 * Values are full candidate keyword phrases (string[]), not entity objects.
 */
export type RelevanceDetectionResult = {
  irrelevantKeywords: string[];
  warnings?: string[];
};

/**
 * Layers 3–5 (deterministic code) — brand/IP/relevance removal, then 250-byte pack.
 */
export type SearchTermOptimizeResult = {
  filteredKeywords: string[];
  excludedByBrand: string[];
  excludedByIp: string[];
  excludedByRelevance: string[];
  packResult: SearchTermPackResult;
};

export type EntityType = "brand" | "ip";

/**
 * @deprecated Detection now returns Universe keyword strings in `BrandIpDetectionResult`.
 * Retained for `persistDetectedEntities` and legacy `SearchTermsStage` until migration completes.
 */
export type DetectedEntity = {
  term: string;
  /** 0–1; parser should clamp out-of-range values. */
  confidence: number;
};

/**
 * @deprecated Exclusion moves to deterministic optimizer code (`SearchTermOptimizeResult`).
 * Retained for legacy parser and `SearchTermsStage` until migration completes.
 */
export type SearchTermExcludedReason =
  | "brand"
  | "ip"
  | "asin"
  | "duplicate"
  | "subjective_claim"
  | "temporary_term"
  | "stopword_only"
  | "irrelevant"
  | "low_value_redundant";

/**
 * @deprecated Exclusion moves to deterministic optimizer code.
 * Retained for legacy parser and `SearchTermsStage` until migration completes.
 */
export type SearchTermExcludedTerm = {
  term: string;
  reason: SearchTermExcludedReason;
  confidence?: number;
};

/**
 * @deprecated LLM keyword-selection path — replaced by `BrandIpDetectionResult` + `SearchTermOptimizeResult`.
 * Retained for `search-term-builder`, debug, and tests until migration completes.
 */
export type SearchTermSelectionResult = {
  selectedKeywords: string[];
  detectedBrands: DetectedEntity[];
  detectedIPTerms: DetectedEntity[];
  excludedTerms: SearchTermExcludedTerm[];
  warnings?: string[];
};
