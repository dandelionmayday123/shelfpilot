import { read, utils, type WorkSheet } from "xlsx";
import { selectColumns } from "./column-selector";

/** A single worksheet flattened to the CSV-pipeline shape. */
export type SheetTable = {
  name: string;
  /** First non-empty row, treated as the header row. */
  headers: string[];
  /** Data rows keyed by original header text (matches PapaParse output). */
  rows: Record<string, string>[];
};

export type SheetSelection = {
  /** Auto-selected sheet (highest score). */
  best: SheetTable;
  /** All sheet names in workbook order (for manual override in the UI). */
  sheetNames: string[];
};

function cell(value: unknown): string {
  if (value === undefined || value === null) {
    return "";
  }
  return String(value).trim();
}

/**
 * Flatten one worksheet into headers + row objects. The first non-empty row is
 * treated as the header row (keyword sheets put headers on row 1; a stray blank
 * leading row is tolerated). Numbers/percentages are read as formatted strings
 * (`raw: false`) so downstream behaves exactly like CSV text.
 */
function sheetToTable(name: string, ws: WorkSheet): SheetTable {
  const aoa = utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  });

  const headerIdx = aoa.findIndex((row) => row.some((c) => cell(c) !== ""));
  if (headerIdx === -1) {
    return { name, headers: [], rows: [] };
  }

  const headers = (aoa[headerIdx] as unknown[]).map(cell);
  const rows: Record<string, string>[] = [];
  for (let i = headerIdx + 1; i < aoa.length; i++) {
    const raw = aoa[i] as unknown[];
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const header = headers[c];
      if (!header) {
        continue;
      }
      const value = cell(raw[c]);
      if (value) {
        obj[header] = value;
      }
    }
    if (Object.keys(obj).length > 0) {
      rows.push(obj);
    }
  }

  return { name, headers, rows };
}

/**
 * Score a sheet for "is this the keyword sheet?". Reuses the production column
 * selector so a sheet that yields a keyword column wins decisively; matched
 * secondary categories and row volume break ties.
 */
function scoreSheet(table: SheetTable): number {
  if (table.headers.length === 0 || table.rows.length === 0) {
    return 0;
  }
  const selected = selectColumns(table.headers);
  const hasKeyword = selected.keyword.length > 0;
  const matchedCategories = Object.values(selected).filter(
    (cols) => cols.length > 0
  ).length;

  let score = 0;
  if (hasKeyword) {
    score += 1_000_000;
  }
  score += matchedCategories * 10_000;
  // Row count as a bounded tie-breaker (favor the sheet with real data).
  score += Math.min(table.rows.length, 9999);
  return score;
}

/** Parse an .xlsx/.xls workbook into per-sheet tables. */
export function parseWorkbookSheets(data: ArrayBuffer): SheetTable[] {
  const workbook = read(data, { type: "array" });
  return workbook.SheetNames.map((name) =>
    sheetToTable(name, workbook.Sheets[name])
  );
}

/**
 * Auto-locate the keyword sheet in a multi-sheet workbook. Optionally force a
 * specific sheet by name (manual override from the UI).
 */
export function selectKeywordSheet(
  data: ArrayBuffer,
  forcedSheetName?: string
): SheetSelection {
  const sheets = parseWorkbookSheets(data);
  if (sheets.length === 0) {
    throw new Error("Excel 文件中没有工作表");
  }
  const sheetNames = sheets.map((s) => s.name);

  if (forcedSheetName) {
    const forced = sheets.find((s) => s.name === forcedSheetName);
    if (forced) {
      return { best: forced, sheetNames };
    }
  }

  let best = sheets[0];
  let bestScore = scoreSheet(best);
  for (let i = 1; i < sheets.length; i++) {
    const score = scoreSheet(sheets[i]);
    if (score > bestScore) {
      best = sheets[i];
      bestScore = score;
    }
  }

  return { best, sheetNames };
}
