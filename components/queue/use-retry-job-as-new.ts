"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { mutate } from "swr";
import { useTranslation } from "@/lib/i18n/provider";
import { buildRetryTitle } from "@/lib/queue/retry-job";
import type { JobDTO, JobListItemDTO } from "@/lib/queue/job-types";
import {
  QUEUE_JOBS_KEY,
  jobToListItem,
  prependOptimisticQueueJob,
  removeOptimisticQueueJob,
} from "./queue-cache";

type RetrySource = JobListItemDTO | JobDTO;

type RetryOptions = {
  /** After the draft is created, open its detail page for editing. */
  navigateToDraft?: boolean;
};

function buildOptimisticRetryItem(
  source: RetrySource,
  tempId: string
): JobListItemDTO {
  const title = buildRetryTitle(source.title);
  const now = new Date().toISOString();

  if ("stageData" in source) {
    const item = jobToListItem({ ...source, title }, "draft");
    return {
      ...item,
      id: tempId,
      hasListing: false,
      hasSearchTerms: false,
    };
  }

  return {
    id: tempId,
    title,
    marketplace: source.marketplace,
    state: "draft",
    hasKeywords: source.hasKeywords,
    hasListing: false,
    hasSearchTerms: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function useRetryJobAsNew() {
  const { t } = useTranslation();
  const router = useRouter();
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const retry = useCallback(
    async (source: RetrySource, opts?: RetryOptions) => {
      if (retryingId !== null) {
        return;
      }

      const tempId = `optimistic-retry-${source.id}-${Date.now()}`;
      setRetryingId(source.id);

      try {
        await prependOptimisticQueueJob(
          buildOptimisticRetryItem(source, tempId)
        );
        toast.success(t("queue.retry.success"));

        const res = await fetch(
          `/api/queue/jobs/${encodeURIComponent(source.id)}/retry`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
          }
        );

        await removeOptimisticQueueJob(tempId);

        if (!res.ok) {
          if (res.status === 409) {
            toast.error(t("queue.retry.notRetryable"));
          } else {
            toast.error(t("queue.retry.failed"));
          }
          void mutate(QUEUE_JOBS_KEY);
          return;
        }

        const data = (await res.json()) as { job: JobDTO };
        await prependOptimisticQueueJob(
          jobToListItem(data.job, data.job.state)
        );
        void mutate(QUEUE_JOBS_KEY);

        if (opts?.navigateToDraft) {
          router.push(`/queue/${encodeURIComponent(data.job.id)}`);
        }
      } catch {
        await removeOptimisticQueueJob(tempId);
        toast.error(t("queue.retry.failed"));
        void mutate(QUEUE_JOBS_KEY);
      } finally {
        setRetryingId(null);
      }
    },
    [retryingId, router, t]
  );

  return { retry, retryingId };
}
