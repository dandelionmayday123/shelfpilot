"use client";

import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import {
  countJobsInQueueFilter,
  QUEUE_FILTER_BUCKETS,
  type QueueFilterBucket,
} from "@/lib/queue/queue-filters";
import type { JobState } from "@/lib/queue/job-types";
import { cn } from "@/lib/utils";

type Counts = Partial<Record<JobState, number>>;

export function StateFilter({
  active,
  counts,
  total,
  onChange,
}: {
  active: QueueFilterBucket;
  counts: Counts;
  total: number;
  onChange: (filter: QueueFilterBucket) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {QUEUE_FILTER_BUCKETS.map((bucket) => (
        <Chip
          active={active === bucket.id}
          count={countJobsInQueueFilter(counts, bucket.id, total)}
          key={bucket.id}
          label={t(bucket.labelKey as TranslationKey)}
          onClick={() => onChange(bucket.id)}
        />
      ))}
    </div>
  );
}

function Chip({
  active,
  count,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
        active
          ? "border-violet-500/40 bg-violet-500/15 text-white"
          : "border-transparent text-zinc-500 hover:border-white/[0.12] hover:bg-white/[0.03] hover:text-white"
      )}
      onClick={onClick}
      type="button"
    >
      <span>{label}</span>
      <span
        className={cn(
          "rounded px-1 text-[10px] tabular-nums",
          active ? "bg-white/[0.12] text-white" : "bg-white/[0.06] text-zinc-500"
        )}
      >
        {count}
      </span>
    </button>
  );
}
