"use client";

import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import type { WorkGenerationStatus } from "@/lib/workflow/generation-status";
import { cn } from "@/lib/utils";

const STATUS_LABEL_KEYS: Record<WorkGenerationStatus, TranslationKey> = {
  draft: "workflow.status.draft",
  generating: "workflow.status.generating",
  completed: "workflow.status.completed",
  failed: "workflow.status.failed",
};

const STATUS_TONE_CLASSES: Record<WorkGenerationStatus, string> = {
  draft: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
  generating: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  completed: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
  failed: "bg-red-500/10 text-red-700 dark:text-red-300",
};

export function GenerationStatusBadge({
  status,
  className,
  size = "sm",
  title,
}: {
  status: WorkGenerationStatus;
  className?: string;
  size?: "xs" | "sm";
  title?: string;
}) {
  const { t } = useTranslation();
  const label = t(STATUS_LABEL_KEYS[status]);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md font-medium",
        size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-xs",
        STATUS_TONE_CLASSES[status],
        status === "generating" && "animate-pulse",
        className
      )}
      title={title ?? label}
    >
      {label}
    </span>
  );
}
