"use client";

import { Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AsinProductDTO } from "@/lib/asin/asin-mapper";
import type {
  ProductCompetitorDTO,
  ProductDetailDTO,
} from "@/lib/catalog/catalog-types";
import { useTranslation } from "@/lib/i18n/provider";
import { fetcher } from "@/lib/utils";

type LibraryResponse = { products: AsinProductDTO[] };
type DetailResponse = { product: ProductDetailDTO };

export function CompetitorTab({
  productId,
  competitors,
  onChanged,
}: {
  productId: string;
  competitors: ProductCompetitorDTO[];
  onChanged: (next: ProductDetailDTO) => void;
}) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const mutateLink = async (
    method: "POST" | "DELETE",
    asinProductId: string
  ) => {
    setBusy(asinProductId);
    try {
      const res = await fetch(`/api/catalog/${productId}/competitors`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asinProductId }),
      });
      if (!res.ok) {
        toast.error(t("catalog.detail.competitorLinkFailed"));
        return;
      }
      const data = (await res.json()) as DetailResponse;
      onChanged(data.product);
      toast.success(
        method === "POST"
          ? t("catalog.detail.competitorLinked")
          : t("catalog.detail.competitorUnlinked")
      );
    } catch {
      toast.error(t("catalog.detail.competitorLinkFailed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-sm">
          {competitors.length}
        </span>
        <Button
          onClick={() => setPicking((v) => !v)}
          size="sm"
          type="button"
          variant={picking ? "secondary" : "default"}
        >
          {picking ? (
            t("catalog.detail.competitorClose")
          ) : (
            <>
              <Plus className="mr-1 size-4" />
              {t("catalog.detail.competitorAdd")}
            </>
          )}
        </Button>
      </div>

      {picking ? (
        <CompetitorPicker
          busyId={busy}
          linkedIds={competitors.map((c) => c.asinProductId)}
          onAdd={(id) => void mutateLink("POST", id)}
        />
      ) : null}

      {competitors.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-10 text-center text-muted-foreground text-sm">
          {t("catalog.detail.competitorEmpty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {competitors.map((c) => (
            <li
              className="flex items-center gap-3 rounded-lg border bg-card p-2.5"
              key={c.id}
            >
              {c.mainImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={c.title}
                  className="size-12 shrink-0 rounded-md border object-cover"
                  src={c.mainImage}
                />
              ) : (
                <div className="size-12 shrink-0 rounded-md border bg-muted" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-sm">{c.title}</p>
                <p className="truncate text-muted-foreground text-xs">
                  {[c.brand, c.asin, c.amazonDomain]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <Button
                className="text-muted-foreground"
                disabled={busy === c.asinProductId}
                onClick={() => void mutateLink("DELETE", c.asinProductId)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CompetitorPicker({
  linkedIds,
  onAdd,
  busyId,
}: {
  linkedIds: string[];
  onAdd: (asinProductId: string) => void;
  busyId: string | null;
}) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const { data, isLoading } = useSWR<LibraryResponse>(
    `/api/products${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`,
    fetcher,
    { revalidateOnFocus: false }
  );

  const linked = useMemo(() => new Set(linkedIds), [linkedIds]);
  const candidates = (data?.products ?? []).filter((p) => !linked.has(p.id));

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3">
      <Input
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("catalog.detail.competitorSearch")}
        value={q}
      />
      {isLoading ? (
        <p className="px-1 py-4 text-center text-muted-foreground text-sm">
          {t("catalog.loading")}
        </p>
      ) : candidates.length === 0 ? (
        <p className="px-1 py-4 text-center text-muted-foreground text-sm">
          {t("catalog.detail.competitorPickerEmpty")}
        </p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
          {candidates.map((p) => (
            <li
              className="flex items-center gap-3 rounded-md border bg-background p-2"
              key={p.id}
            >
              {p.mainImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={p.title}
                  className="size-10 shrink-0 rounded-md border object-cover"
                  src={p.mainImage}
                />
              ) : (
                <div className="size-10 shrink-0 rounded-md border bg-muted" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{p.title}</p>
                <p className="truncate text-muted-foreground text-xs">
                  {[p.brand, p.asin].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Button
                disabled={busyId === p.id}
                onClick={() => onAdd(p.id)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Plus className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
