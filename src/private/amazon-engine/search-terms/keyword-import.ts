import Papa from "papaparse";
import type {
  KeywordImportStats,
  RawKeywordPromptRow,
} from "@/lib/queue/job-types";
import { buildPromptRowsFromCsvData } from "./column-selector";
import { selectKeywordSheet } from "./excel";

export type KeywordCsvImportResult = {
  promptRows: RawKeywordPromptRow[];
  selectedHeaders: string[];
  keywordHeader?: string;
  stats: KeywordImportStats;
  /** Excel only: the sheet that was used (auto-selected or forced). */
  sheetName?: string;
  /** Excel only: all sheet names, for manual override in the UI. */
  availableSheets?: string[];
};

/** Parse keyword CSV with row integrity stats (single Papa parse + column selector). */
export function importKeywordsFromCsv(
  csvText: string,
  fileName?: string
): KeywordCsvImportResult {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(parsed.errors[0]?.message ?? "CSV 解析失败");
  }

  const dataRows = parsed.data.filter((row) => {
    if (!row || typeof row !== "object") {
      return false;
    }
    return Object.values(row).some((v) => String(v ?? "").trim() !== "");
  });

  const { promptRows, selectedHeaders, keywordHeader } =
    buildPromptRowsFromCsvData({
      headers: parsed.meta.fields ?? [],
      rows: parsed.data,
    });

  return {
    promptRows,
    selectedHeaders,
    keywordHeader,
    stats: {
      importedRowCount: dataRows.length,
      parsedKeywordCount: promptRows.length,
      skippedRowCount: Math.max(0, dataRows.length - promptRows.length),
      fileName,
    },
  };
}

/**
 * Parse keywords from an Excel workbook. Auto-locates the keyword sheet across
 * multiple sheets (reusing the CSV column selector to score each sheet), then
 * runs the exact same column-selection pipeline as CSV. Pass `forcedSheetName`
 * to override the auto-selection from the UI.
 */
export function importKeywordsFromExcel(
  data: ArrayBuffer,
  fileName?: string,
  forcedSheetName?: string
): KeywordCsvImportResult {
  const { best, sheetNames } = selectKeywordSheet(data, forcedSheetName);

  const { promptRows, selectedHeaders, keywordHeader } =
    buildPromptRowsFromCsvData({
      headers: best.headers,
      rows: best.rows,
    });

  return {
    promptRows,
    selectedHeaders,
    keywordHeader,
    sheetName: best.name,
    availableSheets: sheetNames,
    stats: {
      importedRowCount: best.rows.length,
      parsedKeywordCount: promptRows.length,
      skippedRowCount: Math.max(0, best.rows.length - promptRows.length),
      fileName,
    },
  };
}

/** Flatten prompt rows to newline-separated keywords for `job.keywords` back-compat. */
export function promptRowsToKeywordText(
  promptRows: RawKeywordPromptRow[],
  keywordHeader?: string
): string {
  if (promptRows.length === 0) {
    return "";
  }
  const header = keywordHeader?.trim() || Object.keys(promptRows[0] ?? {})[0];
  if (!header) {
    return "";
  }
  return promptRows
    .map((row) => row[header]?.trim())
    .filter((keyword): keyword is string => Boolean(keyword))
    .join("\n");
}
