"use client";

import { ChevronDown, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useCopyToClipboard } from "usehooks-ts";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Textarea } from "@/components/ui/textarea";
import {
  borderBottomBaseClass,
  subCardClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import type { DetectedEntity } from "@/lib/listing-queue/search-term-types";
import type { JobDTO, SearchTermsStage } from "@/lib/queue/job-types";
import { cn } from "@/lib/utils";

const AMAZON_SEARCH_TERMS_BYTE_LIMIT = 250;

function formatCountLabel(template: string, count: number): string {
  return template.replace("{count}", String(count));
}

export function JobSearchTermsPanel({ job }: { job: JobDTO }) {
  const { locale, t } = useTranslation();
  const searchTerms = job.stageData.searchTerms;
  if (!searchTerms) {
    return null;
  }

  return (
    <section className={surfaceCardClass}>
      <header className={cn("px-4 py-3", borderBottomBaseClass)}>
        <p className="font-semibold text-[15px] text-white">
          {t("queue.job.searchTerms.title")}
        </p>
        <p className="text-xs text-zinc-500">
          {t("queue.job.searchTerms.generatedAt").replace(
            "{time}",
            formatTime(searchTerms.generatedAt, locale)
          )}
        </p>
      </header>
      <div className="space-y-4 px-4 py-3">
        <PackedTermsField searchTerms={searchTerms} />
        <PackingStats searchTerms={searchTerms} />
        <DetectedEntitiesSection
          entities={searchTerms.detectedBrands}
          title={formatCountLabel(
            t("queue.job.searchTerms.detectedBrands"),
            searchTerms.detectedBrands.length
          )}
        />
        <DetectedEntitiesSection
          entities={searchTerms.detectedIPTerms}
          title={formatCountLabel(
            t("queue.job.searchTerms.detectedIpTerms"),
            searchTerms.detectedIPTerms.length
          )}
        />
        {searchTerms.warnings && searchTerms.warnings.length > 0 ? (
          <WarningsSection warnings={searchTerms.warnings} />
        ) : null}
      </div>
    </section>
  );
}

function PackedTermsField({ searchTerms }: { searchTerms: SearchTermsStage }) {
  const { t } = useTranslation();
  const [, copyToClipboard] = useCopyToClipboard();

  const onCopy = async () => {
    const trimmed = searchTerms.packed.trim();
    if (!trimmed) {
      toast.error(t("queue.job.copyEmpty"));
      return;
    }
    await copyToClipboard(trimmed);
    toast.success(t("queue.job.copySuccess"));
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-[11px] text-zinc-500 uppercase tracking-wide">
          {t("queue.job.searchTerms.finalTerms")}
        </p>
        <Button
          className="h-7 shrink-0 px-2 text-xs"
          onClick={onCopy}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Copy className="mr-1 h-3 w-3" />
          {t("queue.job.copy")}
        </Button>
      </div>
      <Textarea
        className="min-h-24 resize-y font-mono text-xs leading-relaxed"
        readOnly
        value={searchTerms.packed}
      />
    </div>
  );
}

function PackingStats({ searchTerms }: { searchTerms: SearchTermsStage }) {
  const { t } = useTranslation();

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <StatCard
        label={t("queue.job.searchTerms.bytesUsed")}
        value={`${searchTerms.byteCount} / ${AMAZON_SEARCH_TERMS_BYTE_LIMIT}`}
      />
      <StatCard
        label={t("queue.job.searchTerms.includedKeywords")}
        value={String(searchTerms.includedCount)}
      />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className={cn(subCardClass, "px-3 py-2")}>
      <p className="text-[11px] text-zinc-500 uppercase tracking-wide">
        {label}
      </p>
      <p className="mt-1 font-medium text-sm text-white tabular-nums">{value}</p>
    </div>
  );
}

function DetectedEntitiesSection({
  title,
  entities,
}: {
  title: string;
  entities: DetectedEntity[];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(entities.length > 0);

  return (
    <Collapsible onOpenChange={setOpen} open={open}>
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] px-3 py-2 text-left text-sm hover:bg-white/[0.03]">
        <span className="font-medium text-white">{title}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-zinc-500 transition-transform",
            open && "rotate-180"
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        {entities.length === 0 ? (
          <p className="px-1 text-xs text-zinc-500">
            {t("queue.job.searchTerms.noneDetected")}
          </p>
        ) : (
          <ul className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#16161c] px-3 py-2">
            {entities.map((entity) => (
              <li className="text-sm" key={`${entity.term}-${entity.confidence}`}>
                {formatEntity(entity)}
              </li>
            ))}
          </ul>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function WarningsSection({ warnings }: { warnings: string[] }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2">
      <p className="mb-2 font-medium text-sm">
        {t("queue.job.searchTerms.warnings")}
      </p>
      <ul className="space-y-1">
        {warnings.map((warning) => (
          <li className="font-mono text-amber-800 text-xs dark:text-amber-200" key={warning}>
            {warning}
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatEntity(entity: DetectedEntity): string {
  const percent = Math.round(entity.confidence * 100);
  return `${entity.term} (${percent}%)`;
}

function formatTime(iso: string, locale: string): string {
  try {
    return new Date(iso).toLocaleString(locale === "zh" ? "zh-CN" : "en-US");
  } catch {
    return iso;
  }
}
