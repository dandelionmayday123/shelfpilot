import type { SearchTermSelectionResult } from "./search-term-types";
import type { SemanticWarning } from "./semantic-debug";

/** True when `DEBUG_SEARCH_TERM_BUILDER=true` — logs a post-run summary. */
export function isSearchTermBuilderDebugEnabled(): boolean {
  return process.env.DEBUG_SEARCH_TERM_BUILDER === "true";
}

/** Log full LLM raw text to the server/script console (use when debugging parse failures). */
export function logSearchTermLlmRaw(label: string, rawText: string): void {
  if (!isSearchTermBuilderDebugEnabled()) {
    return;
  }

  const divider = "=".repeat(50);
  console.log(`\n${divider}\n[LLM RAW — ${label}]\n${divider}\n`);
  console.log(rawText);
  console.log(`\n${divider}\n`);
}

export function shouldLogSearchTermLlmRawOnParseFailure(): boolean {
  return (
    isSearchTermBuilderDebugEnabled() ||
    process.env.DUMP_LLM_RAW_ON_PARSE_FAIL === "true"
  );
}

export type SearchTermBuilderSummaryInput = {
  candidateCount: number;
  selection: SearchTermSelectionResult;
  pipelineWarnings: SemanticWarning[];
  marketplace?: string;
};

export function logSearchTermBuilderSummary(
  input: SearchTermBuilderSummaryInput
): void {
  if (!isSearchTermBuilderDebugEnabled()) {
    return;
  }

  const selectedKeywordCount = input.selection.selectedKeywords.length;
  const detectedBrandCount = input.selection.detectedBrands.length;
  const detectedIPCount = input.selection.detectedIPTerms.length;
  const resultWarningCount = input.selection.warnings?.length ?? 0;
  const pipelineWarningCount = input.pipelineWarnings.length;
  const warningCount = resultWarningCount + pipelineWarningCount;

  const divider = "=".repeat(50);
  const marketplaceLine = input.marketplace
    ? `\nmarketplace: ${input.marketplace}`
    : "";

  console.log(`
${divider}
[Search Term Builder Summary]
${divider}${marketplaceLine}

candidateCount: ${input.candidateCount}
selectedKeywordCount: ${selectedKeywordCount}
detectedBrandCount: ${detectedBrandCount}
detectedIPCount: ${detectedIPCount}
warningCount: ${warningCount}

selectedKeywords (first 10):
${input.selection.selectedKeywords
  .slice(0, 10)
  .map((k) => `* ${k}`)
  .join("\n") || "(none)"}

detectedBrands:
${input.selection.detectedBrands
  .slice(0, 10)
  .map((e) => `* ${e.term} (${e.confidence})`)
  .join("\n") || "(none)"}

detectedIPTerms:
${input.selection.detectedIPTerms
  .slice(0, 10)
  .map((e) => `* ${e.term} (${e.confidence})`)
  .join("\n") || "(none)"}

warnings:
${[
  ...input.pipelineWarnings.map((w) => `* [${w.source}] ${w.code}`),
  ...(input.selection.warnings ?? []).map((w) => `* ${w}`),
]
  .slice(0, 20)
  .join("\n") || "(none)"}

${divider}
`);
}
