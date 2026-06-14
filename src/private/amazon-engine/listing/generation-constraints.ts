import {
  DEFAULT_BULLET_COUNT as DEFAULT_BULLET_COUNT_VALUE,
  DEFAULT_BULLET_CHARACTER_COUNT as DEFAULT_BULLET_CHARACTER_COUNT_VALUE,
  DEFAULT_TITLE_CHARACTER_COUNT as DEFAULT_TITLE_CHARACTER_COUNT_VALUE,
  OPERATIONAL_CHARACTER_TOLERANCE as OPERATIONAL_CHARACTER_TOLERANCE_VALUE,
} from "@/lib/queue/job-limits";
import {
  parseBulletCharacterCount,
  parseBulletCount,
  parseTitleCharacterCount,
} from "@/lib/queue/workflow-context";

export {
  DEFAULT_BULLET_COUNT,
  OPERATIONAL_CHARACTER_TOLERANCE,
} from "@/lib/queue/job-limits";

/**
 * Operational listing-shape constraints consumed by the semantic prompt
 * assembler. Title/bullet character targets are soft; bullet count is hard.
 */
export type ListingGenerationConstraints = {
  titleTargetCharacters: number;
  bulletTargetCharacters: number;
  bulletCount: number;
};

export function buildListingGenerationConstraints(input?: {
  titleCharacterCount?: number;
  bulletCharacterCount?: number;
  bulletCount?: number;
}): ListingGenerationConstraints {
  return {
    titleTargetCharacters: parseTitleCharacterCount(input?.titleCharacterCount),
    bulletTargetCharacters: parseBulletCharacterCount(
      input?.bulletCharacterCount
    ),
    bulletCount: parseBulletCount(input?.bulletCount),
  };
}

/** User-message block injected by the semantic prompt assembler. */
export function formatOperationalTargetsSection(
  operational: ListingGenerationConstraints
): string {
  const {
    bulletCount: n,
    titleTargetCharacters: t,
    bulletTargetCharacters: w,
  } = operational;
  const tol = OPERATIONAL_CHARACTER_TOLERANCE_VALUE;
  return [
    "Operational targets:",
    `- Bullet count (N, HARD): exactly ${n} bullets in bulletsListing and bulletsZh`,
    `- Title character count (T, soft): target ${t} characters in titleListing, acceptable range ${t - tol}–${t + tol} characters`,
    `- Each bullet character count (W, soft): target ${w} characters per bulletsListing entry, acceptable range ${w - tol}–${w + tol} characters (subtitle + body)`,
    "",
    "Count characters in titleListing and bulletsListing text. N must be exact; T and W may vary within the acceptable range.",
  ].join("\n");
}

export const DEFAULT_LISTING_GENERATION_CONSTRAINTS: ListingGenerationConstraints =
  {
    titleTargetCharacters: DEFAULT_TITLE_CHARACTER_COUNT_VALUE,
    bulletTargetCharacters: DEFAULT_BULLET_CHARACTER_COUNT_VALUE,
    bulletCount: DEFAULT_BULLET_COUNT_VALUE,
  };
