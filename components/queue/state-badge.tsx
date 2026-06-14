"use client";

import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import { STATE_META } from "@/lib/queue/job-states";
import type { JobState } from "@/lib/queue/job-types";
import {
  getQueueDisplayLabelKey,
  getQueueFilterBucketForState,
  QUEUE_BUCKET_TONE,
} from "@/lib/queue/queue-filters";
import { cn } from "@/lib/utils";

const TONE_CLASSES: Record<string, string> = {
  neutral: "bg-muted text-muted-foreground",
  blue: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  amber: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
  violet: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  emerald: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
  slate: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
};

export function StateBadge({
  state,
  className,
  size = "sm",
  variant = "detailed",
}: {
  state: JobState;
  className?: string;
  size?: "xs" | "sm";
  /** `bucket` collapses internal states for queue list views. */
  variant?: "detailed" | "bucket";
}) {
  const { t } = useTranslation();
  const meta = STATE_META[state];
  const bucket = getQueueFilterBucketForState(state);
  const tone =
    variant === "bucket"
      ? (QUEUE_BUCKET_TONE[bucket] ?? "neutral")
      : (meta.tone ?? "neutral");
  const collapsedLabel = t(meta.labelKey as TranslationKey);
  const bucketLabel = t(getQueueDisplayLabelKey(state) as TranslationKey);
  const label = variant === "bucket" ? bucketLabel : collapsedLabel;
  const title =
    variant === "bucket"
      ? `${bucketLabel} · ${collapsedLabel}`
      : meta.description;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md font-medium",
        size === "xs"
          ? "px-1.5 py-0.5 text-[10px]"
          : "px-2 py-0.5 text-xs",
        TONE_CLASSES[tone] ?? TONE_CLASSES.neutral,
        className
      )}
      title={title}
    >
      {label}
    </span>
  );
}
