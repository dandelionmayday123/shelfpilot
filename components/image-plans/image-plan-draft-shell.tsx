"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ProductContextBanner,
  useProductContext,
} from "@/components/catalog/product-context-banner";
import { buildProductInfo } from "@/lib/catalog/product-context";
import { Button } from "@/components/ui/button";
import {
  borderBottomBaseClass,
  primaryButtonClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/lib/i18n/provider";
import {
  IMAGE_COUNT_DEFAULT,
  IMAGE_COUNT_MAX,
  IMAGE_COUNT_MIN,
  IMAGE_PLAN_TITLE_MAX,
} from "@/lib/image-plans/image-plan-limits";
import type { ReferenceImage } from "@/lib/image-plans/image-plan-types";
import { generateUUID } from "@/lib/utils";
import { ListingSourcePicker } from "./listing-source-picker";
import { ReferenceImagesUpload } from "./reference-images-upload";

function deriveTitle(notes: string): string {
  const line = notes.trim().split("\n")[0]?.trim() ?? "";
  if (!line) {
    return "图片需求任务";
  }
  return line.length > IMAGE_PLAN_TITLE_MAX
    ? line.slice(0, IMAGE_PLAN_TITLE_MAX)
    : line;
}

export function ImagePlanDraftShell() {
  const { t } = useTranslation();
  const router = useRouter();
  const { status } = useSession();
  const searchParams = useSearchParams();
  const productId = searchParams.get("productId");
  const { product } = useProductContext(productId);
  const [prefilled, setPrefilled] = useState(false);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [imageCount, setImageCount] = useState(IMAGE_COUNT_DEFAULT);
  const [sourceListingJobId, setSourceListingJobId] = useState<string | null>(
    null
  );
  const [referenceImages, setReferenceImages] = useState<ReferenceImage[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!product || prefilled) {
      return;
    }
    setTitle((prev) => (prev.trim() ? prev : product.name));
    setNotes((prev) => (prev.trim() ? prev : buildProductInfo(product)));
    setPrefilled(true);
  }, [product, prefilled]);

  const canSubmit =
    referenceImages.length >= 1 &&
    (notes.trim().length > 0 || Boolean(sourceListingJobId));

  const handleSubmit = async () => {
    if (!canSubmit) {
      toast.error(t("imagePlans.validation.contextRequired"));
      return;
    }
    setSubmitting(true);
    const clientRequestId = generateUUID();
    try {
      const createRes = await fetch("/api/image-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || deriveTitle(notes),
          notes,
          imageCount,
          sourceListingJobId,
          referenceImages,
          ...(productId ? { productId } : {}),
        }),
      });
      if (!createRes.ok) {
        const data = (await createRes.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "Create failed");
      }
      const { job } = (await createRes.json()) as { job: { id: string } };

      router.replace(`/image-plans/${encodeURIComponent(job.id)}`);

      void fetch(`/api/image-plans/${job.id}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": clientRequestId,
        },
        body: JSON.stringify({ clientRequestId }),
      })
        .then(async (genRes) => {
          if (!genRes.ok) {
            const data = (await genRes.json().catch(() => ({}))) as {
              error?: string;
            };
            toast.error(data.error ?? t("imagePlans.generate.failed"));
          }
        })
        .catch(() => {
          toast.error(t("imagePlans.generate.failed"));
        });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("imagePlans.create.failed")
      );
    } finally {
      setSubmitting(false);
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
          {t("imagePlans.loginRequired")}
        </p>
        <Link className="text-primary text-sm underline" href="/login">
          {t("auth.signIn")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <header
        className={cn(
          "flex shrink-0 items-center justify-between gap-3 px-4 py-3",
          borderBottomBaseClass
        )}
      >
        <div className="min-w-0">
          <h1 className="font-bold text-[22px] text-white tracking-tight">
            {t("imagePlans.new")}
          </h1>
          <p className="truncate text-[13px] text-zinc-500">
            {t("imagePlans.newSubtitle")}
          </p>
        </div>
        <Link
          className="text-[13px] text-zinc-500 underline-offset-4 hover:text-white hover:underline"
          href="/image-plans"
        >
          {t("imagePlans.backToList")}
        </Link>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4">
          {productId ? <ProductContextBanner productId={productId} /> : null}
          <div className={cn(surfaceCardClass, "p-4")}>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="image-plan-title">
                  {t("imagePlans.form.title")}
                </Label>
                <Input
                  id="image-plan-title"
                  maxLength={IMAGE_PLAN_TITLE_MAX}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("imagePlans.form.titlePlaceholder")}
                  value={title}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="image-plan-count">
                  {t("imagePlans.form.imageCount")}
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    className="max-w-[5rem] tabular-nums"
                    id="image-plan-count"
                    inputMode="numeric"
                    max={IMAGE_COUNT_MAX}
                    min={IMAGE_COUNT_MIN}
                    onChange={(e) => {
                      const next = Number.parseInt(e.target.value, 10);
                      if (Number.isNaN(next)) {
                        return;
                      }
                      setImageCount(
                        Math.min(
                          IMAGE_COUNT_MAX,
                          Math.max(IMAGE_COUNT_MIN, next)
                        )
                      );
                    }}
                    type="number"
                    value={imageCount}
                  />
                  <span className="text-muted-foreground text-xs">
                    {t("imagePlans.form.imagesUnit")}
                  </span>
                </div>
                <p className="text-muted-foreground text-xs">
                  {t("imagePlans.form.imageCountHint")}
                </p>
              </div>
            </div>
          </div>

          <div className={cn(surfaceCardClass, "p-4")}>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label>{t("imagePlans.form.referenceImages")}</Label>
                <ReferenceImagesUpload
                  images={referenceImages}
                  onChange={setReferenceImages}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="image-plan-notes">
                  {t("imagePlans.form.notes")}
                </Label>
                <Textarea
                  className="min-h-[120px] resize-y"
                  id="image-plan-notes"
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("imagePlans.form.notesPlaceholder")}
                  value={notes}
                />
              </div>
            </div>
          </div>

          <div className={cn(surfaceCardClass, "p-4")}>
            <div className="grid gap-2">
              <Label>{t("imagePlans.form.listingSource")}</Label>
              <ListingSourcePicker
                onChange={setSourceListingJobId}
                value={sourceListingJobId}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              className={primaryButtonClass}
              disabled={!canSubmit || submitting}
              onClick={() => void handleSubmit()}
              type="button"
            >
              {submitting
                ? t("imagePlans.generate.running")
                : t("imagePlans.generate.submit")}
            </Button>
          </div>

          <p className="text-center text-[13px] text-zinc-500 leading-relaxed">
            {t("imagePlans.draft.hint")}
          </p>
        </div>
      </div>
    </div>
  );
}
