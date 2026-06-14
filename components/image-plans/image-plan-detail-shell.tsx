"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import {
  primaryButtonClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import type { ImagePlanJobDTO } from "@/lib/image-plans/image-plan-types";
import { mapImagePlanState } from "@/lib/workflow/generation-status";
import { useGenerationPolling } from "@/hooks/use-generation-polling";
import { cn, generateUUID, fetcher } from "@/lib/utils";
import { ImagePlanStateBadge } from "./image-plan-state-badge";
import { ListingImagePlanPanel } from "./listing-image-plan-panel";
import { ReferenceImagesUpload } from "./reference-images-upload";

type JobResponse = { job: ImagePlanJobDTO };

export function ImagePlanDetailShell({ jobId }: { jobId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { data, mutate, isLoading } = useSWR<JobResponse>(
    `/api/image-plans/${jobId}`,
    fetcher
  );
  const [generating, setGenerating] = useState(false);

  const job = data?.job;
  const generationStatus = job ? mapImagePlanState(job.state) : "draft";

  useGenerationPolling({
    status: generationStatus,
    refetch: () => void mutate(),
  });

  const handleGenerate = async () => {
    setGenerating(true);
    const clientRequestId = generateUUID();
    try {
      const res = await fetch(`/api/image-plans/${jobId}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": clientRequestId,
        },
        body: JSON.stringify({ clientRequestId }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? t("imagePlans.generate.failed"));
      }
      await mutate();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("imagePlans.generate.failed")
      );
      await mutate();
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async () => {
    const res = await fetch(`/api/image-plans/${jobId}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error(t("imagePlans.delete.failed"));
      return;
    }
    router.push("/image-plans");
  };

  if (isLoading || !job) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
        {t("misc.loading")}
      </div>
    );
  }

  const canGenerate = job.state === "draft" || job.state === "failed";
  const plan = job.stageData.listingImagePlan;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-[22px] text-white tracking-tight">
              {job.title}
            </h1>
            <ImagePlanStateBadge state={job.state} />
          </div>
          <p className="text-[13px] text-zinc-500">
            {t("imagePlans.detail.imageCount").replace(
              "{count}",
              String(job.imageCount)
            )}
          </p>
          {job.sourceListingJobId ? (
            <p className="text-[13px] text-zinc-500">
              {t("imagePlans.detail.linkedListing")}{" "}
              <Link
                className="text-white underline"
                href={`/queue/${job.sourceListingJobId}`}
              >
                {job.stageData.sourceListing?.title ?? job.sourceListingJobId}
              </Link>
            </p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/image-plans">{t("imagePlans.backToList")}</Link>
          </Button>
          <Button onClick={() => void handleDelete()} size="sm" variant="outline">
            {t("imagePlans.delete")}
          </Button>
          {canGenerate ? (
            <Button
              className={primaryButtonClass}
              disabled={generating || job.state === "generating"}
              onClick={() => void handleGenerate()}
              size="sm"
            >
              {generating || job.state === "generating"
                ? t("imagePlans.generate.running")
                : t("imagePlans.generate.retry")}
            </Button>
          ) : null}
        </div>
      </div>

      {job.state === "failed" && job.stageData.generationMeta?.error ? (
        <div className="rounded-md border border-red-500/30 bg-red-500/5 p-3 text-red-700 text-sm dark:text-red-300">
          {job.stageData.generationMeta.error}
        </div>
      ) : null}

      <section className={cn(surfaceCardClass, "p-4")}>
        <h2 className="mb-3 font-semibold text-[15px] text-white">
          {t("imagePlans.detail.referenceImages")}
        </h2>
        <ReferenceImagesUpload
          disabled={job.state !== "draft"}
          images={job.referenceImages}
          onChange={() => undefined}
        />
        {job.notes ? (
          <div className="mt-4 space-y-1">
            <p className="font-medium text-xs text-zinc-500">
              {t("imagePlans.form.notes")}
            </p>
            <p className="whitespace-pre-wrap text-sm text-zinc-200">
              {job.notes}
            </p>
          </div>
        ) : null}
      </section>

      {plan ? (
        <section>
          <h2 className="mb-3 font-semibold text-[15px] text-white">
            {t("imagePlans.detail.result")}
          </h2>
          <ListingImagePlanPanel
            plan={plan}
            referenceImages={job.referenceImages}
          />
        </section>
      ) : job.state === "generating" ? (
        <div className="rounded-[20px] border border-dashed border-white/[0.08] p-8 text-center text-sm text-zinc-500">
          {t("imagePlans.generate.running")}
        </div>
      ) : null}
    </div>
  );
}
