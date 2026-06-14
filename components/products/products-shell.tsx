"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  borderBottomBaseClass,
  primaryButtonClass,
  subCardClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import { AMAZON_DOMAINS, DEFAULT_AMAZON_DOMAIN } from "@/lib/rainforest/domains";
import { cn, fetcher } from "@/lib/utils";

type ProductPreview = {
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

type SavedProduct = ProductPreview & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

type LookupResponse = {
  product: ProductPreview;
  raw: unknown;
  creditsUsed: number | null;
  existsInDb: boolean;
};

type ProductsResponse = { products: SavedProduct[] };

export function ProductsShell() {
  const { t } = useTranslation();
  const { status } = useSession();

  const [asin, setAsin] = useState("");
  const [amazonDomain, setAmazonDomain] = useState<string>(DEFAULT_AMAZON_DOMAIN);
  const [looking, setLooking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<ProductPreview | null>(null);
  const [previewRaw, setPreviewRaw] = useState<unknown>(null);
  const [previewCredits, setPreviewCredits] = useState<number | null>(null);
  const [existsInDb, setExistsInDb] = useState(false);

  const swrKey = status === "authenticated" ? "/api/products" : null;
  const { data, isLoading, mutate } = useSWR<ProductsResponse>(swrKey, fetcher, {
    revalidateOnFocus: false,
  });
  const products = data?.products ?? [];

  const handleLookup = async () => {
    const trimmed = asin.trim().toUpperCase();
    if (!trimmed) {
      toast.error(t("products.errors.asinRequired"));
      return;
    }
    setLooking(true);
    setPreview(null);
    try {
      const res = await fetch("/api/products/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asin: trimmed, amazonDomain }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? t("products.errors.lookupFailed"));
        return;
      }
      const payload = json as LookupResponse;
      setPreview(payload.product);
      setPreviewRaw(payload.raw);
      setPreviewCredits(payload.creditsUsed);
      setExistsInDb(payload.existsInDb);
    } catch {
      toast.error(t("products.errors.lookupFailed"));
    } finally {
      setLooking(false);
    }
  };

  const handleSave = async () => {
    if (!preview) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asin: preview.asin,
          amazonDomain: preview.amazonDomain,
          raw: previewRaw,
          creditsUsed: previewCredits,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? t("products.errors.saveFailed"));
        return;
      }
      toast.success(t("products.saveSuccess"));
      setExistsInDb(true);
      await mutate();
    } catch {
      toast.error(t("products.errors.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        toast.error(json?.error ?? t("products.errors.deleteFailed"));
        return;
      }
      toast.success(t("products.deleteSuccess"));
      await mutate();
    } catch {
      toast.error(t("products.errors.deleteFailed"));
    }
  };

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
        {t("misc.loading")}
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {t("products.loginRequired")}
        </p>
        <Link className="text-primary text-sm underline" href="/login">
          {t("auth.signIn")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <header className={cn("shrink-0 px-6 py-4", borderBottomBaseClass)}>
        <h1 className="font-bold text-[22px] text-white tracking-tight">
          {t("products.title")}
        </h1>
        <p className="text-[13px] text-zinc-500">{t("products.subtitle")}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="flex w-full flex-col gap-5">
          <div className={cn(surfaceCardClass, "p-4")}>
            <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
              <div className="grid gap-1.5">
                <Label className="text-xs" htmlFor="product-asin">
                  {t("products.asinLabel")}
                </Label>
                <Input
                  id="product-asin"
                  onChange={(e) => setAsin(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void handleLookup();
                    }
                  }}
                  placeholder={t("products.asinPlaceholder")}
                  value={asin}
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs" htmlFor="product-domain">
                  {t("products.domainLabel")}
                </Label>
                <Select
                  onValueChange={setAmazonDomain}
                  value={amazonDomain}
                >
                  <SelectTrigger className="h-9" id="product-domain">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AMAZON_DOMAINS.map((d) => (
                      <SelectItem key={d.domain} value={d.domain}>
                        {d.labelZh}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-3">
              <Button
                className={primaryButtonClass}
                disabled={looking}
                onClick={() => void handleLookup()}
                size="sm"
                type="button"
              >
                {looking ? t("products.looking") : t("products.lookup")}
              </Button>
            </div>
          </div>

          {preview ? (
            <ProductPreviewCard
              existsInDb={existsInDb}
              onSave={() => void handleSave()}
              preview={preview}
              saving={saving}
            />
          ) : null}

          <div className="grid gap-2">
            <h2 className="font-semibold text-[15px] text-white">
              {t("products.savedTitle")}
            </h2>
            {isLoading && products.length === 0 ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div
                    className="h-16 animate-pulse rounded-xl border border-white/[0.08] bg-[#16161c]"
                    key={i}
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/[0.08] px-3 py-6 text-center text-xs text-zinc-500">
                {t("products.savedEmpty")}
              </p>
            ) : (
              <div className="grid gap-2">
                {products.map((p) => (
                  <SavedProductRow
                    key={p.id}
                    onDelete={() => void handleDelete(p.id)}
                    product={p}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductPreviewCard({
  preview,
  existsInDb,
  saving,
  onSave,
}: {
  preview: ProductPreview;
  existsInDb: boolean;
  saving: boolean;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={cn(surfaceCardClass, "p-4")}>
      <div className="flex gap-4">
        {preview.mainImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt={preview.title}
            className="h-28 w-28 shrink-0 rounded-md border border-white/[0.08] object-contain"
            src={preview.mainImage}
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="font-medium text-sm text-white leading-snug">
            {preview.title}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
            <span>ASIN: {preview.asin}</span>
            {preview.brand ? (
              <span>
                {t("products.brand")}: {preview.brand}
              </span>
            ) : null}
            {preview.price ? (
              <span>
                {t("products.price")}: {preview.price}
              </span>
            ) : null}
            {preview.rating != null ? (
              <span>
                {t("products.rating")}: {preview.rating}
                {preview.ratingsTotal != null
                  ? ` (${preview.ratingsTotal})`
                  : ""}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {preview.featureBullets.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs">
          {preview.featureBullets.slice(0, 8).map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}

      {preview.description ? (
        <p className="mt-3 line-clamp-4 text-xs text-zinc-400">
          {preview.description}
        </p>
      ) : null}

      <div className="mt-4 flex items-center gap-3">
        <Button
          className={existsInDb ? undefined : primaryButtonClass}
          disabled={saving}
          onClick={onSave}
          size="sm"
          type="button"
          variant={existsInDb ? "outline" : "default"}
        >
          {saving
            ? t("products.saving")
            : existsInDb
              ? t("products.updateInDb")
              : t("products.save")}
        </Button>
        {existsInDb ? (
          <span className="text-xs text-zinc-500">
            {t("products.alreadySaved")}
          </span>
        ) : null}
        {preview.link ? (
          <a
            className="text-[#6339F9] text-xs underline"
            href={preview.link}
            rel="noopener noreferrer"
            target="_blank"
          >
            {t("products.viewOnAmazon")}
          </a>
        ) : null}
      </div>
    </div>
  );
}

function SavedProductRow({
  product,
  onDelete,
}: {
  product: SavedProduct;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={cn(subCardClass, "flex items-center gap-3 p-3")}>
      {product.mainImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={product.title}
          className="h-12 w-12 shrink-0 rounded border border-white/[0.08] object-contain"
          src={product.mainImage}
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-zinc-200">{product.title}</p>
        <p className="text-xs text-zinc-500">
          {product.asin} · {product.amazonDomain}
          {product.price ? ` · ${product.price}` : ""}
        </p>
      </div>
      <Button
        className="text-zinc-500"
        onClick={onDelete}
        size="sm"
        type="button"
        variant="ghost"
      >
        {t("products.delete")}
      </Button>
    </div>
  );
}
