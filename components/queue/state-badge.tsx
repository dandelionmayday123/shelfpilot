"use client";

import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import { STATE_META } from "@/lib/queue/job-states";
import type { JobState } from "@/lib/queue/job-types";
import { getQueueDisplayLabelKey } from "@/lib/queue/queue-filters";
import { mapQueueJobState } from "@/lib/workflow/generation-status";
import { GenerationStatusBadge } from "@/components/workflow/generation-status-badge";

export function StateBadge({
  state,
  className,
  size = "sm",
  variant = "detailed",
}: {
  state: JobState;
  className?: string;
  size?: "xs" | "sm";
  /** @deprecated Bucket labels are unified via WorkGenerationStatus; title retains internal detail. */
  variant?: "detailed" | "bucket";
}) {
  const { t } = useTranslation();
  const meta = STATE_META[state];
  const status = mapQueueJobState(state);
  const unifiedLabel = t(
    `workflow.status.${status}` as TranslationKey
  );
  const internalLabel = t(meta.labelKey as TranslationKey);
  const bucketLabel = t(getQueueDisplayLabelKey(state) as TranslationKey);
  const title =
    variant === "bucket"
      ? `${unifiedLabel} · ${bucketLabel !== unifiedLabel ? `${bucketLabel} · ` : ""}${internalLabel}`
      : meta.description;

  return (
    <GenerationStatusBadge
      className={className}
      size={size}
      status={status}
      title={title}
    />
  );
}
