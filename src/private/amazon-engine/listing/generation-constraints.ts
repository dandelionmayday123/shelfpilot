import {
  DEFAULT_BULLET_COUNT as DEFAULT_BULLET_COUNT_VALUE,
  DEFAULT_BULLET_WORD_COUNT as DEFAULT_BULLET_WORD_COUNT_VALUE,
  DEFAULT_TITLE_WORD_COUNT as DEFAULT_TITLE_WORD_COUNT_VALUE,
  OPERATIONAL_WORD_TOLERANCE as OPERATIONAL_WORD_TOLERANCE_VALUE,
} from "@/lib/queue/job-limits";
import {
  parseBulletCount,
  parseBulletWordCount,
  parseTitleWordCount,
} from "@/lib/queue/workflow-context";

export {
  DEFAULT_BULLET_COUNT,
  OPERATIONAL_WORD_TOLERANCE,
} from "@/lib/queue/job-limits";

/**
 * Operational listing-shape constraints consumed by the semantic prompt
 * assembler. Title/bullet word targets are soft (±5); bullet count is hard.
 */
export type ListingGenerationConstraints = {
  titleTargetWords: number;
  bulletTargetWords: number;
  bulletCount: number;
};

export function buildListingGenerationConstraints(input?: {
  titleWordCount?: number;
  bulletWordCount?: number;
  bulletCount?: number;
}): ListingGenerationConstraints {
  return {
    titleTargetWords: parseTitleWordCount(input?.titleWordCount),
    bulletTargetWords: parseBulletWordCount(input?.bulletWordCount),
    bulletCount: parseBulletCount(input?.bulletCount),
  };
}

/** User-message block injected by the semantic prompt assembler. */
export function formatOperationalTargetsSection(
  operational: ListingGenerationConstraints
): string {
  const {
    bulletCount: n,
    titleTargetWords: t,
    bulletTargetWords: w,
  } = operational;
  const tol = OPERATIONAL_WORD_TOLERANCE_VALUE;
  return [
    "Operational targets:",
    `- Bullet count (N, HARD): exactly ${n} bullets in bulletsEn and bulletsZh`,
    `- Title word count (T, soft): target ${t} words, acceptable range ${t - tol}–${t + tol} words`,
    `- Each bullet word count (W, soft): target ${w} words per bullet, acceptable range ${w - tol}–${w + tol} words (subtitle + body)`,
    "",
    "Count English words by splitting on whitespace. N must be exact; T and W may vary within ±5 of target.",
  ].join("\n");
}

export const DEFAULT_LISTING_GENERATION_CONSTRAINTS: ListingGenerationConstraints =
  {
    titleTargetWords: DEFAULT_TITLE_WORD_COUNT_VALUE,
    bulletTargetWords: DEFAULT_BULLET_WORD_COUNT_VALUE,
    bulletCount: DEFAULT_BULLET_COUNT_VALUE,
  };
