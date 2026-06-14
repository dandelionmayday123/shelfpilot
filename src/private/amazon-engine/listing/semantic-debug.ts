/**
 * Observability helper for the unified semantic listing pipeline.
 *
 * Replaces the legacy `planning-debug.ts` for new code. Anywhere the
 * pipeline degrades gracefully (parser fallback, partial recovery, missing
 * semantic fields, padded bullets, layer conflict, ...) a structured
 * warning flows through `emitWarning()`. The shape is stable so future
 * analytics can mine these events without a schema migration.
 *
 * Logging only — never throws, never blocks state advancement.
 */

export type SemanticWarningSource =
  | "parser"
  | "self_eval"
  | "prompt_assembler"
  | "pipeline";

export interface SemanticWarning {
  source: SemanticWarningSource;
  /** Stable, lowercase, snake-ish event code. Examples: */
  /// - "listing_padded"
  /// - "layer_conflict"
  /// - "revision_triggered"
  /// - "required_concept_missing"
  code: string;
  detail?: Record<string, unknown>;
}

export function emitWarning(warning: SemanticWarning): void {
  const detail = warning.detail ? ` ${JSON.stringify(warning.detail)}` : "";
  console.warn(`[SemanticPipeline:${warning.source}] ${warning.code}${detail}`);
}

/** Plain info log for healthy pipeline progress (no degradation). */
export function emitInfo(
  source: SemanticWarningSource,
  code: string,
  detail?: Record<string, unknown>
): void {
  const tail = detail ? ` ${JSON.stringify(detail)}` : "";
  console.log(`[SemanticPipeline:${source}] ${code}${tail}`);
}

/** Keyword CSV row counts for simplified-pipeline experiment verification. */
export function logKeywordRowCounts(input: {
  beforeFilter?: number;
  afterFilter?: number;
  sentToModel?: number;
}): void {
  if (input.beforeFilter !== undefined) {
    console.log(`[KEYWORD_ROWS_BEFORE_FILTER] ${input.beforeFilter}`);
  }
  if (input.afterFilter !== undefined) {
    console.log(`[KEYWORD_ROWS_AFTER_FILTER] ${input.afterFilter}`);
  }
  if (input.sentToModel !== undefined) {
    console.log(`[KEYWORD_ROWS_SENT_TO_MODEL] ${input.sentToModel}`);
  }
}

// ---------------------------------------------------------------------------
// Final assembled prompt debug (gated)
// ---------------------------------------------------------------------------

export type SemanticPromptDebugInput = {
  system: string;
  user: string;
  layers: { id: string; chars: number; priority: number }[];
  /** Layer conflict warnings from the assembler (if any). */
  layerConflicts?: { layer: string; conflictsWith: string }[];
};

/** True when `DEBUG_SEMANTIC_PROMPTS=true` — logs the exact LLM-bound prompt. */
export function isSemanticPromptDebugEnabled(): boolean {
  return process.env.DEBUG_SEMANTIC_PROMPTS === "true";
}

/**
 * Rough token estimate (~4 chars/token for Latin text). Advisory only;
 * actual model tokenization varies by provider and language.
 */
export function estimatePromptTokens(text: string): number {
  if (!text.length) {
    return 0;
  }
  return Math.ceil(text.length / 4);
}

export type FinalLlmInputSectionsDebugInput = {
  systemLayerIds: string[];
  userSectionIds: string[];
};

/**
 * Experiment benchmark log — which prompt modules/sections reach the model.
 * Gated on `DEBUG_SEMANTIC_PROMPTS=true`.
 */
export function logFinalLlmInputSections(
  input: FinalLlmInputSectionsDebugInput
): void {
  if (!isSemanticPromptDebugEnabled()) {
    return;
  }

  const divider = "=".repeat(50);

  console.log(`
${divider}
[FINAL_LLM_INPUT_SECTIONS]
${divider}

System Layers:
${input.systemLayerIds.map((id) => `* ${id}`).join("\n")}

User Sections:
${input.userSectionIds.map((id) => `* ${id}`).join("\n")}

${divider}
`);
}

/**
 * Logs the final assembled cognition context sent to `generateText`.
 * Call after assembly, constraints, and user-message build.
 */
// ---------------------------------------------------------------------------
// LLM response debug (gated)
// ---------------------------------------------------------------------------

const SEMANTIC_RESPONSE_PREVIEW_CHARS = 2000;

export type SemanticListingResponseLogInput = {
  label: string;
  text: string;
  finishReason?: string;
  /** Log full raw text (not just preview). Defaults to DEBUG_SEMANTIC_RESPONSE. */
  fullDump?: boolean;
};

/** True when `DEBUG_SEMANTIC_RESPONSE=true` — logs every model response. */
export function isSemanticResponseDebugEnabled(): boolean {
  return process.env.DEBUG_SEMANTIC_RESPONSE === "true";
}

/** Dump response preview/full on parse failure without enabling full debug. */
export function shouldLogSemanticListingResponseOnParseFailure(): boolean {
  return (
    isSemanticResponseDebugEnabled() ||
    process.env.DUMP_LLM_RAW_ON_PARSE_FAIL === "true"
  );
}

/**
 * Logs semantic-listing model output metadata and raw text (or preview).
 * Never throws.
 */
export function logSemanticListingResponse(
  input: SemanticListingResponseLogInput
): void {
  const { text, finishReason, label } = input;
  const textLength = text.length;
  const fullDump = input.fullDump ?? isSemanticResponseDebugEnabled();
  const divider = "=".repeat(50);

  console.log(`\n${divider}\n[LLM RESPONSE — ${label}]\n${divider}`);
  console.log(`textLength: ${textLength}`);
  console.log(`finishReason: ${finishReason ?? "(unknown)"}`);

  if (fullDump) {
    console.log(`\n--- raw text ---\n${text}\n--- end ---\n`);
  } else if (textLength > 0) {
    const shown = Math.min(SEMANTIC_RESPONSE_PREVIEW_CHARS, textLength);
    const preview = text.slice(0, shown);
    const truncated = textLength > SEMANTIC_RESPONSE_PREVIEW_CHARS;
    console.log(
      `\n--- preview (first ${shown} chars) ---\n${preview}${truncated ? "\n...(truncated in console; enable DEBUG_SEMANTIC_RESPONSE for full dump)" : ""}\n`
    );
  } else {
    console.log("\n(empty response)\n");
  }

  console.log(`${divider}\n`);
}

export function logSemanticPromptDebug(input: SemanticPromptDebugInput): void {
  if (!isSemanticPromptDebugEnabled()) {
    return;
  }

  const systemTokens = estimatePromptTokens(input.system);
  const userTokens = estimatePromptTokens(input.user);
  const totalTokens = systemTokens + userTokens;
  const enabledModules = input.layers.map((l) => l.id);

  const layerLines = input.layers
    .map(
      (layer, i) =>
        `${i + 1}. ${layer.id} (priority ${layer.priority}, ${layer.chars} chars, ~${Math.ceil(layer.chars / 4)} tokens)`
    )
    .join("\n");

  const conflictBlock =
    input.layerConflicts && input.layerConflicts.length > 0
      ? `\nLayer conflicts (advisory):\n${input.layerConflicts
          .map((c) => `- ${c.layer} ↔ ${c.conflictsWith}`)
          .join("\n")}\n`
      : "";

  const divider = "=".repeat(50);
  const fullPrompt = [
    "## SYSTEM (assembled layers, priority order)",
    input.system,
    "",
    "## USER (product, constraints, signals, revision)",
    input.user,
  ].join("\n");

  console.log(`
${divider}
[SEMANTIC PROMPT DEBUG]
${divider}

Estimated Tokens (heuristic):
  system: ~${systemTokens}
  user:   ~${userTokens}
  total:  ~${totalTokens}

Enabled Prompt Modules (${enabledModules.length}):
${enabledModules.map((id) => `  - ${id}`).join("\n")}

Prompt Layers (system, ordered):
${layerLines}
${conflictBlock}
---

## FULL ASSEMBLED PROMPT (exact LLM input)

${fullPrompt}

${divider}
`);
}
