"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useCopyToClipboard } from "usehooks-ts";
import { Button } from "@/components/ui/button";
import {
  borderBottomBaseClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import type { JobDTO } from "@/lib/queue/job-types";
import {
  DEFAULT_OUTPUT_LANGUAGE,
  isListingOutputLanguage,
} from "@/src/services/buyer-language-service";

export function JobStagePanel({ job }: { job: JobDTO }) {
  const { t } = useTranslation();
  const [, copyToClipboard] = useCopyToClipboard();
  const { listing } = job.stageData;

  if (!listing) {
    return null;
  }

  const outputLanguage =
    job.stageData.outputLanguage ?? DEFAULT_OUTPUT_LANGUAGE;
  const listingLanguageName = isListingOutputLanguage(outputLanguage)
    ? t(`queue.language.${outputLanguage}` as TranslationKey)
    : t("queue.language.en");

  const listingTitleLabel = t("queue.job.listingTitleLabel").replace(
    "{language}",
    listingLanguageName
  );
  const listingBulletsLabel = t("queue.job.listingBulletsLabel").replace(
    "{language}",
    listingLanguageName
  );

  const hasChinese =
    Boolean(listing.titleZh?.trim()) ||
    (listing.bulletsZh?.some((b) => b.trim()) ?? false);

  const copyText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      toast.error(t("queue.job.copyEmpty"));
      return;
    }
    await copyToClipboard(trimmed);
    toast.success(t("queue.job.copySuccess"));
  };

  const onCopyTitle = () => copyText(listing.title);
  const onCopyBullets = () =>
    copyText(
      listing.bullets
        .map((b) => b.trim())
        .filter(Boolean)
        .join("\n")
    );

  return (
    <section className={surfaceCardClass}>
      <header className={cn("px-4 py-3", borderBottomBaseClass)}>
        <p className="font-semibold text-[15px] text-white">Listing 生成结果</p>
        <p className="text-xs text-zinc-500">
          生成时间 {formatTime(listing.generatedAt)}
        </p>
      </header>
      <div className="space-y-4 px-4 py-3">
        <Field label={listingTitleLabel} onCopy={onCopyTitle}>
          <p className="text-sm leading-relaxed">{listing.title}</p>
        </Field>
        {listing.titleZh?.trim() ? (
          <Field label={t("queue.job.titleZhLabel")}>
            <p className="text-sm leading-relaxed">{listing.titleZh}</p>
          </Field>
        ) : null}
        <Field label={listingBulletsLabel} onCopy={onCopyBullets}>
          <ul className="ml-4 list-disc space-y-1 text-sm">
            {listing.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </Field>
        {listing.bulletsZh?.some((b) => b.trim()) ? (
          <Field label={t("queue.job.bulletsZhLabel")}>
            <ul className="ml-4 list-disc space-y-1 text-sm">
              {listing.bulletsZh.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </Field>
        ) : null}
        {hasChinese ? null : (
          <p className="text-muted-foreground text-xs">
            {t("queue.job.missingChineseHint")}
          </p>
        )}
        {listing.description ? (
          <Field label="补充说明">
            <p className="text-sm text-zinc-400 leading-relaxed whitespace-pre-wrap">
              {listing.description}
            </p>
          </Field>
        ) : null}
      </div>
    </section>
  );
}

function Field({
  label,
  children,
  onCopy,
}: {
  label: string;
  children: React.ReactNode;
  onCopy?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-[11px] text-zinc-500 uppercase tracking-wide">
          {label}
        </p>
        {onCopy ? (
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
        ) : null}
      </div>
      {children}
    </div>
  );
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("zh-CN");
  } catch {
    return iso;
  }
}
