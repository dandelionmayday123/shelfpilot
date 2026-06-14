import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildRelevanceAuditReport,
  formatRelevanceAuditReportMarkdown,
  persistRelevanceAuditReport,
} from "@/lib/listing-queue/search-term-relevance-audit";

describe("buildRelevanceAuditReport", () => {
  it("splits removed and retained in candidate order", () => {
    const candidates = [
      "boys belt",
      "canvas belt women",
      "seatbelt extender",
      "checkered belt",
    ];

    const report = buildRelevanceAuditReport(candidates, [
      "boys belt",
      "seatbelt extender",
    ]);

    expect(report.candidateKeywords).toEqual(candidates);
    expect(report.removedKeywords).toEqual(["boys belt", "seatbelt extender"]);
    expect(report.retainedKeywords).toEqual([
      "canvas belt women",
      "checkered belt",
    ]);
    expect(report.removalRate).toBeCloseTo(0.5);
    expect(report.top50Removed).toEqual(["boys belt", "seatbelt extender"]);
    expect(report.top50Retained).toEqual([
      "canvas belt women",
      "checkered belt",
    ]);
  });

  it("dedupes removed keys case-insensitively against candidates", () => {
    const candidates = ["Canvas Belt", "plaid belt"];
    const report = buildRelevanceAuditReport(candidates, ["canvas belt"]);

    expect(report.removedKeywords).toEqual(["Canvas Belt"]);
    expect(report.retainedKeywords).toEqual(["plaid belt"]);
  });

  it("caps top 50 lists without changing totals", () => {
    const candidates = Array.from({ length: 60 }, (_, index) => `keyword-${index}`);
    const removed = candidates.slice(0, 55);
    const report = buildRelevanceAuditReport(candidates, removed);

    expect(report.removedKeywords).toHaveLength(55);
    expect(report.retainedKeywords).toHaveLength(5);
    expect(report.top50Removed).toHaveLength(50);
    expect(report.top50Retained).toHaveLength(5);
    expect(report.removalRate).toBeCloseTo(55 / 60);
  });
});

describe("persistRelevanceAuditReport", () => {
  it("writes json and markdown report files", () => {
    const reportDir = mkdtempSync(path.join(tmpdir(), "relevance-audit-"));
    const report = buildRelevanceAuditReport(
      ["boys belt", "canvas belt women"],
      ["boys belt"]
    );

    const persisted = persistRelevanceAuditReport({
      report,
      reportDir,
      prefix: "test-audit",
      meta: { marketplace: "US" },
    });

    const saved = JSON.parse(readFileSync(persisted.jsonPath, "utf8")) as {
      report: typeof report;
    };
    expect(saved.report.removalRate).toBeCloseTo(0.5);
    expect(readFileSync(persisted.mdPath, "utf8")).toContain(
      "# Relevance Audit Report"
    );
  });
});

describe("formatRelevanceAuditReportMarkdown", () => {
  it("includes summary and keyword sections", () => {
    const report = buildRelevanceAuditReport(
      ["boys belt", "canvas belt women"],
      ["boys belt"]
    );

    const markdown = formatRelevanceAuditReportMarkdown(report, {
      marketplace: "US",
      promptVersion: "amazon/search-terms/search-terms-relevance-v4.md",
    });

    expect(markdown).toContain("# Relevance Audit Report");
    expect(markdown).toContain("| Candidate Keywords | 2 |");
    expect(markdown).toContain("| Removed Keywords | 1 |");
    expect(markdown).toContain("| Retained Keywords | 1 |");
    expect(markdown).toContain("| Removal Rate | 50.0% |");
    expect(markdown).toContain("## Top 50 Removed");
    expect(markdown).toContain("1. boys belt");
    expect(markdown).toContain("## Top 50 Retained");
    expect(markdown).toContain("1. canvas belt women");
  });
});
