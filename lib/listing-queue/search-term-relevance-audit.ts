import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { keywordLookupKey } from "./keywords";

export type RelevanceAuditReport = {
  candidateKeywords: string[];
  removedKeywords: string[];
  retainedKeywords: string[];
  removalRate: number;
  top50Removed: string[];
  top50Retained: string[];
};

function toRemovedKeySet(removedKeywords: string[]): Set<string> {
  const keys = new Set<string>();
  for (const keyword of removedKeywords) {
    const key = keywordLookupKey(keyword);
    if (key) {
      keys.add(key);
    }
  }
  return keys;
}

/**
 * Build a relevance audit report from post-brand/IP candidates and irrelevant output.
 * Lists preserve candidate search-volume order (caller passes sorted candidates).
 */
export function buildRelevanceAuditReport(
  candidateKeywords: string[],
  irrelevantKeywords: string[]
): RelevanceAuditReport {
  const removedKeys = toRemovedKeySet(irrelevantKeywords);

  const removedKeywords: string[] = [];
  const retainedKeywords: string[] = [];

  for (const keyword of candidateKeywords) {
    const key = keywordLookupKey(keyword);
    if (key && removedKeys.has(key)) {
      removedKeywords.push(keyword);
      continue;
    }
    retainedKeywords.push(keyword);
  }

  const candidateCount = candidateKeywords.length;
  const removalRate =
    candidateCount === 0 ? 0 : removedKeywords.length / candidateCount;

  return {
    candidateKeywords,
    removedKeywords,
    retainedKeywords,
    removalRate,
    top50Removed: removedKeywords.slice(0, 50),
    top50Retained: retainedKeywords.slice(0, 50),
  };
}

function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function formatKeywordList(keywords: string[]): string {
  if (keywords.length === 0) {
    return "_None_";
  }
  return keywords.map((keyword, index) => `${index + 1}. ${keyword}`).join("\n");
}

export function formatRelevanceAuditReportMarkdown(
  report: RelevanceAuditReport,
  meta?: {
    marketplace?: string;
    productInfo?: string;
    browseNode?: string;
    promptVersion?: string;
    generatedAt?: string;
  }
): string {
  const lines: string[] = ["# Relevance Audit Report", ""];

  if (meta) {
    if (meta.generatedAt) {
      lines.push(`- **Generated at:** ${meta.generatedAt}`);
    }
    if (meta.marketplace) {
      lines.push(`- **Marketplace:** ${meta.marketplace}`);
    }
    if (meta.browseNode) {
      lines.push(`- **Browse Node:** ${meta.browseNode}`);
    }
    if (meta.promptVersion) {
      lines.push(`- **Relevance prompt:** ${meta.promptVersion}`);
    }
    if (meta.productInfo) {
      lines.push("- **Product information:**");
      lines.push("");
      lines.push("```");
      lines.push(meta.productInfo);
      lines.push("```");
    }
    lines.push("");
  }

  lines.push("## Summary", "");
  lines.push(`| Metric | Count |`);
  lines.push(`| --- | ---: |`);
  lines.push(`| Candidate Keywords | ${report.candidateKeywords.length} |`);
  lines.push(`| Removed Keywords | ${report.removedKeywords.length} |`);
  lines.push(`| Retained Keywords | ${report.retainedKeywords.length} |`);
  lines.push(`| Removal Rate | ${formatPercent(report.removalRate)} |`);
  lines.push("");

  lines.push("## Top 50 Removed", "");
  lines.push(formatKeywordList(report.top50Removed));
  lines.push("");

  lines.push("## Top 50 Retained", "");
  lines.push(formatKeywordList(report.top50Retained));
  lines.push("");

  lines.push("## All Candidate Keywords", "");
  lines.push(formatKeywordList(report.candidateKeywords));
  lines.push("");

  lines.push("## All Removed Keywords", "");
  lines.push(formatKeywordList(report.removedKeywords));
  lines.push("");

  lines.push("## All Retained Keywords", "");
  lines.push(formatKeywordList(report.retainedKeywords));

  return lines.join("\n");
}

export function isRelevanceAuditReportEnabled(): boolean {
  return (
    process.env.RELEVANCE_AUDIT_REPORT === "true" ||
    process.env.DEBUG_SEARCH_TERM_BUILDER === "true"
  );
}

export type PersistRelevanceAuditReportInput = {
  report: RelevanceAuditReport;
  reportDir?: string;
  prefix?: string;
  meta?: Parameters<typeof formatRelevanceAuditReportMarkdown>[1];
  rawResponse?: string;
  extraJson?: Record<string, unknown>;
};

export type PersistedRelevanceAuditReport = {
  jsonPath: string;
  mdPath: string;
  rawPath?: string;
};

function timestampSlug(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function resolveReportPath(raw: string): string {
  return path.isAbsolute(raw) ? raw : path.join(process.cwd(), raw);
}

/** Write Relevance Audit Report as `.json` + `.md` (and optional `.raw.txt`). */
export function persistRelevanceAuditReport(
  input: PersistRelevanceAuditReportInput
): PersistedRelevanceAuditReport {
  const reportDir = resolveReportPath(
    input.reportDir?.trim() || "reports/relevance-audit"
  );
  const prefix = input.prefix?.trim() || "relevance-audit";
  const slug = timestampSlug();

  mkdirSync(reportDir, { recursive: true });

  const jsonPath = path.join(reportDir, `${prefix}-${slug}.json`);
  const mdPath = path.join(reportDir, `${prefix}-${slug}.md`);

  const markdown = formatRelevanceAuditReportMarkdown(input.report, input.meta);
  const payload = {
    generatedAt: input.meta?.generatedAt ?? new Date().toISOString(),
    ...input.extraJson,
    report: input.report,
  };

  writeFileSync(jsonPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  writeFileSync(mdPath, `${markdown}\n`, "utf8");

  let rawPath: string | undefined;
  if (input.rawResponse !== undefined) {
    rawPath = path.join(reportDir, `${prefix}-${slug}.raw.txt`);
    writeFileSync(rawPath, `${input.rawResponse}\n`, "utf8");
  }

  return { jsonPath, mdPath, rawPath };
}
