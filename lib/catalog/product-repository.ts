import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { buildPipelineSummary } from "./catalog-mapper";
import type { CreateProductInput, UpdateProductInput } from "./catalog-types";

const productDetailInclude = {
  assets: { orderBy: { createdAt: "desc" } },
  competitorLinks: { include: { asinProduct: true } },
} satisfies Prisma.ProductInclude;

function toJsonInput(value: unknown): Prisma.InputJsonValue {
  return (value ?? null) as Prisma.InputJsonValue;
}

export function createProduct(userId: string, input: CreateProductInput) {
  return prisma.product.create({
    data: {
      userId,
      name: input.name,
      brand: input.brand ?? null,
      marketplace: input.marketplace ?? "US",
      rawDescription: input.rawDescription ?? null,
      sellingPointsJson: toJsonInput(input.sellingPoints ?? []),
      attributesJson: toJsonInput(input.attributes ?? {}),
      targetAudience: input.targetAudience ?? null,
      useCasesJson: toJsonInput(input.useCases ?? []),
      extractionMeta: input.extractionMeta
        ? toJsonInput(input.extractionMeta)
        : Prisma.JsonNull,
      ...(input.assetUrls?.length
        ? {
            assets: {
              create: input.assetUrls.map((url) => ({
                url,
                kind: "uploaded",
                source: "ingestion",
              })),
            },
          }
        : {}),
    },
    include: { assets: true },
  });
}

export function listProductsByUser(userId: string, q?: string) {
  return prisma.product.findMany({
    where: {
      userId,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { brand: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: { assets: { orderBy: { createdAt: "asc" }, take: 1 } },
  });
}

export function getProductDetailForUser(userId: string, id: string) {
  return prisma.product.findFirst({
    where: { id, userId },
    include: productDetailInclude,
  });
}

export function updateProduct(
  userId: string,
  id: string,
  patch: UpdateProductInput
) {
  const data: Prisma.ProductUpdateManyMutationInput = {};
  if (patch.name !== undefined) {
    data.name = patch.name;
  }
  if (patch.brand !== undefined) {
    data.brand = patch.brand;
  }
  if (patch.marketplace !== undefined) {
    data.marketplace = patch.marketplace;
  }
  if (patch.rawDescription !== undefined) {
    data.rawDescription = patch.rawDescription;
  }
  if (patch.sellingPoints !== undefined) {
    data.sellingPointsJson = toJsonInput(patch.sellingPoints);
  }
  if (patch.attributes !== undefined) {
    data.attributesJson = toJsonInput(patch.attributes);
  }
  if (patch.targetAudience !== undefined) {
    data.targetAudience = patch.targetAudience;
  }
  if (patch.useCases !== undefined) {
    data.useCasesJson = toJsonInput(patch.useCases);
  }
  if (patch.extractionMeta !== undefined) {
    data.extractionMeta = patch.extractionMeta
      ? toJsonInput(patch.extractionMeta)
      : Prisma.JsonNull;
  }
  return prisma.product.updateMany({ where: { id, userId }, data });
}

export function deleteProductForUser(userId: string, id: string) {
  return prisma.product.deleteMany({ where: { id, userId } });
}

/**
 * Loads the latest related job/chat per pipeline stage and folds them into a
 * status summary. Kept here (not the mapper) because it issues queries.
 */
export async function loadProductPipeline(userId: string, productId: string) {
  const [latestListingJob, latestImagePlanJob, latestStudioChat] =
    await Promise.all([
      prisma.listingJob.findFirst({
        where: { userId, productId },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.imagePlanJob.findFirst({
        where: { userId, productId },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.appChat.findFirst({
        where: { userId, productId },
        orderBy: { updatedAt: "desc" },
        select: { id: true },
      }),
    ]);

  return buildPipelineSummary({
    latestListingJob,
    latestImagePlanJob,
    latestStudioChatId: latestStudioChat?.id ?? null,
  });
}
