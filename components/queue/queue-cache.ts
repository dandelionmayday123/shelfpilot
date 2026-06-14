"use client";

import { mutate } from "swr";
import type { JobDTO, JobListItemDTO, JobState } from "@/lib/queue/job-types";

export const QUEUE_JOBS_KEY = "/api/queue/jobs";

export function queueJobDetailKey(jobId: string): string {
  return `/api/queue/jobs/${encodeURIComponent(jobId)}`;
}

type JobsResponse = { jobs: JobListItemDTO[] };

export function jobToListItem(job: JobDTO, state: JobState): JobListItemDTO {
  const now = new Date().toISOString();
  return {
    id: job.id,
    title: job.title,
    marketplace: job.marketplace,
    state,
    hasKeywords: Boolean(
      job.stageData.keywords ??
        job.stageData.keywordSource ??
        job.keywords.trim()
    ),
    hasListing: Boolean(job.stageData.listing),
    hasSearchTerms: Boolean(job.stageData.searchTerms),
    createdAt: job.createdAt,
    updatedAt: now,
  };
}

export async function applyOptimisticQueueJobState(
  job: JobDTO,
  state: JobState
): Promise<void> {
  await mutate(
    QUEUE_JOBS_KEY,
    (current: JobsResponse | undefined) => {
      const listItem = jobToListItem(job, state);
      if (!current?.jobs?.length) {
        return { jobs: [listItem] };
      }
      const index = current.jobs.findIndex((j) => j.id === job.id);
      if (index === -1) {
        return { jobs: [listItem, ...current.jobs] };
      }
      const jobs = [...current.jobs];
      jobs[index] = { ...jobs[index], state, updatedAt: listItem.updatedAt };
      return { jobs };
    },
    { revalidate: false }
  );
}

export async function prependOptimisticQueueJob(
  listItem: JobListItemDTO
): Promise<void> {
  await mutate(
    QUEUE_JOBS_KEY,
    (current: JobsResponse | undefined) => {
      if (!current?.jobs?.length) {
        return { jobs: [listItem] };
      }
      return { jobs: [listItem, ...current.jobs] };
    },
    { revalidate: false }
  );
}

export async function removeOptimisticQueueJob(id: string): Promise<void> {
  await mutate(
    QUEUE_JOBS_KEY,
    (current: JobsResponse | undefined) => {
      if (!current?.jobs?.length) {
        return current;
      }
      const jobs = current.jobs.filter((j) => j.id !== id);
      if (jobs.length === current.jobs.length) {
        return current;
      }
      return { jobs };
    },
    { revalidate: false }
  );
}
