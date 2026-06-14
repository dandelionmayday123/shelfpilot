/**
 * Canonical access layer for semantic pipeline artifacts of a job.
 *
 * On-disk JSON key remains `stageData.keywords` (no DB migration).
 */

import { DEFAULT_KEYWORD_HEADER_LABEL } from "@/src/services/keyword-signal-service";
import type {
  KeywordImportStats,
  RawKeywordPromptRow,
  SemanticArtifacts,
  StageData,
} from "./job-types";

export function loadSemanticArtifacts(
  stageData: StageData
): SemanticArtifacts | undefined {
  const raw = stageData?.keywords;
  if (!raw) {
    return undefined;
  }
  return normalizeRawArtifacts(raw);
}

export function saveSemanticArtifacts(
  stageData: StageData,
  artifacts: SemanticArtifacts
): StageData {
  return {
    ...stageData,
    keywords: artifacts,
  };
}

function normalizeRawArtifacts(raw: unknown): SemanticArtifacts {
  if (!raw || typeof raw !== "object") {
    return {
      generatedAt: new Date(0).toISOString(),
    };
  }
  const r = raw as Record<string, unknown>;

  const importStats = coerceImportStats(r.importStats);
  const promptRows =
    coercePromptRows(r.promptRows) ?? coercePromptRowsFromLegacyItems(r.items);
  const selectedHeaders = coerceSelectedHeaders(r.selectedHeaders);
  const generatedAt =
    typeof r.generatedAt === "string"
      ? r.generatedAt
      : new Date(0).toISOString();

  return {
    generatedAt,
    ...(importStats ? { importStats } : {}),
    ...(promptRows ? { promptRows } : {}),
    ...(selectedHeaders ? { selectedHeaders } : {}),
  };
}

function coercePromptRowsFromLegacyItems(
  raw: unknown
): RawKeywordPromptRow[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const out: RawKeywordPromptRow[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const e = entry as Record<string, unknown>;
    if (typeof e.keyword !== "string") {
      continue;
    }
    const keyword = e.keyword.trim();
    if (!keyword) {
      continue;
    }
    const row: RawKeywordPromptRow = {
      [DEFAULT_KEYWORD_HEADER_LABEL]: keyword,
    };
    if (e.rawExtras && typeof e.rawExtras === "object") {
      for (const [key, value] of Object.entries(
        e.rawExtras as Record<string, unknown>
      )) {
        if (typeof value === "string" && value.trim()) {
          row[key] = value.trim();
        }
      }
    }
    out.push(row);
  }
  return out.length > 0 ? out : undefined;
}

function coercePromptRows(raw: unknown): RawKeywordPromptRow[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const out: RawKeywordPromptRow[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }
    const row: RawKeywordPromptRow = {};
    for (const [key, value] of Object.entries(
      entry as Record<string, unknown>
    )) {
      if (typeof value !== "string") {
        continue;
      }
      const trimmed = value.trim();
      if (trimmed) {
        row[key] = trimmed;
      }
    }
    if (Object.keys(row).length > 0) {
      out.push(row);
    }
  }
  return out.length > 0 ? out : undefined;
}

function coerceSelectedHeaders(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== "string") {
      continue;
    }
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out.length > 0 ? out : undefined;
}

function coerceImportStats(raw: unknown): KeywordImportStats | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const r = raw as Record<string, unknown>;
  return {
    importedRowCount:
      typeof r.importedRowCount === "number" ? r.importedRowCount : 0,
    parsedKeywordCount:
      typeof r.parsedKeywordCount === "number" ? r.parsedKeywordCount : 0,
    skippedRowCount:
      typeof r.skippedRowCount === "number" ? r.skippedRowCount : 0,
    ...(typeof r.fileName === "string" ? { fileName: r.fileName } : {}),
  };
}

export function emptySemanticArtifacts(): SemanticArtifacts {
  return {
    generatedAt: new Date().toISOString(),
  };
}
