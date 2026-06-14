import "server-only";

import {
  JOB_COMPETITOR_CONTENT_MAX,
  JOB_COMPETITOR_TITLE_MAX,
} from "@/lib/queue/job-limits";
import { RAINFOREST_BASE_URL, rainforestApiKey } from "./config";
import { marketplaceForDomain } from "./domains";

const ASIN_PATTERN = /^[A-Z0-9]{10}$/i;
const REQUEST_TIMEOUT_MS = 30_000;

export class RainforestError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "RainforestError";
    this.status = status;
  }
}

/** Validates and normalizes an ASIN (10-char alphanumeric). */
export function parseAsin(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim().toUpperCase();
  return ASIN_PATTERN.test(trimmed) ? trimmed : null;
}

/** Summary fields extracted from a Rainforest product response for display/storage. */
export type AsinProductSummary = {
  asin: string;
  amazonDomain: string;
  marketplace: string | null;
  title: string;
  brand: string | null;
  price: string | null;
  mainImage: string | null;
  rating: number | null;
  ratingsTotal: number | null;
  featureBullets: string[];
  description: string | null;
  link: string | null;
};

export type RainforestFetchResult = {
  summary: AsinProductSummary;
  creditsUsed: number | null;
  raw: unknown;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Extracts summary fields from a raw Rainforest API response. */
export function extractAsinSummary(
  raw: unknown,
  asin: string,
  amazonDomain: string
): AsinProductSummary {
  const root = (raw ?? {}) as Record<string, unknown>;
  const product = (root.product ?? {}) as Record<string, unknown>;

  const mainImage = product.main_image as Record<string, unknown> | undefined;
  const buybox = product.buybox_winner as Record<string, unknown> | undefined;
  const priceObj = buybox?.price as Record<string, unknown> | undefined;

  const featureBullets = Array.isArray(product.feature_bullets)
    ? (product.feature_bullets as unknown[]).filter(
        (b): b is string => typeof b === "string"
      )
    : [];

  return {
    asin: (asString(product.asin) ?? asin).toUpperCase(),
    amazonDomain,
    marketplace: marketplaceForDomain(amazonDomain),
    title: asString(product.title) ?? "",
    brand: asString(product.brand),
    price: asString(priceObj?.raw),
    mainImage: asString(mainImage?.link),
    rating: asNumber(product.rating),
    ratingsTotal: asNumber(product.ratings_total),
    featureBullets,
    description: asString(product.description),
    link: asString(product.link),
  };
}

/** Maps a Rainforest summary to a competitor reference (title + content). */
export function summaryToCompetitorReference(summary: AsinProductSummary): {
  title: string;
  content: string;
} {
  const title = summary.title.slice(0, JOB_COMPETITOR_TITLE_MAX);
  const parts: string[] = [];
  if (summary.featureBullets.length > 0) {
    parts.push(summary.featureBullets.map((b) => `• ${b}`).join("\n"));
  }
  if (summary.description) {
    parts.push(summary.description);
  }
  const content = parts.join("\n\n").slice(0, JOB_COMPETITOR_CONTENT_MAX);
  return { title, content };
}

/** Fetches product data for an ASIN from the Rainforest API. */
export async function fetchAsinProduct(params: {
  asin: string;
  amazonDomain: string;
}): Promise<RainforestFetchResult> {
  const asin = parseAsin(params.asin);
  if (!asin) {
    throw new RainforestError("Invalid ASIN", 400);
  }

  const url = new URL(RAINFOREST_BASE_URL);
  url.searchParams.set("api_key", rainforestApiKey());
  url.searchParams.set("amazon_domain", params.amazonDomain);
  url.searchParams.set("asin", asin);
  url.searchParams.set("type", "product");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, { signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new RainforestError("Rainforest request timed out", 504);
    }
    throw new RainforestError("Failed to reach Rainforest API", 502);
  } finally {
    clearTimeout(timeout);
  }

  let raw: unknown;
  try {
    raw = await res.json();
  } catch {
    throw new RainforestError("Invalid response from Rainforest API", 502);
  }

  const root = (raw ?? {}) as Record<string, unknown>;
  const requestInfo = root.request_info as Record<string, unknown> | undefined;

  if (!res.ok || requestInfo?.success === false) {
    const message =
      asString(requestInfo?.message) ?? `Rainforest API error (${res.status})`;
    throw new RainforestError(message, res.status >= 400 ? res.status : 502);
  }

  if (!root.product) {
    throw new RainforestError("Product not found for this ASIN", 404);
  }

  return {
    summary: extractAsinSummary(raw, asin, params.amazonDomain),
    creditsUsed: asNumber(requestInfo?.credits_used_this_request),
    raw,
  };
}
