"use client";

import { Copy } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useCopyToClipboard } from "usehooks-ts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  copyTextFromBilingual,
  formatBilingualText,
} from "@/lib/image-plans/bilingual-text";
import { useTranslation } from "@/lib/i18n/provider";
import type {
  BilingualText,
  ListingImagePlan,
  ReferenceImage,
} from "@/lib/image-plans/image-plan-types";

function BilingualFieldBlock({
  label,
  text,
  onCopy,
}: {
  label: string;
  text: BilingualText;
  onCopy: (value: string) => void;
}) {
  const { t } = useTranslation();
  const display = formatBilingualText(text);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium text-muted-foreground text-xs">{label}</p>
        <Button
          className="h-7 shrink-0 px-2 text-xs"
          onClick={() => onCopy(copyTextFromBilingual(text))}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Copy className="mr-1 h-3 w-3" />
          {t("queue.job.copy")}
        </Button>
      </div>
      <p className="text-sm leading-relaxed">{display}</p>
    </div>
  );
}

function ReferenceImageStrip({
  imageIds,
  imageById,
  onPreview,
}: {
  imageIds: string[];
  imageById: Map<string, ReferenceImage>;
  onPreview: (image: ReferenceImage) => void;
}) {
  const { t } = useTranslation();
  const images = imageIds
    .map((id) => imageById.get(id))
    .filter((img): img is ReferenceImage => Boolean(img));

  if (images.length === 0) {
    return (
      <p className="text-muted-foreground text-xs">
        {t("imagePlans.result.referenceImagesMissing")}
      </p>
    );
  }

  return (
    <div className="space-y-1">
      <p className="font-medium text-muted-foreground text-xs">
        {t("imagePlans.result.referenceImages")}
      </p>
      <div className="flex flex-wrap gap-2">
        {images.map((img) => (
          <button
            className="h-20 w-20 overflow-hidden rounded-md border bg-muted/30 transition hover:ring-2 hover:ring-ring"
            key={img.id}
            onClick={() => onPreview(img)}
            type="button"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={img.name}
              className="h-full w-full object-cover"
              src={img.url}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ListingImagePlanPanel({
  plan,
  referenceImages,
}: {
  plan: ListingImagePlan;
  referenceImages: ReferenceImage[];
}) {
  const { t } = useTranslation();
  const [, copyToClipboard] = useCopyToClipboard();
  const [previewImage, setPreviewImage] = useState<ReferenceImage | null>(null);

  const imageById = useMemo(
    () => new Map(referenceImages.map((img) => [img.id, img])),
    [referenceImages]
  );

  const copyText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      toast.error(t("queue.job.copyEmpty"));
      return;
    }
    await copyToClipboard(trimmed);
    toast.success(t("queue.job.copySuccess"));
  };

  return (
    <>
      <div className="space-y-6">
        <section className="rounded-lg border bg-card p-4">
          <h3 className="mb-3 font-semibold text-sm">
            {t("imagePlans.result.hero")}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <BilingualFieldBlock
              label={t("imagePlans.result.goal")}
              onCopy={(v) => void copyText(v)}
              text={plan.hero.goal}
            />
            <BilingualFieldBlock
              label={t("imagePlans.result.coreSellingPoint")}
              onCopy={(v) => void copyText(v)}
              text={plan.hero.coreSellingPoint}
            />
          </div>
          <div className="mt-3">
            <ReferenceImageStrip
              imageById={imageById}
              imageIds={plan.hero.referenceImageIds}
              onPreview={setPreviewImage}
            />
          </div>
        </section>

        {plan.features.length > 0 ? (
          <section className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 font-semibold text-sm">
              {t("imagePlans.result.features")}
            </h3>
            <div className="space-y-4">
              {plan.features.map((feature, index) => (
                <div
                  className="rounded-md border bg-muted/20 p-3"
                  key={`${feature.sellingPoint.zh}-${index}`}
                >
                  <p className="mb-2 font-medium text-xs">
                    {t("imagePlans.result.feature")} #{index + 1}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <BilingualFieldBlock
                      label={t("imagePlans.result.sellingPoint")}
                      onCopy={(v) => void copyText(v)}
                      text={feature.sellingPoint}
                    />
                    <BilingualFieldBlock
                      label={t("imagePlans.result.copySuggestion")}
                      onCopy={(v) => void copyText(v)}
                      text={feature.copySuggestion}
                    />
                  </div>
                  <div className="mt-3">
                    <ReferenceImageStrip
                      imageById={imageById}
                      imageIds={feature.referenceImageIds}
                      onPreview={setPreviewImage}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {plan.lifestyles.length > 0 ? (
          <section className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 font-semibold text-sm">
              {t("imagePlans.result.lifestyles")}
            </h3>
            <div className="space-y-4">
              {plan.lifestyles.map((item, index) => (
                <div
                  className="rounded-md border bg-muted/20 p-3"
                  key={`${item.scene.zh}-${index}`}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <BilingualFieldBlock
                      label={t("imagePlans.result.scene")}
                      onCopy={(v) => void copyText(v)}
                      text={item.scene}
                    />
                    <BilingualFieldBlock
                      label={t("imagePlans.result.targetUser")}
                      onCopy={(v) => void copyText(v)}
                      text={item.targetUser}
                    />
                  </div>
                  <div className="mt-3">
                    <ReferenceImageStrip
                      imageById={imageById}
                      imageIds={item.referenceImageIds}
                      onPreview={setPreviewImage}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {plan.comparisons.length > 0 ? (
          <section className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 font-semibold text-sm">
              {t("imagePlans.result.comparisons")}
            </h3>
            <div className="space-y-4">
              {plan.comparisons.map((item, index) => (
                <div
                  className="rounded-md border bg-muted/20 p-3"
                  key={`${item.comparisonContent.zh}-${index}`}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <BilingualFieldBlock
                      label={t("imagePlans.result.comparisonContent")}
                      onCopy={(v) => void copyText(v)}
                      text={item.comparisonContent}
                    />
                    <BilingualFieldBlock
                      label={t("imagePlans.result.comparisonFocus")}
                      onCopy={(v) => void copyText(v)}
                      text={item.comparisonFocus}
                    />
                  </div>
                  <div className="mt-3">
                    <ReferenceImageStrip
                      imageById={imageById}
                      imageIds={item.referenceImageIds}
                      onPreview={setPreviewImage}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            setPreviewImage(null);
          }
        }}
        open={previewImage !== null}
      >
        <DialogContent className="max-w-3xl p-2">
          <DialogTitle className="sr-only">
            {previewImage?.name ?? t("imagePlans.result.referenceImages")}
          </DialogTitle>
          {previewImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={previewImage.name}
              className="max-h-[80vh] w-full rounded-md object-contain"
              src={previewImage.url}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
