import {
  extractFirstJsonObject,
  stripWrappers,
  tryStrictParse,
} from "@/lib/listing-queue/json-parse-utils";
import type { BilingualText, ListingImagePlan } from "@/lib/image-plans/image-plan-types";

export type ImagePlanParseOptions = {
  expectedTotalCount: number;
  validReferenceImageIds: string[];
};

export type ImagePlanParseResult =
  | { ok: true; plan: ListingImagePlan }
  | { ok: false; error: string };

function nonEmptyString(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function normalizeReferenceImageIds(
  raw: unknown,
  validIdSet: Set<string>,
  orderedIds: string[]
): string[] | null {
  if (!Array.isArray(raw) || raw.length === 0) {
    return null;
  }
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === "number" && item >= 1 && item <= orderedIds.length) {
      out.push(orderedIds[item - 1]);
      continue;
    }
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (validIdSet.has(trimmed)) {
        out.push(trimmed);
        continue;
      }
      const asNum = Number.parseInt(trimmed, 10);
      if (
        !Number.isNaN(asNum) &&
        asNum >= 1 &&
        asNum <= orderedIds.length
      ) {
        out.push(orderedIds[asNum - 1]);
      }
    }
  }
  const unique = [...new Set(out)];
  return unique.length > 0 ? unique : null;
}

function parseBilingualText(raw: unknown): BilingualText | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const r = raw as Record<string, unknown>;
  const en = nonEmptyString(r.en);
  const zh = nonEmptyString(r.zh);
  if (!en || !zh) {
    return null;
  }
  return { en, zh };
}

function parseHero(
  raw: unknown,
  options: ImagePlanParseOptions
): ListingImagePlan["hero"] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const r = raw as Record<string, unknown>;
  const goal = parseBilingualText(r.goal);
  const coreSellingPoint = parseBilingualText(r.coreSellingPoint);
  const validIdSet = new Set(options.validReferenceImageIds);
  const referenceImageIds = normalizeReferenceImageIds(
    r.referenceImageIds,
    validIdSet,
    options.validReferenceImageIds
  );
  if (!goal || !coreSellingPoint || !referenceImageIds) {
    return null;
  }
  return { goal, coreSellingPoint, referenceImageIds };
}

function parseFeatures(
  raw: unknown,
  options: ImagePlanParseOptions
): ListingImagePlan["features"] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const validIdSet = new Set(options.validReferenceImageIds);
  const out: ListingImagePlan["features"] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const r = item as Record<string, unknown>;
    const sellingPoint = parseBilingualText(r.sellingPoint);
    const copySuggestion = parseBilingualText(r.copySuggestion);
    const referenceImageIds = normalizeReferenceImageIds(
      r.referenceImageIds,
      validIdSet,
      options.validReferenceImageIds
    );
    if (sellingPoint && copySuggestion && referenceImageIds) {
      out.push({ sellingPoint, copySuggestion, referenceImageIds });
    }
  }
  return out;
}

function parseLifestyles(
  raw: unknown,
  options: ImagePlanParseOptions
): ListingImagePlan["lifestyles"] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const validIdSet = new Set(options.validReferenceImageIds);
  const out: ListingImagePlan["lifestyles"] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const r = item as Record<string, unknown>;
    const scene = parseBilingualText(r.scene);
    const targetUser = parseBilingualText(r.targetUser);
    const referenceImageIds = normalizeReferenceImageIds(
      r.referenceImageIds,
      validIdSet,
      options.validReferenceImageIds
    );
    if (scene && targetUser && referenceImageIds) {
      out.push({ scene, targetUser, referenceImageIds });
    }
  }
  return out;
}

function parseComparisons(
  raw: unknown,
  options: ImagePlanParseOptions
): ListingImagePlan["comparisons"] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const validIdSet = new Set(options.validReferenceImageIds);
  const out: ListingImagePlan["comparisons"] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const r = item as Record<string, unknown>;
    const comparisonContent = parseBilingualText(r.comparisonContent);
    const comparisonFocus = parseBilingualText(r.comparisonFocus);
    const referenceImageIds = normalizeReferenceImageIds(
      r.referenceImageIds,
      validIdSet,
      options.validReferenceImageIds
    );
    if (comparisonContent && comparisonFocus && referenceImageIds) {
      out.push({ comparisonContent, comparisonFocus, referenceImageIds });
    }
  }
  return out;
}

export function parseListingImagePlan(
  rawText: string,
  options: ImagePlanParseOptions
): ImagePlanParseResult {
  const cleaned = stripWrappers(rawText);
  let parsed: unknown = tryStrictParse(cleaned);
  if (!parsed) {
    const extracted = extractFirstJsonObject(cleaned);
    if (extracted) {
      parsed = tryStrictParse(extracted);
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Could not parse JSON from model output" };
  }

  const r = parsed as Record<string, unknown>;
  const hero = parseHero(r.hero, options);
  const features = parseFeatures(r.features, options);
  const lifestyles = parseLifestyles(r.lifestyles, options);
  const comparisons = parseComparisons(r.comparisons, options);

  if (!hero) {
    return { ok: false, error: "Invalid or missing hero section" };
  }
  if (features === null) {
    return { ok: false, error: "Invalid features section" };
  }
  if (lifestyles === null) {
    return { ok: false, error: "Invalid lifestyles section" };
  }
  if (comparisons === null) {
    return { ok: false, error: "Invalid comparisons section" };
  }

  const actualTotal =
    1 + features.length + lifestyles.length + comparisons.length;
  if (actualTotal !== options.expectedTotalCount) {
    return {
      ok: false,
      error: `Image count mismatch: expected ${options.expectedTotalCount} (including hero), got ${actualTotal}`,
    };
  }

  return {
    ok: true,
    plan: { hero, features, lifestyles, comparisons },
  };
}
