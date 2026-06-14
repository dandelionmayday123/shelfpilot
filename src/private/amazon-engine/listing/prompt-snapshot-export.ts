import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type PromptSnapshotMetadata = {
  jobId?: string;
  marketplace: string;
  language: string;
  timestamp: string;
};

export type ResponseSnapshotMetadata = PromptSnapshotMetadata & {
  /** Distinguishes initial generation from a revision pass. */
  pass?: "initial" | "revision";
  finishReason?: string;
  textLength: number;
};

export type PromptSnapshotContent = {
  system: string;
  user: string;
  metadata: PromptSnapshotMetadata;
};

export function isPromptSnapshotExportEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.DEBUG_PROMPT_SNAPSHOT === "true"
  );
}

function sanitizeJobId(jobId: string): string {
  const cleaned = jobId.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/_+/g, "_");
  return cleaned || "unknown";
}

function snapshotTimestampForFilename(date: Date): string {
  return date
    .toISOString()
    .replace(/:/g, "-")
    .replace(/\.\d{3}Z$/, "");
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

function buildSnapshotMarkdown(input: PromptSnapshotContent): string {
  const { system, user, metadata } = input;
  const systemChars = system.length;
  const userChars = user.length;
  const totalChars = systemChars + userChars;
  const systemWords = countWords(system);
  const userWords = countWords(user);
  const totalWords = systemWords + userWords;

  return `# Prompt Snapshot

## Metadata

Job ID: ${metadata.jobId ?? "unknown"}
Marketplace: ${metadata.marketplace}
Language: ${metadata.language}
Timestamp: ${metadata.timestamp}

## System Prompt

${system}

--------------------------------------------------

## User Prompt

${user}

--------------------------------------------------

## Estimated Length

System chars: ${systemChars}
User chars: ${userChars}
Total chars: ${totalChars}

System words: ${systemWords}
User words: ${userWords}
Total words: ${totalWords}
`;
}

/**
 * Writes the exact LLM-bound prompt to `./debug-prompts/{jobId}-{timestamp}.md`.
 * No-op unless `NODE_ENV=development` or `DEBUG_PROMPT_SNAPSHOT=true`.
 */
export async function writePromptSnapshot(
  input: PromptSnapshotContent
): Promise<string | null> {
  if (!isPromptSnapshotExportEnabled()) {
    return null;
  }

  const jobPart = sanitizeJobId(input.metadata.jobId ?? "unknown");
  const timestampPart = snapshotTimestampForFilename(
    new Date(input.metadata.timestamp)
  );
  const filename = `${jobPart}-${timestampPart}.md`;
  const dir = path.join(process.cwd(), "debug-prompts");
  const filePath = path.join(dir, filename);

  await mkdir(dir, { recursive: true });
  await writeFile(filePath, buildSnapshotMarkdown(input), "utf8");

  return filePath;
}

function buildResponseSnapshotText(
  rawText: string,
  metadata: ResponseSnapshotMetadata
): string {
  return [
    "# Semantic Listing Response",
    "",
    `Job ID: ${metadata.jobId ?? "unknown"}`,
    `Marketplace: ${metadata.marketplace}`,
    `Language: ${metadata.language}`,
    `Pass: ${metadata.pass ?? "initial"}`,
    `Timestamp: ${metadata.timestamp}`,
    `Text length: ${metadata.textLength}`,
    `Finish reason: ${metadata.finishReason ?? "(unknown)"}`,
    "",
    "---",
    "",
    rawText,
    "",
  ].join("\n");
}

/**
 * Writes model response to `./debug-prompts/{jobId}-{timestamp}[-revision].response.txt`.
 * Caller gates on debug env flags.
 */
export async function writeResponseSnapshot(input: {
  rawText: string;
  metadata: ResponseSnapshotMetadata;
}): Promise<string | null> {
  const jobPart = sanitizeJobId(input.metadata.jobId ?? "unknown");
  const timestampPart = snapshotTimestampForFilename(
    new Date(input.metadata.timestamp)
  );
  const passSuffix =
    input.metadata.pass === "revision" ? "-revision" : "";
  const filename = `${jobPart}-${timestampPart}${passSuffix}.response.txt`;
  const dir = path.join(process.cwd(), "debug-prompts");
  const filePath = path.join(dir, filename);

  await mkdir(dir, { recursive: true });
  await writeFile(
    filePath,
    buildResponseSnapshotText(input.rawText, input.metadata),
    "utf8"
  );

  return filePath;
}
