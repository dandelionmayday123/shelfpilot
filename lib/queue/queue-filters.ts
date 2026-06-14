/**
 * User-facing queue filter buckets.
 *
 * The state machine retains 9 internal JobState values for back-compat, but
 * filters collapse them into 4 user-visible buckets that match the new
 * `displayState()` mapping.
 */
import type { JobState } from "./job-types";

export type QueueFilterBucket =
  | "all"
  | "generating"
  | "content_review"
  | "completed";

export type QueueFilterDef = {
  id: QueueFilterBucket;
  /** Fallback label for non-i18n contexts. */
  label: string;
  /** i18n key for the user-facing label. */
  labelKey: string;
  /** Internal states included in this bucket. */
  states: JobState[];
};

export const QUEUE_FILTER_BUCKETS: QueueFilterDef[] = [
  {
    id: "all",
    label: "全部",
    labelKey: "queue.filter.all",
    states: [],
  },
  {
    id: "generating",
    label: "生成中",
    labelKey: "queue.state.generating",
    states: [
      "queued",
      "processing_keywords",
      "waiting_for_review",
      "approved",
      "generating",
    ],
  },
  {
    id: "content_review",
    label: "内容审核",
    labelKey: "queue.state.content_review",
    states: ["qa_review"],
  },
  {
    id: "completed",
    label: "已完成",
    labelKey: "queue.state.completed",
    states: ["completed", "exported"],
  },
];

export function jobMatchesQueueFilter(
  state: JobState,
  filter: QueueFilterBucket
): boolean {
  if (filter === "all") {
    return true;
  }
  const def = QUEUE_FILTER_BUCKETS.find((b) => b.id === filter);
  return def?.states.includes(state) ?? false;
}

export function countJobsInQueueFilter(
  counts: Partial<Record<JobState, number>>,
  filter: QueueFilterBucket,
  total: number
): number {
  if (filter === "all") {
    return total;
  }
  const def = QUEUE_FILTER_BUCKETS.find((b) => b.id === filter);
  if (!def) {
    return 0;
  }
  return def.states.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
}

/**
 * Display label for a job state. `draft` does not belong to any user bucket;
 * the table still shows it via the STATE_META label. Returns the static
 * fallback string for non-i18n contexts; client code should prefer
 * `getQueueDisplayLabelKey()` and translate via `t()`.
 */
export function getQueueDisplayLabel(state: JobState): string {
  for (const bucket of QUEUE_FILTER_BUCKETS) {
    if (bucket.id !== "all" && bucket.states.includes(state)) {
      return bucket.label;
    }
  }
  if (state === "draft") {
    return "草稿";
  }
  return state;
}

/** i18n key for the bucket label of a state. */
export function getQueueDisplayLabelKey(state: JobState): string {
  for (const bucket of QUEUE_FILTER_BUCKETS) {
    if (bucket.id !== "all" && bucket.states.includes(state)) {
      return bucket.labelKey;
    }
  }
  if (state === "draft") {
    return "queue.state.draft";
  }
  return state;
}

export function getQueueFilterBucketForState(
  state: JobState
): Exclude<QueueFilterBucket, "all"> | "draft" {
  for (const bucket of QUEUE_FILTER_BUCKETS) {
    if (bucket.id !== "all" && bucket.states.includes(state)) {
      return bucket.id;
    }
  }
  return state === "draft" ? "draft" : "generating";
}

export const QUEUE_BUCKET_TONE: Record<
  Exclude<QueueFilterBucket, "all"> | "draft",
  string
> = {
  draft: "slate",
  generating: "blue",
  content_review: "amber",
  completed: "emerald",
};
