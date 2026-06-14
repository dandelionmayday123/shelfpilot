"use client";

import { Sparkles, Check } from "lucide-react";
import {
  borderBottomBaseClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import type { JobDTO } from "@/lib/queue/job-types";

const OPTIMIZATION_ITEMS: TranslationKey[] = [
  "queue.summary.opt.semanticUnderstanding",
  "queue.summary.opt.discoverability",
  "queue.summary.opt.naturalLanguage",
  "queue.summary.opt.antiStuffing",
  "queue.summary.opt.amazonStyle",
];

/**
 * Informational summary of what the AI optimized for.
 */
export function OptimizationSummaryCard(_props: { job: JobDTO }) {
  const { t } = useTranslation();

  return (
    <section className={surfaceCardClass}>
      <header
        className={cn(
          "flex items-center gap-2 px-4 py-3",
          borderBottomBaseClass
        )}
      >
        <Sparkles className="h-4 w-4 text-violet-500" />
        <p className="font-semibold text-[15px] text-white">
          {t("queue.summary.title")}
        </p>
      </header>
      <div className="grid gap-4 px-4 py-3">
        <div className="space-y-1.5">
          <p className="text-xs text-zinc-500 uppercase tracking-wide">
            {t("queue.summary.optimizationApplied")}
          </p>
          <ul className="grid gap-1 text-sm">
            {OPTIMIZATION_ITEMS.map((key) => (
              <li className="flex items-center gap-2" key={key}>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
