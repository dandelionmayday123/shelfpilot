import { z } from "zod";

// ── Supported document formats ────────────────────────────────────────────────

export const DOCUMENT_FORMATS = ["docx", "xlsx", "csv"] as const;

export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];

// ── MIME type / extension maps ────────────────────────────────────────────────

export const DOCUMENT_MIME_TYPES: Record<DocumentFormat, readonly string[]> = {
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
  ],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
  ],
  csv: ["text/csv", "text/plain", "application/csv"],
};

export const DOCUMENT_EXTENSIONS: Record<DocumentFormat, readonly string[]> = {
  docx: [".docx", ".doc"],
  xlsx: [".xlsx", ".xls"],
  csv: [".csv"],
};

/** All MIME types that map to a document format, as a flat set. */
export const ALL_DOCUMENT_MIME_TYPES: ReadonlySet<string> = new Set(
  Object.values(DOCUMENT_MIME_TYPES).flat(),
);

/**
 * Resolve format from MIME type first, then fall back to file extension.
 * Returns `null` when the file is not a supported document.
 */
export function detectDocumentFormat(
  mimeType: string,
  fileName: string,
): DocumentFormat | null {
  const mime = mimeType.toLowerCase().split(";")[0]?.trim() ?? "";

  for (const [format, types] of Object.entries(DOCUMENT_MIME_TYPES) as [
    DocumentFormat,
    readonly string[],
  ][]) {
    if (types.includes(mime)) {
      return format;
    }
  }

  const lowerName = fileName.toLowerCase();
  for (const [format, exts] of Object.entries(DOCUMENT_EXTENSIONS) as [
    DocumentFormat,
    readonly string[],
  ][]) {
    if (exts.some((ext) => lowerName.endsWith(ext))) {
      return format;
    }
  }

  return null;
}

export function isDocumentMimeType(mimeType: string): boolean {
  const mime = mimeType.toLowerCase().split(";")[0]?.trim() ?? "";
  return ALL_DOCUMENT_MIME_TYPES.has(mime);
}

// ── Per-format extract shapes ─────────────────────────────────────────────────

/** One worksheet as a 2-D string matrix. */
export type XlsxSheet = {
  name: string;
  headers: string[];
  /** Rows as parallel string arrays aligned to `headers`. */
  rows: string[][];
};

export type DocxExtract = {
  format: "docx";
  text: string;
};

export type XlsxExtract = {
  format: "xlsx";
  sheets: XlsxSheet[];
};

export type CsvExtract = {
  format: "csv";
  headers: string[];
  rows: string[][];
};

export type DocumentExtract = DocxExtract | XlsxExtract | CsvExtract;

// ── Runtime schemas (Zod) ─────────────────────────────────────────────────────

export const docxExtractSchema = z.object({
  format: z.literal("docx"),
  text: z.string(),
});

export const xlsxSheetSchema = z.object({
  name: z.string(),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string())),
});

export const xlsxExtractSchema = z.object({
  format: z.literal("xlsx"),
  sheets: z.array(xlsxSheetSchema),
});

export const csvExtractSchema = z.object({
  format: z.literal("csv"),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string())),
});

export const documentExtractSchema = z.discriminatedUnion("format", [
  docxExtractSchema,
  xlsxExtractSchema,
  csvExtractSchema,
]);

// ── Attachment metadata ───────────────────────────────────────────────────────

/** Extraction limits applied during processing. */
export const DOCUMENT_LIMITS = {
  /** Max bytes accepted for document files (10 MB). */
  maxFileSizeBytes: 10 * 1024 * 1024,
  /** Max rows extracted from any single sheet or CSV. */
  maxRows: 500,
  /** Max characters of extracted content included in the AI prompt. */
  maxExtractedChars: 16_000,
} as const;

export type AttachmentDocumentMeta = {
  /** Detected document format. */
  format: DocumentFormat;
  /** Structured extraction result. */
  extract: DocumentExtract;
  /** Total character count of the raw extracted content before any truncation. */
  charCount: number;
  /** True when `extract` was truncated to fit within `maxExtractedChars`. */
  truncated: boolean;
};

export const attachmentDocumentMetaSchema = z.object({
  format: z.enum(DOCUMENT_FORMATS),
  extract: documentExtractSchema,
  charCount: z.number().int().nonnegative(),
  truncated: z.boolean(),
});
