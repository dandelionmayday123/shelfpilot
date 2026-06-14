"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProductDTO } from "@/lib/catalog/catalog-types";
import { useTranslation } from "@/lib/i18n/provider";
import { fetcher } from "@/lib/utils";

type CatalogResponse = { products: ProductDTO[] };

export function CatalogShell() {
  const { t } = useTranslation();
  const { status } = useSession();
  const [query, setQuery] = useState("");

  const swrKey = status === "authenticated" ? "/api/catalog" : null;
  const { data, isLoading } = useSWR<CatalogResponse>(swrKey, fetcher, {
    revalidateOnFocus: false,
  });

  const products = (data?.products ?? []).filter((p) => {
    if (!query.trim()) {
      return true;
    }
    const q = query.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.brand?.toLowerCase().includes(q) ?? false)
    );
  });

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
        {t("catalog.loading")}
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {t("catalog.loginRequired")}
        </p>
        <Link className="text-primary text-sm underline" href="/login">
          {t("auth.signIn")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b px-6 py-4">
        <div>
          <h1 className="font-semibold text-lg tracking-tight">
            {t("catalog.title")}
          </h1>
          <p className="text-muted-foreground text-xs">
            {t("catalog.subtitle")}
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/catalog/new">{t("catalog.new")}</Link>
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <Input
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("catalog.searchPlaceholder")}
            value={query}
          />

          {isLoading && products.length === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  className="h-32 animate-pulse rounded-xl border bg-muted/20"
                  key={i}
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="rounded-md border border-dashed px-3 py-10 text-center text-muted-foreground text-sm">
              {t("catalog.empty")}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductCard({ product }: { product: ProductDTO }) {
  return (
    <Link
      className="flex gap-3 rounded-xl border bg-card p-3 shadow-sm transition-colors hover:border-primary/40"
      href={`/catalog/${product.id}`}
    >
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/20">
        {product.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt={product.name}
            className="h-full w-full object-cover"
            src={product.coverImage}
          />
        ) : (
          <span className="text-muted-foreground text-xs">—</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm">{product.name}</p>
        <p className="mt-0.5 truncate text-muted-foreground text-xs">
          {[product.brand, product.marketplace].filter(Boolean).join(" · ")}
        </p>
        {product.sellingPoints.length ? (
          <p className="mt-1 line-clamp-2 text-muted-foreground text-xs">
            {product.sellingPoints.join(" · ")}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
