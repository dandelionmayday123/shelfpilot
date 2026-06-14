import { describe, expect, it } from "vitest";
import {
  buildGatewayUserContent,
  extractDocumentAttachments,
  extractUserText,
  formatExtractForPrompt,
} from "@/lib/chat/build-gateway-user-content";
import type { AttachmentDocumentMeta } from "@/lib/documents/types";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const csvMeta: AttachmentDocumentMeta = {
  format: "csv",
  charCount: 50,
  truncated: false,
  extract: {
    format: "csv",
    headers: ["keyword", "volume"],
    rows: [
      ["yoga mat", "12000"],
      ["non-slip mat", "4500"],
    ],
  },
};

const docxMeta: AttachmentDocumentMeta = {
  format: "docx",
  charCount: 200,
  truncated: false,
  extract: {
    format: "docx",
    text: "Premium Yoga Mat\n\nNon-slip surface ensures stability during practice.",
  },
};

const xlsxMeta: AttachmentDocumentMeta = {
  format: "xlsx",
  charCount: 100,
  truncated: false,
  extract: {
    format: "xlsx",
    sheets: [
      {
        name: "Sheet1",
        headers: ["keyword", "volume"],
        rows: [["yoga mat", "12000"]],
      },
    ],
  },
};

// ── formatExtractForPrompt ────────────────────────────────────────────────────

describe("formatExtractForPrompt", () => {
  it("renders DOCX extract as plain text", () => {
    const result = formatExtractForPrompt(docxMeta.extract);
    expect(result).toContain("Premium Yoga Mat");
    expect(result).toContain("Non-slip surface");
  });

  it("renders CSV extract as pipe-delimited table", () => {
    const result = formatExtractForPrompt(csvMeta.extract);
    expect(result).toContain("keyword | volume");
    expect(result).toContain("yoga mat | 12000");
    expect(result).toContain("--- | ---");
  });

  it("renders XLSX extract with sheet heading", () => {
    const result = formatExtractForPrompt(xlsxMeta.extract);
    expect(result).toContain("[Sheet: Sheet1]");
    expect(result).toContain("keyword | volume");
    expect(result).toContain("yoga mat | 12000");
  });

  it("renders XLSX with multiple sheets sequentially", () => {
    const multi: AttachmentDocumentMeta = {
      ...xlsxMeta,
      extract: {
        format: "xlsx",
        sheets: [
          { name: "Keywords", headers: ["kw"], rows: [["yoga mat"]] },
          { name: "Summary", headers: ["total"], rows: [["5"]] },
        ],
      },
    };
    const result = formatExtractForPrompt(multi.extract);
    expect(result).toContain("[Sheet: Keywords]");
    expect(result).toContain("[Sheet: Summary]");
  });
});

// ── buildGatewayUserContent ───────────────────────────────────────────────────

describe("buildGatewayUserContent — text only", () => {
  it("returns user text unchanged when no documents attached", () => {
    const result = buildGatewayUserContent({
      userText: "Hello world",
      documentAttachments: [],
      maxChars: 1000,
    });
    expect(result.content).toBe("Hello world");
    expect(result.truncated).toBe(false);
    expect(result.charCount).toBe("Hello world".length);
  });

  it("handles empty user text with no documents", () => {
    const result = buildGatewayUserContent({
      userText: "",
      documentAttachments: [],
      maxChars: 1000,
    });
    expect(result.content).toBe("");
    expect(result.truncated).toBe(false);
  });
});

describe("buildGatewayUserContent — with documents", () => {
  it("combines user text with a CSV attachment", () => {
    const result = buildGatewayUserContent({
      userText: "Analyze these keywords",
      documentAttachments: [{ name: "keywords.csv", document: csvMeta }],
      maxChars: null,
    });
    expect(result.content).toContain("Analyze these keywords");
    expect(result.content).toContain("--- Attached file: keywords.csv (CSV) ---");
    expect(result.content).toContain("keyword | volume");
    expect(result.truncated).toBe(false);
  });

  it("includes a truncated notice when document.truncated is true", () => {
    const truncatedMeta: AttachmentDocumentMeta = { ...csvMeta, truncated: true };
    const result = buildGatewayUserContent({
      userText: "Check this",
      documentAttachments: [{ name: "data.csv", document: truncatedMeta }],
      maxChars: null,
    });
    expect(result.content).toContain("(CSV (truncated))");
    expect(result.truncated).toBe(true);
  });

  it("places user text before document blocks", () => {
    const result = buildGatewayUserContent({
      userText: "User question",
      documentAttachments: [{ name: "doc.docx", document: docxMeta }],
      maxChars: null,
    });
    const userPos = result.content.indexOf("User question");
    const docPos = result.content.indexOf("--- Attached file:");
    expect(userPos).toBeLessThan(docPos);
  });

  it("handles multiple document attachments", () => {
    const result = buildGatewayUserContent({
      userText: "Compare these",
      documentAttachments: [
        { name: "a.csv", document: csvMeta },
        { name: "b.docx", document: docxMeta },
      ],
      maxChars: null,
    });
    expect(result.content).toContain("a.csv (CSV)");
    expect(result.content).toContain("b.docx (DOCX)");
    expect(result.content).toContain("yoga mat");
    expect(result.content).toContain("Premium Yoga Mat");
  });

  it("emits document block when user text is empty", () => {
    const result = buildGatewayUserContent({
      userText: "",
      documentAttachments: [{ name: "file.csv", document: csvMeta }],
      maxChars: null,
    });
    expect(result.content).toContain("--- Attached file: file.csv (CSV) ---");
    expect(result.content).not.toMatch(/^\n\n/); // no leading blank line
  });
});

describe("buildGatewayUserContent — truncation", () => {
  it("does not truncate when total is within limit", () => {
    const result = buildGatewayUserContent({
      userText: "hi",
      documentAttachments: [{ name: "f.csv", document: csvMeta }],
      maxChars: 10_000,
    });
    expect(result.truncated).toBe(false);
  });

  it("truncates last attachment first when over limit", () => {
    const longBody = "x".repeat(1000);
    const largeMeta: AttachmentDocumentMeta = {
      format: "docx",
      charCount: 1000,
      truncated: false,
      extract: { format: "docx", text: longBody },
    };
    const result = buildGatewayUserContent({
      userText: "Summarize this",
      documentAttachments: [{ name: "large.docx", document: largeMeta }],
      maxChars: 200,
    });
    expect(result.truncated).toBe(true);
    expect(result.charCount).toBeLessThanOrEqual(200);
  });

  it("respects null maxChars (no limit)", () => {
    const longBody = "word ".repeat(5000);
    const hugeMeta: AttachmentDocumentMeta = {
      format: "docx",
      charCount: longBody.length,
      truncated: false,
      extract: { format: "docx", text: longBody },
    };
    const result = buildGatewayUserContent({
      userText: "question",
      documentAttachments: [{ name: "huge.docx", document: hugeMeta }],
      maxChars: null,
    });
    expect(result.truncated).toBe(false);
    expect(result.charCount).toBeGreaterThan(10_000);
  });
});

// ── extractDocumentAttachments ────────────────────────────────────────────────

describe("extractDocumentAttachments", () => {
  it("returns empty array when no file parts present", () => {
    const messages = [
      { role: "user", parts: [{ type: "text", text: "hello" }] },
    ];
    expect(extractDocumentAttachments(messages)).toEqual([]);
  });

  it("returns empty array when file parts have no metadata", () => {
    const messages = [
      {
        role: "user",
        parts: [{ type: "file", url: "https://example.com/file.pdf" }],
      },
    ];
    expect(extractDocumentAttachments(messages)).toEqual([]);
  });

  it("extracts document metadata from file parts", () => {
    const messages = [
      {
        role: "user",
        parts: [
          { type: "text", text: "analyze this" },
          {
            type: "file",
            name: "keywords.csv",
            metadata: { document: csvMeta },
          },
        ],
      },
    ];
    const result = extractDocumentAttachments(messages);
    expect(result).toHaveLength(1);
    expect(result[0]?.name).toBe("keywords.csv");
    expect(result[0]?.document.format).toBe("csv");
  });

  it("reads from the last user message only", () => {
    const messages = [
      {
        role: "user",
        parts: [{ type: "file", name: "old.csv", metadata: { document: csvMeta } }],
      },
      { role: "assistant", parts: [{ type: "text", text: "OK" }] },
      {
        role: "user",
        parts: [{ type: "text", text: "new question" }],
      },
    ];
    // Last user message has no file parts
    const result = extractDocumentAttachments(messages);
    expect(result).toHaveLength(0);
  });
});

// ── extractUserText ───────────────────────────────────────────────────────────

describe("extractUserText", () => {
  it("returns text from last user message", () => {
    const messages = [
      { role: "user", parts: [{ type: "text", text: "first" }] },
      { role: "assistant", parts: [{ type: "text", text: "reply" }] },
      { role: "user", parts: [{ type: "text", text: "second" }] },
    ];
    expect(extractUserText(messages)).toBe("second");
  });

  it("returns empty string when no user messages", () => {
    const messages = [
      { role: "assistant", parts: [{ type: "text", text: "hello" }] },
    ];
    expect(extractUserText(messages)).toBe("");
  });
});
