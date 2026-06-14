import {
  DEFAULT_OUTPUT_LANGUAGE,
  isListingOutputLanguage,
  type ListingOutputLanguage,
} from "@/src/services/buyer-language-service";
import {
  BULLET_CHARACTER_COUNT_MAX,
  BULLET_COUNT_MAX,
  BULLET_COUNT_MIN,
  DEFAULT_BULLET_CHARACTER_COUNT,
  DEFAULT_BULLET_COUNT,
  DEFAULT_TITLE_CHARACTER_COUNT,
  JOB_BRAND_NAME_MAX,
  JOB_COMPETITOR_CONTENT_MAX,
  JOB_COMPETITOR_MAX,
  JOB_COMPETITOR_TITLE_MAX,
  LISTING_CHARACTER_COUNT_MIN,
  TITLE_CHARACTER_COUNT_MAX,
} from "./job-limits";
import type { BrandConfig, CompetitorReference, StageData } from "./job-types";

export function createCompetitorReference(): CompetitorReference {
  return {
    id: crypto.randomUUID(),
    title: "",
    content: "",
  };
}

export function normalizeCompetitorRefs(
  raw: unknown
): CompetitorReference[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }

  const items: CompetitorReference[] = [];
  for (const entry of raw.slice(0, JOB_COMPETITOR_MAX)) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const e = entry as Record<string, unknown>;
    const title =
      typeof e.title === "string"
        ? e.title.trim().slice(0, JOB_COMPETITOR_TITLE_MAX)
        : "";
    const content =
      typeof e.content === "string"
        ? e.content.trim().slice(0, JOB_COMPETITOR_CONTENT_MAX)
        : "";
    if (!title && !content) {
      continue;
    }
    items.push({
      id:
        typeof e.id === "string" && e.id.trim()
          ? e.id.trim()
          : crypto.randomUUID(),
      title,
      content,
    });
  }

  return items;
}

export function parseOutputLanguage(raw: unknown): ListingOutputLanguage {
  if (typeof raw === "string" && isListingOutputLanguage(raw)) {
    return raw;
  }
  return DEFAULT_OUTPUT_LANGUAGE;
}

export function parseCharacterCountPreference(
  raw: unknown,
  defaultValue: number,
  max: number
): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return defaultValue;
  }
  const rounded = Math.round(raw);
  return Math.min(max, Math.max(LISTING_CHARACTER_COUNT_MIN, rounded));
}

export function parseTitleCharacterCount(raw: unknown): number {
  return parseCharacterCountPreference(
    raw,
    DEFAULT_TITLE_CHARACTER_COUNT,
    TITLE_CHARACTER_COUNT_MAX
  );
}

export function parseBulletCharacterCount(raw: unknown): number {
  return parseCharacterCountPreference(
    raw,
    DEFAULT_BULLET_CHARACTER_COUNT,
    BULLET_CHARACTER_COUNT_MAX
  );
}

/** Reads persisted title character target; accepts legacy `titleWordCount`. */
export function readTitleCharacterCount(
  stage: StageData | Record<string, unknown>
): number | undefined {
  const s = stage as Record<string, unknown>;
  if (typeof s.titleCharacterCount === "number") {
    return s.titleCharacterCount;
  }
  if (typeof s.titleWordCount === "number") {
    return s.titleWordCount;
  }
  return undefined;
}

/** Reads persisted bullet character target; accepts legacy `bulletWordCount`. */
export function readBulletCharacterCount(
  stage: StageData | Record<string, unknown>
): number | undefined {
  const s = stage as Record<string, unknown>;
  if (typeof s.bulletCharacterCount === "number") {
    return s.bulletCharacterCount;
  }
  if (typeof s.bulletWordCount === "number") {
    return s.bulletWordCount;
  }
  return undefined;
}

export function parseBulletCount(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_BULLET_COUNT;
  }
  const rounded = Math.round(raw);
  return Math.min(BULLET_COUNT_MAX, Math.max(BULLET_COUNT_MIN, rounded));
}

export function parseBrandConfig(raw: unknown): BrandConfig | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return undefined;
  }
  const r = raw as Record<string, unknown>;
  const name =
    typeof r.name === "string"
      ? r.name.trim().slice(0, JOB_BRAND_NAME_MAX)
      : "";
  if (!name) {
    return undefined;
  }
  const placement = r.placement === "end" ? "end" : "start";
  return { name, placement };
}
