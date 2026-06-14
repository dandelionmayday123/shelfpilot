import "server-only";

import { generateText } from "ai";
import { getWorkflowGenerationOptions } from "@/config/workflow/stages";
import { parseJsonFromLlmText } from "./json-parse-utils";
import { getWorkflowGenerateModel } from "./model-resolver";
import { validatePoolKeywords } from "./pool-utils";
import {
  assembleRelevancePrompt,
  type RelevancePromptInput,
} from "./search-term-relevance-assembler";
import {
  buildRelevanceAuditReport,
  formatRelevanceAuditReportMarkdown,
  isRelevanceAuditReportEnabled,
} from "./search-term-relevance-audit";
import {
  logSearchTermLlmRaw,
  shouldLogSearchTermLlmRawOnParseFailure,
} from "./search-term-debug";
import { emitWarning, type SemanticWarning } from "./semantic-debug";
import type { RelevanceDetectionResult } from "./search-term-types";

export type RunRelevanceDetectionInput = RelevancePromptInput;

export type RelevanceDetectionOutput = {
  detection: RelevanceDetectionResult;
  warnings: SemanticWarning[];
  rawResponse: string;
};

export function runRelevanceDetection(
  input: RunRelevanceDetectionInput
): Promise<RelevanceDetectionOutput> {
  return runRelevanceDetectionInternal(input);
}

async function runRelevanceDetectionInternal(
  input: RunRelevanceDetectionInput
): Promise<RelevanceDetectionOutput> {
  const assembled = assembleRelevancePrompt(input);
  const warnings: SemanticWarning[] = [];

  const { text } = await generateText({
    model: getWorkflowGenerateModel("searchTerms"),
    ...getWorkflowGenerationOptions("searchTerms"),
    system: assembled.system,
    prompt: assembled.user,
  });

  const { detection, parserWarnings } = parseRelevanceDetectionOutput(
    text,
    input.candidates
  );
  warnings.push(...parserWarnings);

  for (const w of parserWarnings) {
    emitWarning(w);
  }

  if (
    shouldLogSearchTermLlmRawOnParseFailure() &&
    parserWarnings.some((w) => w.code === "search_term_parse_failed")
  ) {
    logSearchTermLlmRaw("Relevance Detection (Layer 2)", text);
  }

  logRelevanceDetectionSummary({
    candidateKeywords: input.candidates,
    detection,
    pipelineWarnings: warnings,
    marketplace: input.marketplace,
    productInfo: input.productInfo,
    browseNode: input.browseNode,
  });

  return { detection, warnings, rawResponse: text };
}

export function parseRelevanceDetectionOutput(
  rawText: string,
  candidatePool: string[]
): {
  detection: RelevanceDetectionResult;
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
      detection: emptyRelevanceDetectionResult(["search_term_parse_failed"]),
      parserWarnings,
    };
  }

  const record = parsed as Record<string, unknown>;
  const modelWarnings = coerceStringArray(record.warnings);

  const irrelevantKeywords = applyPoolKeywordValidation(
    coerceStringArray(record.irrelevantKeywords),
    candidatePool,
    parserWarnings,
    resultWarnings
  );

  return {
    detection: {
      irrelevantKeywords,
      warnings: [...modelWarnings, ...resultWarnings],
    },
    parserWarnings,
  };
}

function emptyRelevanceDetectionResult(
  warnings: string[] = []
): RelevanceDetectionResult {
  return {
    irrelevantKeywords: [],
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

function logRelevanceDetectionSummary(input: {
  candidateKeywords: string[];
  detection: RelevanceDetectionResult;
  pipelineWarnings: SemanticWarning[];
  marketplace?: string;
  productInfo?: string;
  browseNode?: string;
}): void {
  if (!isRelevanceAuditReportEnabled()) {
    return;
  }

  const report = buildRelevanceAuditReport(
    input.candidateKeywords,
    input.detection.irrelevantKeywords
  );

  const markdown = formatRelevanceAuditReportMarkdown(report, {
    generatedAt: new Date().toISOString(),
    marketplace: input.marketplace,
    productInfo: input.productInfo,
    browseNode: input.browseNode,
  });

  console.log(`\n${markdown}\n`);

  const warningCount =
    (input.detection.warnings?.length ?? 0) + input.pipelineWarnings.length;
  if (warningCount > 0) {
    console.log(
      [
        "Relevance audit warnings:",
        ...input.pipelineWarnings.map((w) => `* [${w.source}] ${w.code}`),
        ...(input.detection.warnings ?? []).map((w) => `* ${w}`),
      ].join("\n")
    );
  }
}
