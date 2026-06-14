import "server-only";

import { generateText } from "ai";
import { getWorkflowGenerationOptions } from "@/config/workflow/stages";
import { getWorkflowGenerateModel } from "./model-resolver";
import {
  writePromptSnapshot,
  writeResponseSnapshot,
} from "./prompt-snapshot-export";
import {
  emitInfo,
  emitWarning,
  isSemanticResponseDebugEnabled,
  logFinalLlmInputSections,
  logSemanticListingResponse,
  logSemanticPromptDebug,
  shouldLogSemanticListingResponseOnParseFailure,
  type SemanticWarning,
} from "./semantic-debug";
import {
  assembleSemanticPrompt,
  type SemanticPromptInput,
} from "./semantic-prompt-assembler";

export interface RecoveredListing {
  title: string;
  bullets: string[];
  titleZh?: string;
  bulletsZh?: string[];
  description?: string;
}

export interface SemanticListingResult {
  listing: RecoveredListing;
  raw: string;
  warnings: SemanticWarning[];
}

export type RunSemanticListingInput = SemanticPromptInput & {
  /** Debug-only — used for prompt snapshot filenames; never affects generation. */
  snapshotJobId?: string;
};

export async function runSemanticListing(
  input: RunSemanticListingInput
): Promise<SemanticListingResult> {
  const assembled = assembleSemanticPrompt(input);
  const {
    system,
    user,
    warnings: promptWarnings,
    layers,
    systemLayerIds,
    userSectionIds,
  } = assembled;

  for (const w of promptWarnings) {
    emitWarning(w);
  }

  logSemanticPromptDebug({
    system,
    user,
    layers,
    layerConflicts: promptWarnings
      .filter((w) => w.code === "layer_conflict")
      .map((w) => ({
        layer: String(w.detail?.layer ?? ""),
        conflictsWith: String(w.detail?.conflictsWith ?? ""),
      }))
      .filter((c) => c.layer && c.conflictsWith),
  });

  logFinalLlmInputSections({
    systemLayerIds,
    userSectionIds,
  });

  const snapshotTimestamp = new Date().toISOString();
  try {
    await writePromptSnapshot({
      system,
      user,
      metadata: {
        ...(input.snapshotJobId ? { jobId: input.snapshotJobId } : {}),
        marketplace: input.marketplace,
        language: input.outputLanguage,
        timestamp: snapshotTimestamp,
      },
    });
  } catch (error) {
    emitWarning({
      source: "pipeline",
      code: "prompt_snapshot_write_failed",
      detail: {
        message: error instanceof Error ? error.message : String(error),
      },
    });
  }

  const pass: "initial" | "revision" = input.revisionAdvice?.trim()
    ? "revision"
    : "initial";
  const responseLabel =
    pass === "revision" ? "semantic-listing (revision)" : "semantic-listing";

  const { text, finishReason } = await generateText({
    model: getWorkflowGenerateModel("semanticListing"),
    ...getWorkflowGenerationOptions("semanticListing"),
    system,
    prompt: user,
  });

  const warnings: SemanticWarning[] = [...promptWarnings];
  const listing = padListing(
    parseListingOutput(text, warnings),
    input.operational.bulletCount,
    warnings
  );

  const parseDegraded =
    !isListingViable(listing) ||
    warnings.some(
      (w) =>
        w.source === "parser" &&
        (w.code === "partial_recovery_used" || w.code === "listing_not_viable")
    );

  const shouldLogResponse =
    isSemanticResponseDebugEnabled() ||
    (parseDegraded && shouldLogSemanticListingResponseOnParseFailure());

  if (shouldLogResponse) {
    logSemanticListingResponse({
      label: responseLabel,
      text,
      finishReason,
      fullDump: isSemanticResponseDebugEnabled(),
    });

    if (
      isSemanticResponseDebugEnabled() ||
      (parseDegraded && process.env.DUMP_LLM_RAW_ON_PARSE_FAIL === "true")
    ) {
      try {
        const responsePath = await writeResponseSnapshot({
          rawText: text,
          metadata: {
            ...(input.snapshotJobId ? { jobId: input.snapshotJobId } : {}),
            marketplace: input.marketplace,
            language: input.outputLanguage,
            timestamp: snapshotTimestamp,
            pass,
            finishReason,
            textLength: text.length,
          },
        });
        if (responsePath) {
          emitInfo("pipeline", "response_snapshot_written", {
            path: responsePath,
            pass,
            finishReason,
            textLength: text.length,
          });
        }
      } catch (error) {
        emitWarning({
          source: "pipeline",
          code: "response_snapshot_write_failed",
          detail: {
            message: error instanceof Error ? error.message : String(error),
          },
        });
      }
    }
  }

  return { listing, raw: text, warnings };
}

function parseListingOutput(
  rawText: string,
  warnings: SemanticWarning[]
): RecoveredListing {
  const strict = tryStrictParse(rawText);
  if (strict) {
    const out = coerceListingFromUnknown(strict);
    if (isListingViable(out)) {
      return out;
    }
  }

  const stripped = stripWrappers(rawText);
  if (stripped !== rawText) {
    const layer2 = tryStrictParse(stripped);
    if (layer2) {
      const out = coerceListingFromUnknown(layer2);
      if (isListingViable(out)) {
        warnings.push({ source: "parser", code: "wrapper_strip_used" });
        return out;
      }
    }
  }

  const block = extractFirstJsonObject(stripped);
  if (block) {
    const layer3 = tryStrictParse(block);
    if (layer3) {
      const out = coerceListingFromUnknown(layer3);
      if (isListingViable(out)) {
        warnings.push({ source: "parser", code: "balanced_brace_used" });
        return out;
      }
    }
  }

  const perKey = tryPerKeyParse(block ?? stripped);
  if (perKey && isListingViable(perKey)) {
    warnings.push({ source: "parser", code: "per_key_used" });
    return perKey;
  }

  warnings.push({ source: "parser", code: "partial_recovery_used" });
  return recoverPartialListingOutput(stripped);
}

function tryStrictParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function stripWrappers(raw: string): string {
  return raw
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
    .replace(/^[^\n{]*?(?=[{[])/, (m) => (/[{[]/.test(m) ? m : ""))
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

export function extractFirstJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) {
    return null;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inString) {
      if (c === "\\") {
        escaped = true;
        continue;
      }
      if (c === '"') {
        inString = false;
      }
      continue;
    }
    if (c === '"') {
      inString = true;
      continue;
    }
    if (c === "{") {
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

/** Accept flat schema or legacy nested `{ listing: {...} }`. */
function coerceListingFromUnknown(raw: unknown): RecoveredListing {
  if (!raw || typeof raw !== "object") {
    return emptyListing();
  }
  const r = raw as Record<string, unknown>;
  if (r.listing && typeof r.listing === "object") {
    return coerceListing(r.listing);
  }
  return coerceListing(r);
}

function tryPerKeyParse(text: string): RecoveredListing | null {
  const listingBlob = extractTopLevelKey(text, "listing");
  if (listingBlob) {
    return coerceListing(tryStrictParse(listingBlob));
  }

  const { title, bullets } = readListingFieldsFromText(text);
  const titleZh = readTopLevelString(text, "titleZh");
  const bulletsZh = readTopLevelStringArray(text, "bulletsZh");
  const description = readTopLevelString(text, "description");

  if (!title && bullets.length === 0) {
    return null;
  }

  return {
    title,
    bullets,
    ...(titleZh ? { titleZh } : {}),
    ...(bulletsZh.length > 0 ? { bulletsZh } : {}),
    ...(description ? { description } : {}),
  };
}

export function recoverPartialListingOutput(rawText: string): RecoveredListing {
  const text = stripWrappers(rawText);

  const listingBlob = extractTopLevelKey(text, "listing");
  if (listingBlob) {
    const candidate = coerceListing(tryStrictParse(listingBlob));
    if (isListingViable(candidate)) {
      return candidate;
    }
  }

  const { title, bullets } = readListingFieldsFromText(text);
  const titleZh = readTopLevelString(text, "titleZh");
  const bulletsZh = readTopLevelStringArray(text, "bulletsZh");
  const description = readTopLevelString(text, "description");
  return {
    title,
    bullets,
    ...(titleZh ? { titleZh } : {}),
    ...(bulletsZh.length > 0 ? { bulletsZh } : {}),
    ...(description ? { description } : {}),
  };
}

function readTopLevelString(text: string, key: string): string {
  const blob = extractTopLevelKey(text, key);
  return coerceString(blob ? tryStrictParse(blob) : undefined);
}

function readTopLevelStringArray(text: string, key: string): string[] {
  const blob = extractTopLevelKey(text, key);
  return coerceStringArray(blob ? tryStrictParse(blob) : undefined);
}

function extractTopLevelKey(text: string, key: string): string | null {
  const pattern = new RegExp(`"${escapeRegex(key)}"\\s*:\\s*`);
  const match = pattern.exec(text);
  if (!match) {
    return null;
  }
  return extractJsonValue(text, match.index + match[0].length);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractJsonValue(text: string, start: number): string | null {
  let i = start;
  while (i < text.length && /\s/.test(text[i] ?? "")) {
    i++;
  }
  if (i >= text.length) {
    return null;
  }
  const c = text[i];
  if (c === '"') {
    return extractString(text, i);
  }
  if (c === "{") {
    return extractBalanced(text, i, "{", "}");
  }
  if (c === "[") {
    return extractBalanced(text, i, "[", "]");
  }
  const stop = /[,}\]\n]/.exec(text.slice(i));
  if (!stop) {
    return text.slice(i).trim();
  }
  return text.slice(i, i + stop.index).trim();
}

function extractString(text: string, start: number): string | null {
  let i = start + 1;
  let escaped = false;
  for (; i < text.length; i++) {
    const c = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (c === "\\") {
      escaped = true;
      continue;
    }
    if (c === '"') {
      return text.slice(start, i + 1);
    }
  }
  return null;
}

function extractBalanced(
  text: string,
  start: number,
  open: string,
  close: string
): string {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inString) {
      if (c === "\\") {
        escaped = true;
        continue;
      }
      if (c === '"') {
        inString = false;
      }
      continue;
    }
    if (c === '"') {
      inString = true;
      continue;
    }
    if (c === open) {
      depth++;
    } else if (c === close) {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return text.slice(start);
}

function emptyListing(): RecoveredListing {
  return { title: "", bullets: [] };
}

function readListingTitleAndBullets(r: Record<string, unknown>): {
  title: string;
  bullets: string[];
} {
  const titleListing = coerceString(r.titleListing);
  const bulletsListing = coerceStringArray(r.bulletsListing);
  if (titleListing || bulletsListing.length > 0) {
    return { title: titleListing, bullets: bulletsListing };
  }

  const titleEn = coerceString(r.titleEn);
  const bulletsEn = coerceStringArray(r.bulletsEn);
  if (titleEn || bulletsEn.length > 0) {
    return { title: titleEn, bullets: bulletsEn };
  }

  return {
    title: coerceString(r.title),
    bullets: coerceStringArray(r.bullets),
  };
}

function readListingFieldsFromText(text: string): {
  title: string;
  bullets: string[];
} {
  const title =
    readTopLevelString(text, "titleListing") ||
    readTopLevelString(text, "titleEn") ||
    readTopLevelString(text, "title");
  const bulletsListing = readTopLevelStringArray(text, "bulletsListing");
  const bullets =
    bulletsListing.length > 0
      ? bulletsListing
      : readTopLevelStringArray(text, "bulletsEn").length > 0
        ? readTopLevelStringArray(text, "bulletsEn")
        : readTopLevelStringArray(text, "bullets");
  return { title, bullets };
}

function coerceListing(raw: unknown): RecoveredListing {
  if (!raw || typeof raw !== "object") {
    return emptyListing();
  }
  const r = raw as Record<string, unknown>;
  const { title, bullets } = readListingTitleAndBullets(r);
  const titleZh = coerceString(r.titleZh);
  const bulletsZh = coerceStringArray(r.bulletsZh);
  const description = coerceString(r.description);
  return {
    title,
    bullets,
    ...(titleZh ? { titleZh } : {}),
    ...(bulletsZh.length > 0 ? { bulletsZh } : {}),
    ...(description ? { description } : {}),
  };
}

function coerceString(raw: unknown): string {
  if (typeof raw === "string") {
    return raw.trim();
  }
  if (Array.isArray(raw)) {
    return raw
      .filter((x): x is string => typeof x === "string")
      .map((s) => s.trim())
      .filter(Boolean)
      .join("; ");
  }
  return "";
}

function coerceStringArray(raw: unknown): string[] {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed ? [trimmed] : [];
  }
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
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

export function isListingViable(listing: RecoveredListing): boolean {
  if (!listing.title) {
    return false;
  }
  return listing.bullets.some(
    (b) => typeof b === "string" && b.trim().length > 0
  );
}

function padListing(
  listing: RecoveredListing,
  targetBullets: number,
  warnings: SemanticWarning[]
): RecoveredListing {
  if (!isListingViable(listing)) {
    warnings.push({
      source: "parser",
      code: "listing_not_viable",
      detail: {
        hasTitle: Boolean(listing.title),
        bulletCount: listing.bullets.length,
      },
    });
    return listing;
  }

  if (listing.bullets.length === targetBullets) {
    return alignChineseBullets(listing, targetBullets);
  }

  if (listing.bullets.length > targetBullets) {
    return alignChineseBullets(
      { ...listing, bullets: listing.bullets.slice(0, targetBullets) },
      targetBullets
    );
  }

  const padded = [...listing.bullets];
  while (padded.length < targetBullets) {
    padded.push("");
  }
  warnings.push({
    source: "parser",
    code: "listing_padded",
    detail: { from: listing.bullets.length, to: targetBullets },
  });
  return alignChineseBullets({ ...listing, bullets: padded }, targetBullets);
}

function alignChineseBullets(
  listing: RecoveredListing,
  targetBullets: number
): RecoveredListing {
  if (!listing.bulletsZh?.length) {
    return listing;
  }

  let bulletsZh = [...listing.bulletsZh];
  if (bulletsZh.length > targetBullets) {
    bulletsZh = bulletsZh.slice(0, targetBullets);
  } else {
    while (bulletsZh.length < targetBullets) {
      bulletsZh.push("");
    }
  }

  return { ...listing, bulletsZh };
}
