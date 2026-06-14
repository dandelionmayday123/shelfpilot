import "server-only";

import { generateText } from "ai";
import { getWorkflowGenerationOptions } from "@/config/workflow/stages";
import { persistDetectedEntities } from "@/lib/compliance/persist-detected-entities";
import { parseJsonFromLlmText } from "./json-parse-utils";
import { validatePoolKeywords } from "./pool-utils";
import { getWorkflowGenerateModel } from "./model-resolver";
import {
  assembleSearchTermPrompt,
  type SearchTermPromptInput,
} from "./search-term-prompt-assembler";
import { logSearchTermBuilderSummary } from "./search-term-debug";
import {
  logSearchTermLlmRaw,
  shouldLogSearchTermLlmRawOnParseFailure,
} from "./search-term-debug";
import { emitWarning, type SemanticWarning } from "./semantic-debug";
import type {
  BrandIpDetectionResult,
  DetectedEntity,
  SearchTermExcludedReason,
  SearchTermExcludedTerm,
  SearchTermSelectionResult,
} from "./search-term-types";

const VALID_EXCLUDED_REASONS = new Set<SearchTermExcludedReason>([
  "brand",
  "ip",
  "asin",
  "duplicate",
  "subjective_claim",
  "temporary_term",
  "stopword_only",
  "irrelevant",
  "low_value_redundant",
]);

export type RunBrandIpDetectionInput = SearchTermPromptInput & {
  snapshotJobId?: string;
};

export type BrandIpDetectionOutput = {
  detection: BrandIpDetectionResult;
  warnings: SemanticWarning[];
  rawResponse: string;
};

export function runBrandIpDetection(
  input: RunBrandIpDetectionInput
): Promise<BrandIpDetectionOutput> {
  return runBrandIpDetectionInternal(input);
}

/** @deprecated Workflow still calls this until Session 5. Use `runBrandIpDetection`. */
export type RunSearchTermSelectionInput = RunBrandIpDetectionInput;

/** @deprecated Replaced by `BrandIpDetectionOutput`. */
export type SearchTermSelectionOutput = {
  selection: SearchTermSelectionResult;
  raw: string;
  warnings: SemanticWarning[];
};

/** @deprecated Workflow still calls this until Session 5. Use `runBrandIpDetection`. */
export function runSearchTermSelection(
  input: RunSearchTermSelectionInput
): Promise<SearchTermSelectionOutput> {
  return runSearchTermSelectionInternal(input);
}

async function runBrandIpDetectionInternal(
  input: RunBrandIpDetectionInput
): Promise<BrandIpDetectionOutput> {
  const assembled = assembleSearchTermPrompt(input);
  const warnings: SemanticWarning[] = [...assembled.warnings];

  for (const w of assembled.warnings) {
    emitWarning(w);
  }

  const { text } = await generateText({
    model: getWorkflowGenerateModel("searchTerms"),
    ...getWorkflowGenerationOptions("searchTerms"),
    system: assembled.system,
    prompt: assembled.user,
  });

  const candidatePool = assembled.candidates.map((item) => item.keyword);
  const { detection, parserWarnings } = parseBrandIpDetectionOutput(
    text,
    candidatePool
  );
  warnings.push(...parserWarnings);

  for (const w of parserWarnings) {
    emitWarning(w);
  }

  if (
    shouldLogSearchTermLlmRawOnParseFailure() &&
    parserWarnings.some((w) => w.code === "search_term_parse_failed")
  ) {
    logSearchTermLlmRaw("Brand/IP Detection (Layer 1)", text);
  }

  const persistResult = await persistDetectedEntities({
    detectedBrands: keywordsToDetectedEntities(detection.detectedBrands),
    detectedIPTerms: keywordsToDetectedEntities(detection.detectedIPTerms),
  });

  if (persistResult.warnings.length > 0) {
    for (const code of persistResult.warnings) {
      warnings.push({
        source: "pipeline",
        code,
      });
      detection.warnings = [...(detection.warnings ?? []), code];
    }
  }

  logBrandIpDetectionSummary({
    candidateCount: assembled.candidates.length,
    detection,
    pipelineWarnings: warnings,
    marketplace: input.marketplace,
  });

  return { detection, warnings, rawResponse: text };
}

async function runSearchTermSelectionInternal(
  input: RunSearchTermSelectionInput
): Promise<SearchTermSelectionOutput> {
  const assembled = assembleSearchTermPrompt(input);
  const warnings: SemanticWarning[] = [...assembled.warnings];

  for (const w of assembled.warnings) {
    emitWarning(w);
  }

  const { text } = await generateText({
    model: getWorkflowGenerateModel("searchTerms"),
    ...getWorkflowGenerationOptions("searchTerms"),
    system: assembled.system,
    prompt: assembled.user,
  });

  const candidatePool = assembled.candidates.map((item) => item.keyword);
  const { selection, parserWarnings } = parseSearchTermSelectionOutput(
    text,
    candidatePool
  );
  warnings.push(...parserWarnings);

  for (const w of parserWarnings) {
    emitWarning(w);
  }

  const persistResult = await persistDetectedEntities({
    detectedBrands: selection.detectedBrands,
    detectedIPTerms: selection.detectedIPTerms,
  });

  if (persistResult.warnings.length > 0) {
    for (const code of persistResult.warnings) {
      warnings.push({
        source: "pipeline",
        code,
      });
      selection.warnings = [...(selection.warnings ?? []), code];
    }
  }

  logSearchTermBuilderSummary({
    candidateCount: assembled.candidates.length,
    selection,
    pipelineWarnings: warnings,
    marketplace: input.marketplace,
  });

  return { selection, raw: text, warnings };
}

export function parseBrandIpDetectionOutput(
  rawText: string,
  candidatePool: string[]
): {
  detection: BrandIpDetectionResult;
  parserWarnings: SemanticWarning[];
} {
  const parserWarnings: SemanticWarning[] = [];
  const resultWarnings: string[] = [];

  const parsed = parseJsonFromLlmText(rawText);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    parserWarnings.push({
      source: "parser",
      code: "search_term_parse_failed",
    });
    return {
      detection: emptyBrandIpDetectionResult(["search_term_parse_failed"]),
      parserWarnings,
    };
  }

  const record = parsed as Record<string, unknown>;
  const modelWarnings = coerceStringArray(record.warnings);

  const detectedBrands = applyPoolKeywordValidation(
    coerceStringArray(record.detectedBrands),
    candidatePool,
    parserWarnings,
    resultWarnings
  );
  const detectedIPTerms = applyPoolKeywordValidation(
    coerceStringArray(record.detectedIPTerms),
    candidatePool,
    parserWarnings,
    resultWarnings
  );

  return {
    detection: {
      detectedBrands,
      detectedIPTerms,
      warnings: [...modelWarnings, ...resultWarnings],
    },
    parserWarnings,
  };
}

export function parseSearchTermSelectionOutput(
  rawText: string,
  candidatePool: string[]
): {
  selection: SearchTermSelectionResult;
  parserWarnings: SemanticWarning[];
} {
  const parserWarnings: SemanticWarning[] = [];
  const resultWarnings: string[] = [];

  const parsed = parseJsonFromLlmText(rawText);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    parserWarnings.push({
      source: "parser",
      code: "search_term_parse_failed",
    });
    return {
      selection: emptySelectionResult(["search_term_parse_failed"]),
      parserWarnings,
    };
  }

  const record = parsed as Record<string, unknown>;
  const resolved = applyPoolKeywordValidation(
    coerceStringArray(record.selectedKeywords),
    candidatePool,
    parserWarnings,
    resultWarnings
  );

  const detectedBrands = coerceDetectedEntities(
    record.detectedBrands,
    parserWarnings,
    resultWarnings
  );
  const detectedIPTerms = coerceDetectedEntities(
    record.detectedIPTerms,
    parserWarnings,
    resultWarnings
  );
  const excludedTerms = coerceExcludedTerms(
    record.excludedTerms,
    parserWarnings,
    resultWarnings
  );
  const modelWarnings = coerceStringArray(record.warnings);

  return {
    selection: {
      selectedKeywords: resolved,
      detectedBrands,
      detectedIPTerms,
      excludedTerms,
      warnings: [...modelWarnings, ...resultWarnings],
    },
    parserWarnings,
  };
}

function keywordsToDetectedEntities(keywords: string[]): DetectedEntity[] {
  return keywords.map((term) => ({ term, confidence: 1 }));
}

function logBrandIpDetectionSummary(input: {
  candidateCount: number;
  detection: BrandIpDetectionResult;
  pipelineWarnings: SemanticWarning[];
  marketplace?: string;
}): void {
  if (process.env.DEBUG_SEARCH_TERM_BUILDER !== "true") {
    return;
  }

  const divider = "=".repeat(50);
  const marketplaceLine = input.marketplace
    ? `\nmarketplace: ${input.marketplace}`
    : "";

  console.log(`
${divider}
[Brand/IP Detection Summary]
${divider}${marketplaceLine}

candidateCount: ${input.candidateCount}
detectedBrandCount: ${input.detection.detectedBrands.length}
detectedIPCount: ${input.detection.detectedIPTerms.length}
warningCount: ${(input.detection.warnings?.length ?? 0) + input.pipelineWarnings.length}

detectedBrands:
${input.detection.detectedBrands
  .slice(0, 10)
  .map((k) => `* ${k}`)
  .join("\n") || "(none)"}

detectedIPTerms:
${input.detection.detectedIPTerms
  .slice(0, 10)
  .map((k) => `* ${k}`)
  .join("\n") || "(none)"}

warnings:
${[
  ...input.pipelineWarnings.map((w) => `* [${w.source}] ${w.code}`),
  ...(input.detection.warnings ?? []).map((w) => `* ${w}`),
]
  .slice(0, 20)
  .join("\n") || "(none)"}

${divider}
`);
}

function emptyBrandIpDetectionResult(
  warnings: string[] = []
): BrandIpDetectionResult {
  return {
    detectedBrands: [],
    detectedIPTerms: [],
    warnings,
  };
}

function applyPoolKeywordValidation(
  rawTerms: string[],
  candidatePool: string[],
  parserWarnings: SemanticWarning[],
  resultWarnings: string[]
): string[] {
  const { keywords, dropped } = validatePoolKeywords(rawTerms, candidatePool);

  for (const drop of dropped) {
    parserWarnings.push({
      source: "parser",
      code: drop.reason,
      detail: { term: drop.term },
    });
    resultWarnings.push(drop.reason);
  }

  return keywords;
}

function emptySelectionResult(warnings: string[] = []): SearchTermSelectionResult {
  return {
    selectedKeywords: [],
    detectedBrands: [],
    detectedIPTerms: [],
    excludedTerms: [],
    warnings,
  };
}

function coerceStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") {
      continue;
    }
    const trimmed = entry.trim();
    if (trimmed) {
      out.push(trimmed);
    }
  }
  return out;
}

function coerceDetectedEntities(
  raw: unknown,
  parserWarnings: SemanticWarning[],
  resultWarnings: string[]
): DetectedEntity[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const out: DetectedEntity[] = [];
  for (const entry of raw) {
    if (typeof entry === "string") {
      const term = entry.trim();
      if (term) {
        out.push({ term, confidence: 1 });
      }
      continue;
    }

    if (!entry || typeof entry !== "object") {
      continue;
    }

    const row = entry as Record<string, unknown>;
    const term = typeof row.term === "string" ? row.term.trim() : "";
    if (!term) {
      continue;
    }

    const confidence = coerceConfidence(
      row.confidence,
      term,
      parserWarnings,
      resultWarnings
    );
    out.push({ term, confidence });
  }

  return out;
}

function coerceExcludedTerms(
  raw: unknown,
  parserWarnings: SemanticWarning[],
  resultWarnings: string[]
): SearchTermExcludedTerm[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const out: SearchTermExcludedTerm[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const row = entry as Record<string, unknown>;
    const term = typeof row.term === "string" ? row.term.trim() : "";
    if (!term) {
      continue;
    }

    const reasonRaw = typeof row.reason === "string" ? row.reason.trim() : "";
    if (!VALID_EXCLUDED_REASONS.has(reasonRaw as SearchTermExcludedReason)) {
      parserWarnings.push({
        source: "parser",
        code: "invalid_reason",
        detail: { term, reason: reasonRaw },
      });
      resultWarnings.push("invalid_reason");
      continue;
    }

    const excluded: SearchTermExcludedTerm = {
      term,
      reason: reasonRaw as SearchTermExcludedReason,
    };

    if (row.confidence !== undefined) {
      excluded.confidence = coerceConfidence(
        row.confidence,
        term,
        parserWarnings,
        resultWarnings
      );
    }

    out.push(excluded);
  }

  return out;
}

function coerceConfidence(
  raw: unknown,
  term: string,
  parserWarnings: SemanticWarning[],
  resultWarnings: string[]
): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    parserWarnings.push({
      source: "parser",
      code: "invalid_confidence",
      detail: { term, confidence: raw },
    });
    if (!resultWarnings.includes("invalid_confidence")) {
      resultWarnings.push("invalid_confidence");
    }
    return 0.5;
  }
  return Math.min(1, Math.max(0, raw));
}
