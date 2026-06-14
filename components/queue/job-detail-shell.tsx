"use client";

import { ChevronLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { borderBottomBaseClass } from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import type { JobDTO } from "@/lib/queue/job-types";
import { mapQueueJobState } from "@/lib/workflow/generation-status";
import { useGenerationPolling } from "@/hooks/use-generation-polling";
import { cn, fetcher } from "@/lib/utils";
import { GenerationStatusBadge } from "@/components/workflow/generation-status-badge";
import { JobFieldsPanel } from "./job-fields-panel";
import { JobSearchTermsPanel } from "./job-search-terms-panel";
import { JobStagePanel } from "./job-stage-panel";
import { JobStatePanel } from "./job-state-panel";
import { OptimizationSummaryCard } from "./optimization-summary-card";

type JobResponse = { job: JobDTO };

export function JobDetailShell({ jobId }: { jobId: string }) {
  const { t } = useTranslation();
  const { status } = useSession();
  const router = useRouter();
  const swrKey =
    status === "authenticated"
      ? `/api/queue/jobs/${encodeURIComponent(jobId)}`
      : null;
  const { data, error, isLoading, mutate } = useSWR<JobResponse>(
    swrKey,
    fetcher,
    { revalidateOnFocus: false }
  );
  const [deleting, setDeleting] = useState(false);

  const job = data?.job;
  const generationStatus = job ? mapQueueJobState(job.state) : "draft";

  useGenerationPolling({
    status: generationStatus,
    refetch: () => void mutate(),
  });

  if (status === "loading" || isLoading) {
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
          {t("queue.loginRequired")}
        </p>
        <Link className="text-primary text-sm underline" href="/login">
          {t("auth.signIn")}
        </Link>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground text-sm">任务不存在</p>
        <Link className="text-primary text-sm underline" href="/queue">
          {t("queue.backToQueue")}
        </Link>
      </div>
    );
  }

  const onDelete = async () => {
    if (!window.confirm(t("queue.job.deleteConfirm"))) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/queue/jobs/${encodeURIComponent(jobId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast.error(t("queue.job.deleteFailed"));
        return;
      }
      router.push("/queue");
    } finally {
      setDeleting(false);
    }
  };

  const onTransitioned = (next: JobDTO) => {
    void mutate({ job: next }, { revalidate: false });
  };
  const onSaved = (next: JobDTO) => {
    void mutate({ job: next }, { revalidate: false });
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <header
        className={cn(
          "flex shrink-0 items-center justify-between gap-3 px-6 py-4",
          borderBottomBaseClass
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild size="icon-sm" variant="ghost">
            <Link aria-label={t("queue.backToQueue")} href="/queue">
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <p className="text-[11px] text-zinc-500 uppercase tracking-wide">
              {job.marketplace} · Listing 工作流
            </p>
            <div className="flex min-w-0 items-center gap-2">
              <h1
                className="truncate font-bold text-[22px] text-white tracking-tight"
                title={job.title}
              >
                {job.title}
              </h1>
              <GenerationStatusBadge status={generationStatus} />
            </div>
          </div>
        </div>
        <Button
          disabled={deleting}
          onClick={onDelete}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Trash2 className="mr-1.5 h-4 w-4" />
          {t("queue.job.delete")}
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-5">
          <JobStatePanel job={job} onTransitioned={onTransitioned} />
          {job.state === "draft" ? (
            <JobFieldsPanel job={job} onSaved={onSaved} />
          ) : null}
          {job.state === "qa_review" ||
          job.state === "completed" ||
          job.state === "exported" ? (
            <OptimizationSummaryCard job={job} />
          ) : null}
          {job.stageData.listing ? <JobStagePanel job={job} /> : null}
          {job.stageData.searchTerms ? <JobSearchTermsPanel job={job} /> : null}
        </div>
      </div>
    </div>
  );
}
