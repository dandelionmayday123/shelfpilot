/**
 * Listing self-evaluation — hard QA for user directives + listing viability.
 *
 * `selfEval.passed === false` triggers at most one revision pass.
 * Readability / naturalness / stuffingRisk are informational only.
 */

import { OPERATIONAL_CHARACTER_TOLERANCE } from "@/lib/queue/job-limits";
import type {
  BrandConfig,
  GenerationConstraints,
  SelfEvalResult,
} from "@/lib/queue/job-types";
import { checkBrandTitlePlacement } from "@/src/private/amazon-engine/brand-detection/brand-title";

export interface RunSelfEvalInput {
  listing: { title: string; bullets: string[]; description?: string };
  constraints?: GenerationConstraints;
  brand?: BrandConfig;
  expectedBulletCount?: number;
  titleTargetCharacters?: number;
  bulletTargetCharacters?: number;
}

const DEFAULT_BULLET_COUNT = 5;

export function runSelfEval(input: RunSelfEvalInput): SelfEvalResult {
  const failures = collectHardFailures(input);
  const characterAdvisories = collectCharacterCountAdvisories(input);

  const dimensions = {
    readability: scoreReadability(input.listing),
    naturalness: scoreNaturalness(input.listing),
    stuffingRisk: scoreStuffingRisk(input.listing),
  };

  const informational = [
    dimensions.readability,
    dimensions.naturalness,
    1 - dimensions.stuffingRisk,
  ];
  const score =
    informational.reduce((sum, v) => sum + v, 0) / informational.length;

  let revisionAdvice: string | undefined;
  if (failures.length > 0) {
    revisionAdvice = buildRevisionAdvice(failures);
    if (characterAdvisories.length > 0) {
      revisionAdvice = `${revisionAdvice}\n${characterAdvisories.join("\n")}`;
    }
  }

  return {
    score,
    dimensions,
    passed: failures.length === 0,
    ...(revisionAdvice ? { revisionAdvice } : {}),
  };
}

type HardFailure =
  | { code: "missing_title" }
  | { code: "missing_bullets"; expected: number; got: number }
  | { code: "bullet_count_mismatch"; expected: number; got: number }
  | { code: "must_not_include"; term: string }
  | { code: "must_include_missing"; term: string }
  | { code: "title_required_missing"; term: string }
  | {
      code: "brand_placement_wrong";
      name: string;
      placement: BrandConfig["placement"];
    };

function collectHardFailures(input: RunSelfEvalInput): HardFailure[] {
  const failures: HardFailure[] = [];

  if (!input.listing.title.trim()) {
    failures.push({ code: "missing_title" });
  }

  const nonEmptyBullets = input.listing.bullets.filter(
    (b) => b.trim().length > 0
  );
  const expected = input.expectedBulletCount ?? DEFAULT_BULLET_COUNT;

  if (nonEmptyBullets.length === 0) {
    failures.push({
      code: "missing_bullets",
      expected,
      got: 0,
    });
  } else if (nonEmptyBullets.length !== expected) {
    failures.push({
      code: "bullet_count_mismatch",
      expected,
      got: nonEmptyBullets.length,
    });
  }

  const fullText = `${input.listing.title}\n${input.listing.bullets.join("\n")}\n${input.listing.description ?? ""}`;
  const fullLower = fullText.toLowerCase();
  const titleLower = input.listing.title.toLowerCase();

  for (const term of input.constraints?.mustNotInclude ?? []) {
    const t = term.trim().toLowerCase();
    if (t && fullLower.includes(t)) {
      failures.push({ code: "must_not_include", term });
    }
  }

  for (const term of input.constraints?.mustInclude ?? []) {
    const t = term.trim().toLowerCase();
    if (t && !fullLower.includes(t)) {
      failures.push({ code: "must_include_missing", term });
    }
  }

  for (const term of input.constraints?.titleRequired ?? []) {
    const t = term.trim().toLowerCase();
    if (t && !titleLower.includes(t)) {
      failures.push({ code: "title_required_missing", term });
    }
  }

  if (
    input.brand &&
    !checkBrandTitlePlacement(input.listing.title, input.brand)
  ) {
    failures.push({
      code: "brand_placement_wrong",
      name: input.brand.name,
      placement: input.brand.placement,
    });
  }

  return failures;
}

function countCharacters(text: string): number {
  return text.trim().length;
}

/** Soft T/W guidance — appended to revision advice when hard failures exist. */
function collectCharacterCountAdvisories(input: RunSelfEvalInput): string[] {
  const lines: string[] = [];
  const tol = OPERATIONAL_CHARACTER_TOLERANCE;
  const titleTarget = input.titleTargetCharacters;
  const bulletTarget = input.bulletTargetCharacters;

  if (titleTarget != null) {
    const got = countCharacters(input.listing.title);
    if (got < titleTarget - tol || got > titleTarget + tol) {
      lines.push(
        `Title has ${got} characters; target ${titleTarget} (acceptable ${titleTarget - tol}–${titleTarget + tol}). Adjust titleListing length.`
      );
    }
  }

  if (bulletTarget != null) {
    for (const [index, bullet] of input.listing.bullets.entries()) {
      const got = countCharacters(bullet);
      if (got < bulletTarget - tol || got > bulletTarget + tol) {
        lines.push(
          `Bullet ${index + 1} has ${got} characters; target ${bulletTarget} (acceptable ${bulletTarget - tol}–${bulletTarget + tol}). Adjust bulletsListing[${index}] length.`
        );
      }
    }
  }

  return lines;
}

function buildRevisionAdvice(failures: HardFailure[]): string {
  const lines: string[] = [];
  for (const f of failures) {
    switch (f.code) {
      case "missing_title":
        lines.push("The listing is missing a title. Produce a concrete title.");
        break;
      case "missing_bullets":
        lines.push(
          `Produce at least ${f.expected} non-empty bullet strings (got ${f.got}).`
        );
        break;
      case "bullet_count_mismatch":
        lines.push(
          `Produce exactly ${f.expected} non-empty bullets (got ${f.got}).`
        );
        break;
      case "must_not_include":
        lines.push(
          `The listing contains a forbidden term: "${f.term}". Remove it and any close paraphrases.`
        );
        break;
      case "must_include_missing":
        lines.push(
          `The listing must include this term somewhere: "${f.term}".`
        );
        break;
      case "title_required_missing":
        lines.push(`The title must include this term: "${f.term}".`);
        break;
      case "brand_placement_wrong":
        lines.push(
          f.placement === "start"
            ? `The title must START with the brand name "${f.name}" verbatim. Do not put " - ", " | ", ":", or "—" immediately after the brand name.`
            : `The title must END with the brand name "${f.name}" verbatim.`
        );
        break;
      default: {
        const _exhaustive: never = f;
        throw new Error(
          `Unhandled self-eval failure: ${JSON.stringify(_exhaustive)}`
        );
      }
    }
  }
  return lines.join("\n");
}

function scoreReadability(listing: RunSelfEvalInput["listing"]): number {
  const lengths = listing.bullets
    .map((b) => b.trim().split(/\s+/g).filter(Boolean).length)
    .filter((n) => n > 0);
  if (lengths.length === 0) {
    return 0.5;
  }
  const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  if (avg < 4 || avg > 60) {
    return 0.3;
  }
  if (avg < 8 || avg > 45) {
    return 0.55;
  }
  if (avg < 12 || avg > 30) {
    return 0.75;
  }
  return 0.9;
}

function scoreNaturalness(listing: RunSelfEvalInput["listing"]): number {
  const sample = `${listing.title}\n${listing.bullets.join("\n")}`;
  let score = 0.9;
  if (/[!?]{2,}/.test(sample)) {
    score -= 0.2;
  }
  if (/(?:[A-Z]{4,}\s+){2,}/.test(sample)) {
    score -= 0.2;
  }
  return Math.max(0, score);
}

function scoreStuffingRisk(listing: RunSelfEvalInput["listing"]): number {
  const tokens = `${listing.title} ${listing.bullets.join(" ")}`
    .toLowerCase()
    .split(/[^a-z0-9\u4e00-\u9fff]+/g)
    .filter((t) => t.length >= 4);
  if (tokens.length === 0) {
    return 0;
  }
  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  let repeats = 0;
  for (const c of counts.values()) {
    if (c >= 4) {
      repeats += c - 3;
    }
  }
  return Math.min(1, repeats / tokens.length);
}
