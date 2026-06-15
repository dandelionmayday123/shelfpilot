/**
 * Listing Queue System — domain types.
 *
 * The queue manages long-lived "listing jobs". A job moves through a
 * declarative state machine (see `job-states.ts`). Per-stage outputs are
 * persisted in `stageData` so the workflow is resumable.
 *
 * No AI logic here. The queue is a pure workflow infrastructure layer.
 */

import type {
  DetectedEntity,
  SearchTermExcludedTerm,
} from "@/lib/listing-queue/search-term-types";

export type JobState =
  | "draft"
  | "queued"
  | "processing_keywords"
  | "waiting_for_review"
  | "approved"
  | "generating"
  | "qa_review"
  | "completed"
  | "exported";

/**
 * Events that drive transitions. The state machine validates every event
 * against the current state; invalid events are rejected.
 */
export type JobEvent =
  | "submit"
  | "pick_up"
  | "keywords_done"
  | "approve"
  | "request_revision"
  | "start_generation"
  | "generation_done"
  | "qa_pass"
  | "qa_fail"
  | "export"
  | "cancel";

export type CompetitorReference = {
  id: string;
  title: string;
  content: string;
};

export type BrandTitlePlacement = "start" | "end";

export type BrandConfig = {
  name: string;
  placement: BrandTitlePlacement;
};

/** Per-stage outputs. Stored as a single JSON column for forward compatibility. */
export type StageData = {
  /** Listing generation output language (ISO-style short code). */
  outputLanguage?: string;
  /** Optional competitor listing references for SEO context. */
  competitorRefs?: CompetitorReference[];
  /** Soft target character count for generated listing titles. */
  titleCharacterCount?: number;
  /** Soft target character count for each generated bullet. */
  bulletCharacterCount?: number;
  /** Number of bullet slots to generate (hard constraint). */
  bulletCount?: number;
  /** Optional brand name and its placement in the listing title. */
  brand?: BrandConfig;
  /** Structured import from CSV — preserved through revision cycles. */
  keywordSource?: KeywordSourceStage;
  /**
   * User-supplied generation guidance: required terms, forbidden terms,
   * and title-required terms. Read by the semantic listing pipeline.
   */
  generationConstraints?: GenerationConstraints;
  /** Persisted semantic pipeline artifacts (`stageData.keywords` JSON key). */
  keywords?: SemanticArtifacts;
  listing?: ListingStage;
  /**
   * AI self-evaluation result from the latest unified semantic call.
   * Informational only — `selfEval.passed` is the only gating signal,
   * and even then only the revision retry is gated, not state advancement.
   */
  selfEval?: SelfEvalResult;
  qa?: QaStage;
  exportRef?: ExportStage;
  searchTerms?: SearchTermsStage;
};

/** User-selected outputs for a generation run (listing copy, search terms, or both). */
export type GenerationTargets = {
  listing: boolean;
  searchTerms: boolean;
};

export const DEFAULT_GENERATION_TARGETS: GenerationTargets = {
  listing: true,
  searchTerms: false,
};

export function parseGenerationTargets(raw: unknown): GenerationTargets | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return undefined;
  }
  const record = raw as Record<string, unknown>;
  const listing = record.listing === true;
  const searchTerms = record.searchTerms === true;
  if (!listing && !searchTerms) {
    return undefined;
  }
  return { listing, searchTerms };
}

export type SearchTermsStage = {
  selectedKeywords: string[];
  packed: string;
  byteCount: number;
  includedCount: number;
  excludedCount: number;
  includedKeywords: string[];
  excludedKeywords: string[];
  detectedBrands: DetectedEntity[];
  detectedIPTerms: DetectedEntity[];
  excludedTerms: SearchTermExcludedTerm[];
  warnings?: string[];
  generatedAt: string;
};

/** Hard user directives for listing generation. */
export interface GenerationConstraints {
  /** Hard — each term must appear somewhere in the listing. */
  mustInclude: string[];
  /** Hard — each term must not appear anywhere in the listing. */
  mustNotInclude: string[];
  /** Hard — each term must appear in the title. */
  titleRequired: string[];
}

export function emptyGenerationConstraints(): GenerationConstraints {
  return {
    mustInclude: [],
    mustNotInclude: [],
    titleRequired: [],
  };
}

/** Coerce persisted or API payloads into canonical constraint field names. */
export function coerceGenerationConstraints(
  raw: unknown
): GenerationConstraints | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return undefined;
  }
  const r = raw as Record<string, unknown>;
  const mustInclude = stringList(
    r.mustInclude ?? r.requiredConcepts
  );
  const mustNotInclude = stringList(
    r.mustNotInclude ?? r.forbidden
  );
  const titleRequired = stringList(r.titleRequired);
  const hasAnyInput =
    mustInclude.length > 0 ||
    mustNotInclude.length > 0 ||
    titleRequired.length > 0;
  if (!hasAnyInput) {
    return undefined;
  }
  return {
    mustInclude,
    mustNotInclude,
    titleRequired,
  };
}

function stringList(v: unknown): string[] {
  if (!Array.isArray(v)) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of v) {
    if (typeof entry !== "string") {
      continue;
    }
    const trimmed = entry.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export type KeywordImportStats = {
  importedRowCount: number;
  parsedKeywordCount: number;
  skippedRowCount: number;
  fileName?: string;
};

/** One CSV row for the LLM — keys are original CSV header names. */
export type RawKeywordPromptRow = Record<string, string>;

export type KeywordSourceStage = {
  importStats: KeywordImportStats;
  /** Original-header CSV rows for the LLM prompt (selector output). */
  promptRows: RawKeywordPromptRow[];
  /** Original CSV header names kept in the prompt, in column order. */
  selectedHeaders: string[];
  /**
   * @deprecated Pre-selector mapper rows on disk. Migrated to `promptRows` on read.
   */
  items?: LegacyKeywordSourceItem[];
};

/** Minimal legacy row shape — read-only migration from old keyword imports. */
export type LegacyKeywordSourceItem = {
  keyword: string;
  rawExtras?: Record<string, string>;
};

/**
 * Semantic pipeline artifacts persisted under the back-compat JSON key
 * `stageData.keywords`.
 */
export interface SemanticArtifacts {
  generatedAt: string;
  importStats?: KeywordImportStats;
  /** Original-header CSV rows injected into the LLM user prompt. */
  promptRows?: RawKeywordPromptRow[];
  selectedHeaders?: string[];
}

/** Modular prompt block metadata. */
export interface PromptLayer {
  id: string;
  priority?: number;
  conflictsWith?: string[];
  content: string;
}

export interface SelfEvalResult {
  /** Overall composite score (0-1). Informational only. */
  score: number;
  dimensions: {
    readability: number;
    naturalness: number;
    /** Higher = more stuffing risk; lower is better. */
    stuffingRisk: number;
  };
  /** `true` unless a listing-side hard failure occurred. */
  passed: boolean;
  revisionAdvice?: string;
}

export type ListingStage = {
  title: string;
  bullets: string[];
  titleZh?: string;
  bulletsZh?: string[];
  description: string;
  generatedAt: string;
};

export type QaStage = {
  passed: boolean;
  issues: string[];
  reviewedAt: string;
};

export type ExportStage = {
  exportedAt: string;
  destination: string;
};

export type JobListItemDTO = {
  id: string;
  title: string;
  marketplace: string;
  state: JobState;
  hasKeywords: boolean;
  hasListing: boolean;
  hasSearchTerms: boolean;
  createdAt: string;
  updatedAt: string;
};

export type JobDTO = {
  id: string;
  title: string;
  marketplace: string;
  productInfo: string;
  keywords: string;
  state: JobState;
  stageData: StageData;
  reviewNotes: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateJobInput = {
  title: string;
  marketplace: string;
  productInfo: string;
  keywords: string;
  keywordSource?: KeywordSourceStage;
  outputLanguage?: string;
  competitorRefs?: CompetitorReference[];
  titleCharacterCount?: number;
  bulletCharacterCount?: number;
  bulletCount?: number;
  brand?: BrandConfig;
  generationConstraints?: GenerationConstraints;
  /** Optional owning Product (「我的商品」) this job belongs to. */
  productId?: string;
};

export type UpdateJobFieldsInput = {
  title?: string;
  marketplace?: string;
  productInfo?: string;
  keywords?: string;
  reviewNotes?: string;
  stageData?: StageData;
};
