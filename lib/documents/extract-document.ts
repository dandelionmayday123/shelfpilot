import "server-only";

import type {
  AttachmentDocumentMeta,
  CsvExtract,
  DocxExtract,
  DocumentExtract,
  XlsxExtract,
  XlsxSheet,
} from "./types";
import { DOCUMENT_LIMITS, detectDocumentFormat } from "./types";

// ── Internal helpers ──────────────────────────────────────────────────────────

function cellToString(value: unknown): string {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function measureExtract(extract: DocumentExtract): number {
  switch (extract.format) {
    case "docx":
      return extract.text.length;
    case "xlsx":
      return extract.sheets.reduce(
        (sum, sheet) =>
          sum +
          sheet.headers.join(",").length +
          sheet.rows.reduce((rs, row) => rs + row.join(",").length, 0),
        0,
      );
    case "csv":
      return (
        extract.headers.join(",").length +
        extract.rows.reduce((sum, row) => sum + row.join(",").length, 0)
      );
  }
}

// ── DOCX ──────────────────────────────────────────────────────────────────────

async function extractDocx(buffer: ArrayBuffer): Promise<DocxExtract> {
  // Dynamic import keeps mammoth out of client bundles.
  const mammoth = await import("mammoth");
  const { value: text } = await mammoth.extractRawText({
    arrayBuffer: buffer,
  });
  return { format: "docx", text: text.trim() };
}

// ── XLSX ──────────────────────────────────────────────────────────────────────

async function extractXlsx(
  buffer: ArrayBuffer,
  maxRows: number,
): Promise<XlsxExtract> {
  const { read, utils } = await import("xlsx");
  const workbook = read(buffer, { type: "array" });

  const sheets: XlsxSheet[] = workbook.SheetNames.map((name) => {
    const ws = workbook.Sheets[name];
    if (!ws) return { name, headers: [], rows: [] };

    // sheet_to_json with header:1 gives a 2-D array; raw:false converts numbers
    // to formatted strings so downstream prompt text is readable.
    const aoa = utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    });

    // Skip leading fully-blank rows to tolerate stray whitespace at top of file.
    const firstContentIdx = aoa.findIndex((row) =>
      (row as unknown[]).some((c) => cellToString(c) !== ""),
    );
    if (firstContentIdx === -1) return { name, headers: [], rows: [] };

    const headers = (aoa[firstContentIdx] as unknown[]).map(cellToString);
    const dataRows = aoa.slice(firstContentIdx + 1).slice(0, maxRows);

    const rows = dataRows.map((raw) =>
      headers.map((_, colIdx) => cellToString((raw as unknown[])[colIdx])),
    );

    return { name, headers, rows };
  }).filter((sheet) => sheet.headers.length > 0 || sheet.rows.length > 0);

  return { format: "xlsx", sheets };
}

// ── CSV ───────────────────────────────────────────────────────────────────────

async function extractCsv(
  buffer: ArrayBuffer,
  maxRows: number,
): Promise<CsvExtract> {
  const Papa = (await import("papaparse")).default;

  // Decode with BOM-stripping: PapaParse handles UTF-8 BOM automatically when
  // given a string; decoding first ensures we never misread multi-byte chars.
  const text = new TextDecoder("utf-8").decode(buffer);

  const { data, errors, meta } = Papa.parse<string[]>(text, {
    header: false, // keep as 2-D array for consistent row typing
    skipEmptyLines: "greedy",
    transformHeader: (h: string) => h.trim(),
  });

  // UndetectableDelimiter is a non-fatal warning emitted when PapaParse
  // defaults the separator to comma; ignore it so empty/newline-only files
  // fall through to the EMPTY_DOCUMENT guard instead of PARSE_FAILED.
  const fatalErrors = errors.filter(
    (e: { code?: string }) => e.code !== "UndetectableDelimiter",
  );
  if (fatalErrors.length > 0 && data.length === 0) {
    throw new Error(fatalErrors[0]?.message ?? "CSV parse failed");
  }

  const [headerRow, ...dataRows] = data as string[][];
  const headers = (headerRow ?? []).map(cellToString);
  const rows = dataRows.slice(0, maxRows).map((row) =>
    headers.map((_, i) => cellToString(row[i])),
  );

  // Retain meta.fields as a sanity note but don't re-derive; our headerRow is
  // always consistent with the row arrays since we parse with header:false.
  void meta;

  return { format: "csv", headers, rows };
}

// ── Truncation ────────────────────────────────────────────────────────────────

/**
 * Truncate extracted content so its serialised char count fits within
 * `maxChars`. Returns the (possibly trimmed) extract and a flag.
 */
function truncateExtract(
  extract: DocumentExtract,
  maxChars: number,
): { extract: DocumentExtract; truncated: boolean } {
  const total = measureExtract(extract);
  if (total <= maxChars) return { extract, truncated: false };

  switch (extract.format) {
    case "docx": {
      const text = extract.text.slice(0, maxChars);
      return { extract: { format: "docx", text }, truncated: true };
    }

    case "csv": {
      let used = extract.headers.join(",").length;
      const rows: string[][] = [];
      for (const row of extract.rows) {
        const rowLen = row.join(",").length;
        if (used + rowLen > maxChars) break;
        rows.push(row);
        used += rowLen;
      }
      return {
        extract: { format: "csv", headers: extract.headers, rows },
        truncated: true,
      };
    }

    case "xlsx": {
      let used = 0;
      const sheets: XlsxSheet[] = [];
      for (const sheet of extract.sheets) {
        const headerLen = sheet.headers.join(",").length;
        if (used + headerLen > maxChars) break;
        used += headerLen;

        const rows: string[][] = [];
        for (const row of sheet.rows) {
          const rowLen = row.join(",").length;
          if (used + rowLen > maxChars) break;
          rows.push(row);
          used += rowLen;
        }
        sheets.push({ name: sheet.name, headers: sheet.headers, rows });
      }
      return {
        extract: { format: "xlsx", sheets },
        truncated: true,
      };
    }
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export class DocumentExtractionError extends Error {
  constructor(
    public readonly code:
      | "UNSUPPORTED_FORMAT"
      | "FILE_TOO_LARGE"
      | "EMPTY_DOCUMENT"
      | "PARSE_FAILED",
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "DocumentExtractionError";
  }
}

export type ExtractDocumentInput = {
  buffer: ArrayBuffer;
  /** Original filename including extension. */
  fileName: string;
  /** MIME type as reported by the browser / OS. */
  mimeType: string;
  /** Override the global DOCUMENT_LIMITS defaults. */
  limits?: {
    maxFileSizeBytes?: number;
    maxRows?: number;
    maxExtractedChars?: number;
  };
};

/**
 * Extract structured content from a DOCX, XLSX, or CSV file.
 *
 * - Validates file size before parsing.
 * - Detects format from MIME type with extension fallback.
 * - Truncates output to `maxExtractedChars` and sets `truncated: true`.
 * - Throws `DocumentExtractionError` for all known failure modes.
 */
export async function extractDocument(
  input: ExtractDocumentInput,
): Promise<AttachmentDocumentMeta> {
  const {
    maxFileSizeBytes = DOCUMENT_LIMITS.maxFileSizeBytes,
    maxRows = DOCUMENT_LIMITS.maxRows,
    maxExtractedChars = DOCUMENT_LIMITS.maxExtractedChars,
  } = input.limits ?? {};

  // ── 1. Size check ──────────────────────────────────────────────────────────
  if (input.buffer.byteLength > maxFileSizeBytes) {
    throw new DocumentExtractionError(
      "FILE_TOO_LARGE",
      `File size ${input.buffer.byteLength} bytes exceeds limit of ${maxFileSizeBytes} bytes`,
    );
  }

  // ── 2. Format detection ────────────────────────────────────────────────────
  const format = detectDocumentFormat(input.mimeType, input.fileName);
  if (!format) {
    throw new DocumentExtractionError(
      "UNSUPPORTED_FORMAT",
      `Unsupported file type: ${input.mimeType} / ${input.fileName}`,
    );
  }

  // ── 3. Parse ───────────────────────────────────────────────────────────────
  let rawExtract: DocumentExtract;
  try {
    switch (format) {
      case "docx":
        rawExtract = await extractDocx(input.buffer);
        break;
      case "xlsx":
        rawExtract = await extractXlsx(input.buffer, maxRows);
        break;
      case "csv":
        rawExtract = await extractCsv(input.buffer, maxRows);
        break;
    }
  } catch (err) {
    if (err instanceof DocumentExtractionError) throw err;
    throw new DocumentExtractionError(
      "PARSE_FAILED",
      `Failed to parse ${format.toUpperCase()} file: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  }

  // ── 4. Empty-document guard ────────────────────────────────────────────────
  const rawCharCount = measureExtract(rawExtract);
  if (rawCharCount === 0) {
    throw new DocumentExtractionError(
      "EMPTY_DOCUMENT",
      `The ${format.toUpperCase()} file contained no extractable text`,
    );
  }

  // ── 5. Truncate ────────────────────────────────────────────────────────────
  const { extract, truncated } = truncateExtract(rawExtract, maxExtractedChars);

  return {
    format,
    extract,
    charCount: rawCharCount,
    truncated,
  };
}
