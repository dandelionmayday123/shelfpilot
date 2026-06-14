import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { AsinProductSummary } from "@/lib/rainforest/client";

export type UpsertAsinProductInput = {
  summary: AsinProductSummary;
  raw: unknown;
  creditsUsed: number | null;
};

/** Looks up a cached product by ASIN + domain (globally shared). */
export function getAsinProduct(asin: string, amazonDomain: string) {
  return prisma.asinProduct.findUnique({
    where: {
      asin_amazonDomain: {
        asin: asin.toUpperCase(),
        amazonDomain: amazonDomain.toLowerCase(),
      },
    },
  });
}

/** Inserts or updates a product record keyed by ASIN + domain. */
export function upsertAsinProduct(
  input: UpsertAsinProductInput,
  userId: string
) {
  const { summary, raw, creditsUsed } = input;
  const data = {
    asin: summary.asin.toUpperCase(),
    amazonDomain: summary.amazonDomain.toLowerCase(),
    marketplace: summary.marketplace,
    title: summary.title,
    brand: summary.brand,
    price: summary.price,
    mainImage: summary.mainImage,
    rating: summary.rating,
    ratingsTotal: summary.ratingsTotal,
    featureBulletsJson: summary.featureBullets as unknown as Prisma.InputJsonValue,
    description: summary.description,
    link: summary.link,
    rawJson: (raw ?? {}) as Prisma.InputJsonValue,
    creditsUsed,
  };

  return prisma.asinProduct.upsert({
    where: {
      asin_amazonDomain: {
        asin: data.asin,
        amazonDomain: data.amazonDomain,
      },
    },
    create: { ...data, createdByUserId: userId },
    update: data,
  });
}
