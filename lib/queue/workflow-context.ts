import {
  DEFAULT_OUTPUT_LANGUAGE,
  isListingOutputLanguage,
  type ListingOutputLanguage,
} from "@/src/services/buyer-language-service";
import {
  BULLET_COUNT_MAX,
  BULLET_COUNT_MIN,
  DEFAULT_BULLET_COUNT,
  DEFAULT_BULLET_WORD_COUNT,
  DEFAULT_TITLE_WORD_COUNT,
  JOB_BRAND_NAME_MAX,
  JOB_COMPETITOR_CONTENT_MAX,
  JOB_COMPETITOR_MAX,
  JOB_COMPETITOR_TITLE_MAX,
  LISTING_WORD_COUNT_MAX,
  LISTING_WORD_COUNT_MIN,
} from "./job-limits";
import type { BrandConfig, CompetitorReference } from "./job-types";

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

export function parseWordCountPreference(
  raw: unknown,
  defaultValue: number
): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return defaultValue;
  }
  const rounded = Math.round(raw);
  return Math.min(
    LISTING_WORD_COUNT_MAX,
    Math.max(LISTING_WORD_COUNT_MIN, rounded)
  );
}

export function parseTitleWordCount(raw: unknown): number {
  return parseWordCountPreference(raw, DEFAULT_TITLE_WORD_COUNT);
}

export function parseBulletWordCount(raw: unknown): number {
  return parseWordCountPreference(raw, DEFAULT_BULLET_WORD_COUNT);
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
