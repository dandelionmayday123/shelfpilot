"use client";

import { useTranslation } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export function ChatSessionFilter({ total }: { total: number }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium",
          "border-violet-500/40 bg-violet-500/15 text-white",
        )}
      >
        <span>{t("queue.filter.all")}</span>
        <span className="rounded bg-white/[0.12] px-1 text-[10px] tabular-nums text-white">
          {total}
        </span>
      </span>
    </div>
  );
}
