import "server-only";

import type { AttachmentDocumentMeta, DocumentExtract } from "@/lib/documents/types";

// ── Format helpers ────────────────────────────────────────────────────────────

/**
 * Serialise a `DocumentExtract` into a readable plain-text block that fits
 * naturally inside a prompt.  Each format produces a consistent, scannable
 * layout that the model can parse without additional instructions.
 */
export function formatExtractForPrompt(extract: DocumentExtract): string {
  switch (extract.format) {
    case "docx":
      return extract.text;

    case "csv": {
      const lines: string[] = [extract.headers.join(" | ")];
      lines.push(extract.headers.map(() => "---").join(" | "));
      for (const row of extract.rows) {
        lines.push(row.join(" | "));
      }
      return lines.join("\n");
    }

    case "xlsx": {
      const sections: string[] = [];
      for (const sheet of extract.sheets) {
        if (sheet.headers.length === 0 && sheet.rows.length === 0) continue;
        sections.push(`[Sheet: ${sheet.name}]`);
        sections.push(sheet.headers.join(" | "));
        sections.push(sheet.headers.map(() => "---").join(" | "));
        for (const row of sheet.rows) {
          sections.push(row.join(" | "));
        }
      }
      return sections.join("\n");
    }
  }
}

// ── Core builder ─────────────────────────────────────────────────────────────

type DocumentAttachment = {
  /** Original filename shown in UI. */
  name: string;
  document: AttachmentDocumentMeta;
};

export type BuildGatewayUserContentInput = {
  /** User's typed text, may be empty when only documents are attached. */
  userText: string;
  /** File attachments that carry extracted document metadata. */
  documentAttachments: DocumentAttachment[];
  /**
   * Hard ceiling for the combined text sent to the model.
   * When the sum of userText + all document blocks exceeds this,
   * document blocks are trimmed (last ones first) until it fits.
   * `null` = no limit.
   */
  maxChars: number | null;
};

export type BuildGatewayUserContentResult = {
  /** Combined text ready to send to the AI gateway. */
  content: string;
  /** Total characters in `content`. */
  charCount: number;
  /** True when one or more document blocks were shortened to respect `maxChars`. */
  truncated: boolean;
};

/**
 * Build the final user-message string for the AI gateway by combining the
 * user's typed text with extracted document content.
 *
 * Contract:
 * - Text-only messages (no document attachments) are returned unchanged —
 *   zero performance or formatting overhead for the existing chat flow.
 * - Each document is introduced with a separator line so the model can
 *   distinguish source material from the user's question.
 * - The function never throws; it always returns usable content.
 */
export function buildGatewayUserContent(
  input: BuildGatewayUserContentInput,
): BuildGatewayUserContentResult {
  const { userText, documentAttachments, maxChars } = input;

  // Fast path: no documents → return as-is.
  if (documentAttachments.length === 0) {
    const content = userText;
    return { content, charCount: content.length, truncated: false };
  }

  // Build each document block up-front.
  const blocks = documentAttachments.map((att) => {
    const format = att.document.format.toUpperCase();
    const truncatedNote = att.document.truncated ? " (truncated)" : "";
    const header = `--- Attached file: ${att.name} (${format}${truncatedNote}) ---`;
    const body = formatExtractForPrompt(att.document.extract);
    return `${header}\n${body}`;
  });

  // Assemble without limits first, then trim if needed.
  const assemble = (textPart: string, docBlocks: string[]): string => {
    const parts: string[] = [];
    if (textPart.trim()) parts.push(textPart.trim());
    parts.push(...docBlocks);
    return parts.join("\n\n");
  };

  let currentBlocks = [...blocks];
  let combined = assemble(userText, currentBlocks);

  if (maxChars === null || combined.length <= maxChars) {
    return {
      content: combined,
      charCount: combined.length,
      truncated: documentAttachments.some((a) => a.document.truncated),
    };
  }

  // Trim document blocks one at a time from the last attachment inward until
  // the combined content fits.  This preserves the first (most relevant)
  // attachment in full when possible.
  let trimmedAny = true;
  for (let i = currentBlocks.length - 1; i >= 0 && combined.length > maxChars; i--) {
    const budget =
      maxChars -
      assemble(userText, currentBlocks.slice(0, i)).length -
      "\n\n".length -
      currentBlocks[i]!.split("\n")[0]!.length - // preserve header line
      "\n".length;

    if (budget <= 0) {
      // Cannot fit even the header line — drop this block entirely.
      currentBlocks = [...currentBlocks.slice(0, i), ...currentBlocks.slice(i + 1)];
    } else {
      // Trim body to budget.
      const headerLine = currentBlocks[i]!.split("\n")[0]!;
      const body = currentBlocks[i]!.slice(headerLine.length + 1);
      currentBlocks[i] = `${headerLine}\n${body.slice(0, budget)}`;
    }

    combined = assemble(userText, currentBlocks);
    trimmedAny = true;
  }

  return {
    content: combined,
    charCount: combined.length,
    truncated: trimmedAny,
  };
}

// ── Part-extraction helper (used by send route) ───────────────────────────────

interface FilePart {
  type: string;
  name?: string;
  filename?: string;
  metadata?: {
    document?: AttachmentDocumentMeta;
  };
}

interface MessagePart {
  type: string;
  text?: string;
}

interface UIMessageLike {
  role: string;
  parts?: MessagePart[];
}

/**
 * Extract document attachments from the last user message in a conversation.
 * Only the last user message is inspected because prior context is already
 * in the AI's history as assistant replies.
 */
export function extractDocumentAttachments(
  messages: UIMessageLike[],
): DocumentAttachment[] {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser?.parts) return [];

  const attachments: DocumentAttachment[] = [];
  for (const part of lastUser.parts) {
    if (part.type !== "file") continue;
    const filePart = part as unknown as FilePart;
    const doc = filePart.metadata?.document;
    if (!doc) continue;
    const name = filePart.filename ?? filePart.name ?? "attachment";
    attachments.push({ name, document: doc });
  }
  return attachments;
}

/**
 * Extract the plain text from the last user message.
 */
export function extractUserText(messages: UIMessageLike[]): string {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser?.parts) return "";
  return lastUser.parts
    .filter((p) => p.type === "text" && p.text)
    .map((p) => p.text!)
    .join("\n");
}
