"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [imageCount, setImageCount] = useState(IMAGE_COUNT_DEFAULT);
  const [sourceListingJobId, setSourceListingJobId] = useState<string | null>(
    null
  );
  const [referenceImages, setReferenceImages] = useState<ReferenceImage[]>([]);
  const [submitting, setSubmitting] = useState(false);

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
        }),
      });
      if (!createRes.ok) {
        const data = (await createRes.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "Create failed");
      }
      const { job } = (await createRes.json()) as { job: { id: string } };

      const genRes = await fetch(`/api/image-plans/${job.id}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": clientRequestId,
        },
        body: JSON.stringify({ clientRequestId }),
      });
      if (!genRes.ok) {
        const data = (await genRes.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? t("imagePlans.generate.failed"));
        router.push(`/image-plans/${job.id}`);
        return;
      }
      router.push(`/image-plans/${job.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("imagePlans.create.failed")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold text-lg">{t("imagePlans.new")}</h1>
          <p className="text-muted-foreground text-sm">
            {t("imagePlans.newSubtitle")}
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/image-plans">{t("imagePlans.backToList")}</Link>
        </Button>
      </div>

      <div className="space-y-2">
        <Label htmlFor="title">{t("imagePlans.form.title")}</Label>
        <Input
          id="title"
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("imagePlans.form.titlePlaceholder")}
          value={title}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="imageCount">{t("imagePlans.form.imageCount")}</Label>
        <Input
          id="imageCount"
          max={IMAGE_COUNT_MAX}
          min={IMAGE_COUNT_MIN}
          onChange={(e) => {
            const next = Number.parseInt(e.target.value, 10);
            if (!Number.isNaN(next)) {
              setImageCount(
                Math.min(IMAGE_COUNT_MAX, Math.max(IMAGE_COUNT_MIN, next))
              );
            }
          }}
          type="number"
          value={imageCount}
        />
        <p className="text-muted-foreground text-xs">
          {t("imagePlans.form.imageCountHint")}
        </p>
      </div>

      <div className="space-y-2">
        <Label>{t("imagePlans.form.referenceImages")}</Label>
        <ReferenceImagesUpload
          images={referenceImages}
          onChange={setReferenceImages}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">{t("imagePlans.form.notes")}</Label>
        <Textarea
          id="notes"
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t("imagePlans.form.notesPlaceholder")}
          rows={6}
          value={notes}
        />
      </div>

      <div className="space-y-2">
        <Label>{t("imagePlans.form.listingSource")}</Label>
        <ListingSourcePicker
          onChange={setSourceListingJobId}
          value={sourceListingJobId}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button disabled={!canSubmit || submitting} onClick={() => void handleSubmit()}>
          {submitting ? t("imagePlans.generate.running") : t("imagePlans.generate.submit")}
        </Button>
      </div>
    </div>
  );
}
