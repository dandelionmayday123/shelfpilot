import type { AsinProduct } from "@prisma/client";
import type { AsinProductSummary } from "@/lib/rainforest/client";

export type AsinProductDTO = {
  id: string;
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
  createdAt: string;
  updatedAt: string;
};

function bulletsFromJson(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((b): b is string => typeof b === "string");
}

/** Maps a persisted AsinProduct row to a client-facing DTO (excludes rawJson). */
export function mapAsinProductDTO(row: AsinProduct): AsinProductDTO {
  return {
    id: row.id,
    asin: row.asin,
    amazonDomain: row.amazonDomain,
    marketplace: row.marketplace,
    title: row.title,
    brand: row.brand,
    price: row.price,
    mainImage: row.mainImage,
    rating: row.rating,
    ratingsTotal: row.ratingsTotal,
    featureBullets: bulletsFromJson(row.featureBulletsJson),
    description: row.description,
    link: row.link,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Maps a freshly fetched Rainforest summary to the same DTO shape (no id yet). */
export function mapSummaryToPreviewDTO(
  summary: AsinProductSummary
): Omit<AsinProductDTO, "id" | "createdAt" | "updatedAt"> {
  return {
    asin: summary.asin,
    amazonDomain: summary.amazonDomain,
    marketplace: summary.marketplace,
    title: summary.title,
    brand: summary.brand,
    price: summary.price,
    mainImage: summary.mainImage,
    rating: summary.rating,
    ratingsTotal: summary.ratingsTotal,
    featureBullets: summary.featureBullets,
    description: summary.description,
    link: summary.link,
  };
}
