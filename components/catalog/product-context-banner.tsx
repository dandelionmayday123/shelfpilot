"use client";

import Link from "next/link";
import { Boxes } from "lucide-react";
import useSWR from "swr";
import type { ProductDetailDTO } from "@/lib/catalog/catalog-types";
import { useTranslation } from "@/lib/i18n/provider";
import { fetcher } from "@/lib/utils";

type DetailResponse = { product: ProductDetailDTO };

/**
 * Loads the owning Product (「我的商品」) referenced by a `?productId=` query.
 * SWR dedupes the request so the banner and any prefill logic share one fetch.
 */
export function useProductContext(productId: string | null) {
  const { data, isLoading } = useSWR<DetailResponse>(
    productId ? `/api/catalog/${productId}` : null,
    fetcher,
    { revalidateOnFocus: false }
  );
  return { product: data?.product ?? null, isLoading };
}

/** Compact banner shown atop a workshop when launched from a product. */
export function ProductContextBanner({ productId }: { productId: string }) {
  const { t } = useTranslation();
  const { product } = useProductContext(productId);

  if (!product) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <Boxes className="size-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs">
            {t("catalog.context.creatingFor")}
          </p>
          <p className="truncate font-medium text-sm">{product.name}</p>
        </div>
      </div>
      <Link
        className="shrink-0 text-primary text-xs underline-offset-4 hover:underline"
        href={`/catalog/${product.id}`}
      >
        {t("catalog.context.viewProduct")}
      </Link>
    </div>
  );
}
