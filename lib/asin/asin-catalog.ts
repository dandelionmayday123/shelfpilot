import "server-only";

import type { AsinProduct, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type ProductCatalogScope =
  | { mode: "company"; companyId: string; userId: string }
  | { mode: "personal"; userId: string };

/** Resolves whether the user sees a company catalog or a personal one. */
export async function resolveProductCatalogScope(
  userId: string,
): Promise<ProductCatalogScope> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true },
  });
  if (user?.companyId) {
    return { mode: "company", companyId: user.companyId, userId };
  }
  return { mode: "personal", userId };
}

function buildSearchFilter(
  term: string | undefined,
): Prisma.AsinProductWhereInput | undefined {
  const q = term?.trim();
  if (!q) {
    return undefined;
  }
  return {
    OR: [
      { asin: { contains: q, mode: "insensitive" } },
      { title: { contains: q, mode: "insensitive" } },
      { brand: { contains: q, mode: "insensitive" } },
    ],
  };
}

/** Lists products visible in the caller's catalog (company-scoped or personal). */
export async function listCatalogAsinProducts(
  scope: ProductCatalogScope,
  search?: string,
): Promise<AsinProduct[]> {
  const productFilter = buildSearchFilter(search);

  if (scope.mode === "company") {
    const rows = await prisma.companyAsinProduct.findMany({
      where: {
        companyId: scope.companyId,
        ...(productFilter ? { asinProduct: productFilter } : {}),
      },
      include: { asinProduct: true },
      orderBy: { asinProduct: { updatedAt: "desc" } },
      take: 200,
    });
    return rows.map((row) => row.asinProduct);
  }

  return prisma.asinProduct.findMany({
    where: {
      createdByUserId: scope.userId,
      ...productFilter,
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

/** Whether a product is already in the caller's catalog (not the global cache). */
export async function isAsinProductInCatalog(
  scope: ProductCatalogScope,
  asinProductId: string,
): Promise<boolean> {
  if (scope.mode === "company") {
    const link = await prisma.companyAsinProduct.findUnique({
      where: {
        companyId_asinProductId: {
          companyId: scope.companyId,
          asinProductId,
        },
      },
      select: { id: true },
    });
    return Boolean(link);
  }

  const row = await prisma.asinProduct.findFirst({
    where: { id: asinProductId, createdByUserId: scope.userId },
    select: { id: true },
  });
  return Boolean(row);
}

/** Adds a global cache row to the caller's catalog. Idempotent. */
export async function linkAsinProductToCatalog(
  scope: ProductCatalogScope,
  asinProductId: string,
): Promise<void> {
  if (scope.mode === "company") {
    await prisma.companyAsinProduct.upsert({
      where: {
        companyId_asinProductId: {
          companyId: scope.companyId,
          asinProductId,
        },
      },
      create: {
        companyId: scope.companyId,
        asinProductId,
        addedByUserId: scope.userId,
      },
      update: {},
    });
  }
}

/**
 * Removes a product from the caller's catalog. Company members only unlink;
 * the global Rainforest cache row is kept for cross-tenant reuse.
 */
export async function removeAsinProductFromCatalog(
  scope: ProductCatalogScope,
  asinProductId: string,
): Promise<boolean> {
  if (scope.mode === "company") {
    const result = await prisma.companyAsinProduct.deleteMany({
      where: {
        companyId: scope.companyId,
        asinProductId,
      },
    });
    return result.count > 0;
  }

  const result = await prisma.asinProduct.deleteMany({
    where: {
      id: asinProductId,
      createdByUserId: scope.userId,
    },
  });
  return result.count > 0;
}
