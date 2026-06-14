"use client";

import { useTranslation } from "@/lib/i18n/provider";
import { IMAGE_PLAN_STATE_META } from "@/lib/image-plans/image-plan-states";
import type { ImagePlanState } from "@/lib/image-plans/image-plan-types";
import { cn } from "@/lib/utils";

const toneClass: Record<string, string> = {
  neutral: "bg-muted text-muted-foreground",
  blue: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  red: "bg-red-500/10 text-red-700 dark:text-red-300",
};

export function ImagePlanStateBadge({ state }: { state: ImagePlanState }) {
  const { t } = useTranslation();
  const meta = IMAGE_PLAN_STATE_META[state];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 font-medium text-xs",
        toneClass[meta.tone]
      )}
    >
      {t(meta.labelKey)}
    </span>
  );
}
