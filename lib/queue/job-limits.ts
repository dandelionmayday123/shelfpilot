/** Shared field limits for listing queue jobs. */
export const JOB_TITLE_MAX = 120;
export const JOB_PRODUCT_INFO_MAX = 32_000;
/** Batch keyword CSVs can be large; Postgres TEXT has no practical cap here. */
export const JOB_KEYWORDS_MAX = 2_000_000;
export const JOB_REVIEW_NOTES_MAX = 4_000;
export const JOB_COMPETITOR_MAX = 10;
export const JOB_COMPETITOR_TITLE_MAX = 500;
export const JOB_COMPETITOR_CONTENT_MAX = 16_000;
export const JOB_BRAND_NAME_MAX = 120;

/** Soft generation targets for listing title and bullet character counts. */
export const DEFAULT_TITLE_CHARACTER_COUNT = 250;
export const DEFAULT_BULLET_CHARACTER_COUNT = 330;
export const LISTING_CHARACTER_COUNT_MIN = 50;
export const TITLE_CHARACTER_COUNT_MAX = 500;
export const BULLET_CHARACTER_COUNT_MAX = 500;

/** Amazon listing bullet slot count (generation contract). */
export const DEFAULT_BULLET_COUNT = 5;
export const BULLET_COUNT_MIN = 1;
export const BULLET_COUNT_MAX = 10;

/** Acceptable deviation from title/bullet character targets (soft constraint). */
export const OPERATIONAL_CHARACTER_TOLERANCE = 15;
