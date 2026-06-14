"use client";

import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import {
  countStudioSessionsInFilter,
  STUDIO_FILTER_BUCKETS,
  type StudioFilterBucket,
} from "@/lib/image-studio/studio-filters";
import type { StudioSessionListItem } from "@/lib/image-studio/studio-session-types";
import { cn } from "@/lib/utils";

export function StudioSessionFilter({
  active,
  sessions,
  onChange,
}: {
  active: StudioFilterBucket;
  sessions: StudioSessionListItem[];
  onChange: (filter: StudioFilterBucket) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {STUDIO_FILTER_BUCKETS.map((bucket) => (
        <Chip
          active={active === bucket.id}
          count={countStudioSessionsInFilter(sessions, bucket.id)}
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
