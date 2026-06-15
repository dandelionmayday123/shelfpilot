"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { CompetitorTab } from "@/components/catalog/competitor-tab";
import {
  ProductFormPanel,
  type ProductFormValue,
  serializeProductForm,
} from "@/components/catalog/product-form-panel";
import { Button } from "@/components/ui/button";
import type {
  PipelineStepStatus,
  ProductDetailDTO,
  ProductPipelineSummary,
} from "@/lib/catalog/catalog-types";
import { useTranslation } from "@/lib/i18n/provider";
import { fetcher } from "@/lib/utils";

type DetailResponse = { product: ProductDetailDTO };
type Tab = "info" | "competitors" | "media";

function detailToForm(p: ProductDetailDTO): ProductFormValue {
  return {
    name: p.name,
    brand: p.brand ?? "",
    marketplace: p.marketplace,
    sellingPoints: p.sellingPoints,
    attributes: Object.entries(p.attributes).map(([key, value]) => ({
      key,
      value,
    })),
    targetAudience: p.targetAudience ?? "",
    useCases: p.useCases.join(", "),
    rawDescription: p.rawDescription ?? "",
  };
}

export function ProductDetailShell({ productId }: { productId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { status } = useSession();
  const [tab, setTab] = useState<Tab>("info");
  const [form, setForm] = useState<ProductFormValue | null>(null);
  const [saving, setSaving] = useState(false);

  const swrKey =
    status === "authenticated" ? `/api/catalog/${productId}` : null;
  const { data, error, isLoading, mutate } = useSWR<DetailResponse>(
    swrKey,
    fetcher,
    { revalidateOnFocus: false }
  );
  const product = data?.product;

  useEffect(() => {
    if (product && !form) {
      setForm(detailToForm(product));
    }
  }, [product, form]);

  const handleSave = async () => {
    if (!form) {
      return;
    }
    const payload = serializeProductForm(form);
    if (!payload.name) {
      toast.error(t("catalog.errors.nameRequired"));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/catalog/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        toast.error(json?.error ?? t("catalog.errors.saveFailed"));
        return;
      }
      toast.success(t("catalog.saveSuccess"));
      await mutate();
    } catch {
      toast.error(t("catalog.errors.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t("catalog.detail.deleteConfirm"))) {
      return;
    }
    try {
      const res = await fetch(`/api/catalog/${productId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error(t("catalog.errors.deleteFailed"));
        return;
      }
      toast.success(t("catalog.deleteSuccess"));
      router.push("/catalog");
    } catch {
      toast.error(t("catalog.errors.deleteFailed"));
    }
  };

  if (status === "loading" || (isLoading && !product)) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
        {t("catalog.loading")}
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {t("catalog.detail.notFound")}
        </p>
        <Link className="text-primary text-sm underline" href="/catalog">
          {t("catalog.backToList")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <header className="shrink-0 border-b px-6 py-4">
        <Link
          className="text-muted-foreground text-xs hover:underline"
          href="/catalog"
        >
          ← {t("catalog.backToList")}
        </Link>
        <h1 className="mt-1 font-semibold text-lg tracking-tight">
          {product.name}
        </h1>
        <p className="text-muted-foreground text-xs">
          {[product.brand, product.marketplace].filter(Boolean).join(" · ")}
        </p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          <PipelineSection
            pipeline={product.pipeline}
            productId={productId}
          />

          <div className="inline-flex w-fit rounded-lg border bg-muted/30 p-0.5 text-sm">
            {(["info", "competitors", "media"] as Tab[]).map((tabKey) => (
              <button
                className={`rounded-md px-4 py-1.5 ${
                  tab === tabKey
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground"
                }`}
                key={tabKey}
                onClick={() => setTab(tabKey)}
                type="button"
              >
                {t(
                  tabKey === "info"
                    ? "catalog.detail.tabInfo"
                    : tabKey === "competitors"
                      ? "catalog.detail.tabCompetitors"
                      : "catalog.detail.tabMedia"
                )}
              </button>
            ))}
          </div>

          {tab === "info" && form ? (
            <div className="rounded-xl border bg-card p-4 shadow-sm">
              <ProductFormPanel
                onChange={setForm}
                showRawDescription
                value={form}
              />
              <div className="mt-4 flex items-center gap-3">
                <Button
                  disabled={saving}
                  onClick={() => void handleSave()}
                  type="button"
                >
                  {saving
                    ? t("catalog.detail.saving")
                    : t("catalog.detail.save")}
                </Button>
                <Button
                  className="text-destructive"
                  onClick={() => void handleDelete()}
                  type="button"
                  variant="ghost"
                >
                  {t("catalog.detail.delete")}
                </Button>
              </div>
            </div>
          ) : null}

          {tab === "competitors" ? (
            <CompetitorTab
              competitors={product.competitors}
              onChanged={(next) => {
                void mutate({ product: next }, { revalidate: false });
              }}
              productId={productId}
            />
          ) : null}

          {tab === "media" ? (
            <MediaTab assets={product.assets} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MediaTab({
  assets,
}: {
  assets: ProductDetailDTO["assets"];
}) {
  const { t } = useTranslation();
  if (!assets.length) {
    return (
      <p className="rounded-md border border-dashed px-3 py-10 text-center text-muted-foreground text-sm">
        {t("catalog.detail.mediaComingSoon")}
      </p>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {assets.map((asset) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={asset.name ?? asset.id}
          className="aspect-square w-full rounded-lg border object-cover"
          key={asset.id}
          src={asset.url}
        />
      ))}
    </div>
  );
}

const STATUS_STYLES: Record<PipelineStepStatus, string> = {
  not_started: "bg-muted text-muted-foreground",
  in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
};

function PipelineSection({
  pipeline,
  productId,
}: {
  pipeline: ProductPipelineSummary;
  productId: string;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <h2 className="mb-2 font-medium text-sm">
        {t("catalog.detail.pipeline")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <StepCard
          createHref={`/queue/new?productId=${productId}`}
          label={t("catalog.detail.stepCopy")}
          openHref={
            pipeline.copy.jobId ? `/queue/${pipeline.copy.jobId}` : null
          }
          status={pipeline.copy.status}
        />
        <StepCard
          createHref={`/image-plans/new?productId=${productId}`}
          label={t("catalog.detail.stepImagePlan")}
          openHref={
            pipeline.imagePlan.jobId
              ? `/image-plans/${pipeline.imagePlan.jobId}`
              : null
          }
          status={pipeline.imagePlan.status}
        />
        <StepCard
          createHref={`/studio/new?productId=${productId}`}
          label={t("catalog.detail.stepImage")}
          openHref={
            pipeline.image.chatId ? `/studio/${pipeline.image.chatId}` : null
          }
          status={pipeline.image.status}
        />
      </div>
    </div>
  );
}

function StepCard({
  label,
  status,
  openHref,
  createHref,
}: {
  label: string;
  status: PipelineStepStatus;
  openHref: string | null;
  createHref: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="font-medium text-sm">{label}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] ${STATUS_STYLES[status]}`}
        >
          {t(`catalog.status.${status}` as const)}
        </span>
      </div>
      <div className="flex gap-2">
        {openHref ? (
          <Button asChild size="sm" variant="outline">
            <Link href={openHref}>
              {status === "completed"
                ? t("catalog.detail.stepOpen")
                : t("catalog.detail.stepContinue")}
            </Link>
          </Button>
        ) : (
          <Button asChild size="sm">
            <Link href={createHref}>{t("catalog.detail.stepCreate")}</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
