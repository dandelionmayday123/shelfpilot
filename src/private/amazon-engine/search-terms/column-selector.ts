import type { RawKeywordPromptRow } from "@/lib/queue/job-types";
import {
  aliasMatches,
  DEFAULT_CONTAINS_MAX,
  isDeniedColumnHeader,
  KEYWORD_COLUMN_CATEGORIES,
  KEYWORD_COLUMN_CATEGORY_ORDER,
  type KeywordColumnCategory,
  normalizeHeader,
} from "./column-categories";
import { keywordLookupKey } from "./keywords";
import { logKeywordPipeline } from "./pipeline-log";

export type SelectedColumns = Record<KeywordColumnCategory, string[]>;

export type PromptRowBuildResult = {
  selected: SelectedColumns;
  /** Ordered original header names sent to the model. */
  selectedHeaders: string[];
  /** Keyword column header when detected (for plain-text export). */
  keywordHeader?: string;
  promptRows: RawKeywordPromptRow[];
};

function headerMatchesContains(header: string, fragment: string): boolean {
  return normalizeHeader(header).includes(normalizeHeader(fragment));
}

function matchHeaderToAlias(header: string, alias: string): boolean {
  return aliasMatches(header, alias);
}

function isSelectableHeader(header: string, used: Set<string>): boolean {
  return !used.has(header) && !isDeniedColumnHeader(header);
}

/**
 * Select CSV columns by category rules. Returns original header strings only.
 */
export function selectColumns(headers: string[]): SelectedColumns {
  const selected: SelectedColumns = {
    keyword: [],
    traffic: [],
    searchVolume: [],
    rank: [],
    relevance: [],
  };
  const used = new Set<string>();

  for (const category of KEYWORD_COLUMN_CATEGORY_ORDER) {
    const rule = KEYWORD_COLUMN_CATEGORIES[category];
    const singleColumn = category === "keyword";

    for (const alias of rule.aliases) {
      for (const header of headers) {
        if (!isSelectableHeader(header, used)) {
          continue;
        }
        if (!matchHeaderToAlias(header, alias)) {
          continue;
        }
        selected[category].push(header);
        used.add(header);
        if (singleColumn) {
          break;
        }
      }
      if (singleColumn && selected.keyword.length > 0) {
        break;
      }
    }

    if (rule.contains?.length && selected[category].length === 0) {
      const containsMax = rule.containsMax ?? DEFAULT_CONTAINS_MAX;
      let picked = 0;

      for (const header of headers) {
        if (!isSelectableHeader(header, used)) {
          continue;
        }
        if (singleColumn && selected.keyword.length > 0) {
          break;
        }
        const matched = rule.contains.some((fragment) =>
          headerMatchesContains(header, fragment)
        );
        if (!matched) {
          continue;
        }
        selected[category].push(header);
        used.add(header);
        picked++;
        if (singleColumn || picked >= containsMax) {
          break;
        }
      }
    }
  }

  return selected;
}

/** Flatten selected columns in stable category order. */
export function flattenSelectedHeaders(selected: SelectedColumns): string[] {
  const out: string[] = [];
  for (const category of KEYWORD_COLUMN_CATEGORY_ORDER) {
    for (const header of selected[category]) {
      if (!out.includes(header)) {
        out.push(header);
      }
    }
  }
  return out;
}

function pickCell(row: Record<string, string>, header: string): string {
  const value = row[header];
  if (value === undefined || value === null) {
    return "";
  }
  return String(value).trim();
}

/**
 * Copy selected columns from parsed CSV rows using original header names.
 */
export function extractPromptRows(
  rows: Record<string, string>[],
  selected: SelectedColumns,
  selectedHeaders: string[]
): RawKeywordPromptRow[] {
  const keywordHeader = selected.keyword[0];
  const promptRows: RawKeywordPromptRow[] = [];

  for (const row of rows) {
    if (!row || typeof row !== "object") {
      continue;
    }

    if (keywordHeader) {
      const keyword = pickCell(row, keywordHeader).replace(/\s+/g, " ").trim();
      if (!keyword) {
        continue;
      }
    } else {
      const hasAny = selectedHeaders.some((h) => pickCell(row, h));
      if (!hasAny) {
        continue;
      }
    }

    const out: RawKeywordPromptRow = {};
    for (const header of selectedHeaders) {
      const value = pickCell(row, header);
      if (value) {
        out[header] = value;
      }
    }

    if (Object.keys(out).length > 0) {
      promptRows.push(out);
    }
  }

  return promptRows;
}

function dedupePromptRows(
  rows: RawKeywordPromptRow[],
  keywordHeader: string | undefined
): RawKeywordPromptRow[] {
  if (!keywordHeader) {
    return rows;
  }

  const byKey = new Map<string, RawKeywordPromptRow>();
  for (const row of rows) {
    const keyword = row[keywordHeader]?.trim();
    if (!keyword) {
      continue;
    }
    const key = keywordLookupKey(keyword);
    if (!byKey.has(key)) {
      byKey.set(key, row);
    }
  }
  return [...byKey.values()];
}

export function buildPromptRowsFromCsvData(input: {
  headers: string[];
  rows: Record<string, string>[];
}): PromptRowBuildResult {
  const selected = selectColumns(input.headers);
  const selectedHeaders = flattenSelectedHeaders(selected);
  const keywordHeader = selected.keyword[0];

  logKeywordPipeline(
    `Selected columns: ${selectedHeaders.join(", ") || "(none)"}`
  );

  const extracted = extractPromptRows(input.rows, selected, selectedHeaders);
  const promptRows = dedupePromptRows(extracted, keywordHeader);

  logKeywordPipeline(`Prompt rows: ${promptRows.length}`);

  return {
    selected,
    selectedHeaders,
    keywordHeader,
    promptRows,
  };
}

/** Format prompt rows for the LLM user message (original headers preserved). */
export function formatKeywordPromptRowsForLlm(
  promptRows: RawKeywordPromptRow[],
  selectedHeaders: string[]
): string {
  if (promptRows.length === 0) {
    return "[]";
  }

  const headerLine =
    selectedHeaders.length > 0
      ? `Columns kept (original CSV headers): ${selectedHeaders.join(", ")}\n\n`
      : "";

  return `${headerLine}${JSON.stringify(promptRows, null, 2)}`;
}
