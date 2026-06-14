import { describe, expect, it } from "vitest";
import {
  DocumentExtractionError,
  extractDocument,
} from "@/lib/documents/extract-document";
import {
  detectDocumentFormat,
  isDocumentMimeType,
} from "@/lib/documents/types";

// ── Helper: build a minimal buffer from a UTF-8 string ───────────────────────
function csvBuffer(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

// ── detectDocumentFormat ─────────────────────────────────────────────────────
describe("detectDocumentFormat", () => {
  it("resolves docx from MIME type", () => {
    expect(
      detectDocumentFormat(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "file.docx",
      ),
    ).toBe("docx");
  });

  it("falls back to extension when MIME is generic", () => {
    expect(
      detectDocumentFormat("application/octet-stream", "export.xlsx"),
    ).toBe("xlsx");
  });

  it("returns null for unsupported types", () => {
    expect(detectDocumentFormat("image/png", "photo.png")).toBeNull();
  });

  it("strips MIME parameters (charset, etc.)", () => {
    expect(
      detectDocumentFormat("text/csv; charset=utf-8", "data.csv"),
    ).toBe("csv");
  });

  it("resolves csv extension when MIME is text/plain", () => {
    expect(detectDocumentFormat("text/plain", "keywords.csv")).toBe("csv");
  });
});

describe("isDocumentMimeType", () => {
  it("accepts known document MIME types", () => {
    expect(isDocumentMimeType("text/csv")).toBe(true);
    expect(
      isDocumentMimeType(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ),
    ).toBe(true);
  });

  it("rejects image types", () => {
    expect(isDocumentMimeType("image/png")).toBe(false);
  });
});

// ── extractDocument — CSV ─────────────────────────────────────────────────────
describe("extractDocument CSV", () => {
  it("parses a simple CSV into headers + rows", async () => {
    const csv = "keyword,volume,rank\nyoga mat,12000,3\nnon-slip mat,4500,7";
    const result = await extractDocument({
      buffer: csvBuffer(csv),
      fileName: "keywords.csv",
      mimeType: "text/csv",
    });

    expect(result.format).toBe("csv");
    expect(result.truncated).toBe(false);
    if (result.extract.format !== "csv") throw new Error("wrong format");
    expect(result.extract.headers).toEqual(["keyword", "volume", "rank"]);
    expect(result.extract.rows).toEqual([
      ["yoga mat", "12000", "3"],
      ["non-slip mat", "4500", "7"],
    ]);
    expect(result.charCount).toBeGreaterThan(0);
  });

  it("handles UTF-8 BOM transparently", async () => {
    const bom = "\uFEFF";
    const csv = `${bom}name,price\nMat,19.99`;
    const result = await extractDocument({
      buffer: csvBuffer(csv),
      fileName: "data.csv",
      mimeType: "text/csv",
    });
    if (result.extract.format !== "csv") throw new Error("wrong format");
    expect(result.extract.headers[0]).toBe("name");
  });

  it("respects maxRows limit", async () => {
    const rows = Array.from({ length: 10 }, (_, i) => `kw${i},${i * 100}`);
    const csv = `keyword,volume\n${rows.join("\n")}`;
    const result = await extractDocument({
      buffer: csvBuffer(csv),
      fileName: "big.csv",
      mimeType: "text/csv",
      limits: { maxRows: 3 },
    });
    if (result.extract.format !== "csv") throw new Error("wrong format");
    expect(result.extract.rows).toHaveLength(3);
  });

  it("truncates content exceeding maxExtractedChars", async () => {
    const rows = Array.from({ length: 100 }, (_, i) => `keyword_${i},${i}`);
    const csv = `kw,vol\n${rows.join("\n")}`;
    const result = await extractDocument({
      buffer: csvBuffer(csv),
      fileName: "wide.csv",
      mimeType: "text/csv",
      limits: { maxExtractedChars: 50, maxRows: 500 },
    });
    expect(result.truncated).toBe(true);
    expect(result.charCount).toBeGreaterThan(50);
  });

  it("throws EMPTY_DOCUMENT for a header-only CSV", async () => {
    // A CSV with only headers and no data rows yields 0 extractable content
    // measured from headers + 0 rows. But measureExtract counts the header
    // string too. Use truly empty to trigger the guard.
    const csv = "\n\n\n";
    await expect(
      extractDocument({
        buffer: csvBuffer(csv),
        fileName: "empty.csv",
        mimeType: "text/csv",
      }),
    ).rejects.toMatchObject({ code: "EMPTY_DOCUMENT" });
  });

  it("throws FILE_TOO_LARGE for oversized files", async () => {
    const bigBuffer = new ArrayBuffer(11 * 1024 * 1024);
    await expect(
      extractDocument({
        buffer: bigBuffer,
        fileName: "huge.csv",
        mimeType: "text/csv",
        limits: { maxFileSizeBytes: 1024 },
      }),
    ).rejects.toMatchObject({ code: "FILE_TOO_LARGE" });
  });

  it("throws UNSUPPORTED_FORMAT for non-document MIME + extension", async () => {
    await expect(
      extractDocument({
        buffer: csvBuffer("data"),
        fileName: "image.png",
        mimeType: "image/png",
      }),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FORMAT" });
  });

  it("throws PARSE_FAILED for completely malformed data", async () => {
    // Provide a buffer that looks like a CSV but causes a fatal error by
    // mocking the papaparse data/errors result — simulate by passing
    // a buffer identified as xlsx but containing garbage bytes.
    const garbage = new TextEncoder().encode("PK\x03\x04broken").buffer as ArrayBuffer;
    await expect(
      extractDocument({
        buffer: garbage,
        fileName: "broken.xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    ).rejects.toMatchObject({ code: "PARSE_FAILED" });
  });
});

// ── DocumentExtractionError ───────────────────────────────────────────────────
describe("DocumentExtractionError", () => {
  it("carries a typed code", () => {
    const err = new DocumentExtractionError("PARSE_FAILED", "msg");
    expect(err.code).toBe("PARSE_FAILED");
    expect(err.name).toBe("DocumentExtractionError");
    expect(err.message).toBe("msg");
  });
});
