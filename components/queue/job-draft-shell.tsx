"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/lib/i18n/provider";
import { queueCreateErrorMessage } from "@/lib/queue/job-create-errors";
import {
  BULLET_COUNT_MAX,
  BULLET_COUNT_MIN,
  DEFAULT_BULLET_COUNT,
  DEFAULT_BULLET_WORD_COUNT,
  DEFAULT_TITLE_WORD_COUNT,
  JOB_BRAND_NAME_MAX,
  LISTING_WORD_COUNT_MAX,
  LISTING_WORD_COUNT_MIN,
} from "@/lib/queue/job-limits";
import type {
  BrandTitlePlacement,
  CompetitorReference,
  GenerationConstraints,
  JobDTO,
  KeywordImportStats,
  RawKeywordPromptRow,
} from "@/lib/queue/job-types";
import { emptyGenerationConstraints } from "@/lib/queue/job-types";
import {
  type AmazonMarketplace,
  DEFAULT_MARKETPLACE,
} from "@/lib/queue/marketplaces";
import {
  normalizeCompetitorRefs,
  parseBulletCount,
  parseWordCountPreference,
} from "@/lib/queue/workflow-context";
import { DEFAULT_OUTPUT_LANGUAGE } from "@/src/services/buyer-language-service";
import { promptRowsToKeywordText } from "@/src/services/keyword-signal-service";
import { CompetitorRefsEditor } from "./competitor-refs-editor";
import { GenerationConstraintsForm } from "./generation-constraints-form";
import { MarketplaceSelect } from "./marketplace-select";
import { OutputLanguageSelect } from "./output-language-select";
import { QueueKeywordCsvImport } from "./queue-keyword-csv-import";

const TITLE_MAX = 120;

type BrandPlacementOption = "none" | BrandTitlePlacement;

function clampWordCount(value: number, defaultValue: number): number {
  return parseWordCountPreference(value, defaultValue);
}

function deriveTitle(productInfo: string, explicitTitle: string): string {
  const trimmed = explicitTitle.trim();
  if (trimmed) {
    return trimmed.length > TITLE_MAX ? trimmed.slice(0, TITLE_MAX) : trimmed;
  }
  const fromProduct = productInfo.trim().split("\n")[0]?.trim() ?? "";
  if (!fromProduct) {
    return "未命名任务";
  }
  return fromProduct.length > TITLE_MAX
    ? fromProduct.slice(0, TITLE_MAX)
    : fromProduct;
}

export function JobDraftShell() {
  const { t } = useTranslation();
  const router = useRouter();
  const { status } = useSession();

  const [title, setTitle] = useState("");
  const [marketplace, setMarketplace] =
    useState<AmazonMarketplace>(DEFAULT_MARKETPLACE);
  const [outputLanguage, setOutputLanguage] = useState(DEFAULT_OUTPUT_LANGUAGE);
  const [brandPlacement, setBrandPlacement] =
    useState<BrandPlacementOption>("none");
  const [brandName, setBrandName] = useState("");
  const [titleWordCount, setTitleWordCount] = useState(
    DEFAULT_TITLE_WORD_COUNT
  );
  const [bulletWordCount, setBulletWordCount] = useState(
    DEFAULT_BULLET_WORD_COUNT
  );
  const [bulletCount, setBulletCount] = useState(DEFAULT_BULLET_COUNT);
  const [productInfo, setProductInfo] = useState("");
  const [competitorRefs, setCompetitorRefs] = useState<CompetitorReference[]>(
    []
  );
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [importStats, setImportStats] = useState<KeywordImportStats | null>(
    null
  );
  const [promptRows, setPromptRows] = useState<RawKeywordPromptRow[]>([]);
  const [selectedHeaders, setSelectedHeaders] = useState<string[]>([]);
  const [keywordHeader, setKeywordHeader] = useState<string | undefined>();
  const [constraints, setConstraints] = useState<GenerationConstraints>(() =>
    emptyGenerationConstraints()
  );
  const [createLoading, setCreateLoading] = useState(false);

  const onCreate = useCallback(async () => {
    if (!productInfo.trim()) {
      toast.error(t("queue.draft.validationProduct"));
      return;
    }
    setCreateLoading(true);
    try {
      const trimmedBrand = brandName.trim();
      const res = await fetch("/api/queue/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: deriveTitle(productInfo, title),
          marketplace,
          outputLanguage,
          ...(brandPlacement !== "none" && trimmedBrand
            ? {
                brand: {
                  name: trimmedBrand.slice(0, JOB_BRAND_NAME_MAX),
                  placement: brandPlacement,
                },
              }
            : {}),
          competitorRefs: normalizeCompetitorRefs(competitorRefs) ?? [],
          titleWordCount,
          bulletWordCount,
          bulletCount,
          productInfo,
          keywords: promptRowsToKeywordText(promptRows, keywordHeader),
          promptRows,
          selectedHeaders,
          importStats,
          generationConstraints: constraints,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(queueCreateErrorMessage(t, body.error));
        return;
      }
      const data = (await res.json()) as { job: JobDTO };
      router.replace(`/queue/${encodeURIComponent(data.job.id)}`);
    } catch {
      toast.error(t("queue.draft.createFailed"));
    } finally {
      setCreateLoading(false);
    }
  }, [
    brandName,
    brandPlacement,
    bulletCount,
    bulletWordCount,
    competitorRefs,
    constraints,
    importStats,
    keywordHeader,
    promptRows,
    selectedHeaders,
    marketplace,
    outputLanguage,
    productInfo,
    router,
    t,
    title,
    titleWordCount,
  ]);

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
        {t("misc.loading")}
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {t("queue.loginRequired")}
        </p>
        <Link className="text-primary text-sm underline" href="/login">
          {t("auth.signIn")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <h1 className="font-semibold text-lg tracking-tight">
            {t("queue.draft.title")}
          </h1>
          <p className="truncate text-muted-foreground text-xs">
            {t("queue.draft.subtitle")}
          </p>
        </div>
        <Link
          className="text-muted-foreground text-xs underline-offset-4 hover:text-foreground hover:underline"
          href="/queue"
        >
          {t("queue.backToQueue")}
        </Link>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="draft-title">{t("queue.draft.jobTitle")}</Label>
                <Input
                  id="draft-title"
                  maxLength={TITLE_MAX}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("queue.draft.jobTitlePlaceholder")}
                  value={title}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="marketplace-select">
                    {t("queue.draft.marketplace")}
                  </Label>
                  <MarketplaceSelect
                    className="max-w-[12rem]"
                    onChange={setMarketplace}
                    value={marketplace}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="draft-output-language">
                    {t("queue.draft.outputLanguage")}
                  </Label>
                  <OutputLanguageSelect
                    className="max-w-[12rem]"
                    onChange={setOutputLanguage}
                    value={outputLanguage}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="draft-brand-placement">
                    {t("queue.draft.brandPlacement")}
                  </Label>
                  <Select
                    onValueChange={(value) => {
                      const next = value as BrandPlacementOption;
                      setBrandPlacement(next);
                      if (next === "none") {
                        setBrandName("");
                      }
                    }}
                    value={brandPlacement}
                  >
                    <SelectTrigger className="h-9" id="draft-brand-placement">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        {t("queue.draft.brandPlacementNone")}
                      </SelectItem>
                      <SelectItem value="start">
                        {t("queue.draft.brandPlacementStart")}
                      </SelectItem>
                      <SelectItem value="end">
                        {t("queue.draft.brandPlacementEnd")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="draft-brand-name">
                    {t("queue.draft.brandName")}
                  </Label>
                  <Input
                    disabled={brandPlacement === "none"}
                    id="draft-brand-name"
                    maxLength={JOB_BRAND_NAME_MAX}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder={t("queue.draft.brandNamePlaceholder")}
                    value={brandName}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-2">
                  <Label htmlFor="draft-title-length">
                    {t("queue.draft.titleLength")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      className="max-w-[5rem] tabular-nums"
                      id="draft-title-length"
                      inputMode="numeric"
                      max={LISTING_WORD_COUNT_MAX}
                      min={LISTING_WORD_COUNT_MIN}
                      onChange={(e) => {
                        const next = Number.parseInt(e.target.value, 10);
                        if (Number.isNaN(next)) {
                          return;
                        }
                        setTitleWordCount(
                          clampWordCount(next, DEFAULT_TITLE_WORD_COUNT)
                        );
                      }}
                      type="number"
                      value={titleWordCount}
                    />
                    <span className="text-muted-foreground text-xs">
                      {t("queue.draft.wordsUnit")}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {t("queue.draft.titleLengthHint")}
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="draft-bullet-length">
                    {t("queue.draft.bulletLength")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      className="max-w-[5rem] tabular-nums"
                      id="draft-bullet-length"
                      inputMode="numeric"
                      max={LISTING_WORD_COUNT_MAX}
                      min={LISTING_WORD_COUNT_MIN}
                      onChange={(e) => {
                        const next = Number.parseInt(e.target.value, 10);
                        if (Number.isNaN(next)) {
                          return;
                        }
                        setBulletWordCount(
                          clampWordCount(next, DEFAULT_BULLET_WORD_COUNT)
                        );
                      }}
                      type="number"
                      value={bulletWordCount}
                    />
                    <span className="text-muted-foreground text-xs">
                      {t("queue.draft.wordsUnit")}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {t("queue.draft.bulletLengthHint")}
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="draft-bullet-count">
                    {t("queue.draft.bulletCount")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      className="max-w-[5rem] tabular-nums"
                      id="draft-bullet-count"
                      inputMode="numeric"
                      max={BULLET_COUNT_MAX}
                      min={BULLET_COUNT_MIN}
                      onChange={(e) => {
                        const next = Number.parseInt(e.target.value, 10);
                        if (Number.isNaN(next)) {
                          return;
                        }
                        setBulletCount(parseBulletCount(next));
                      }}
                      type="number"
                      value={bulletCount}
                    />
                    <span className="text-muted-foreground text-xs">
                      {t("queue.draft.bulletsUnit")}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {t("queue.draft.bulletCountHint")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="draft-product">
                  {t("queue.draft.productInfo")}
                </Label>
                <Textarea
                  className="min-h-[120px] resize-y"
                  id="draft-product"
                  onChange={(e) => setProductInfo(e.target.value)}
                  placeholder="产品卖点、材质、使用场景…"
                  value={productInfo}
                />
              </div>
              <div className="grid gap-2">
                <Label>{t("queue.draft.keywordsOptional")}</Label>
                <QueueKeywordCsvImport
                  fileName={csvFileName}
                  onClear={() => {
                    setCsvFileName(null);
                    setPromptRows([]);
                    setSelectedHeaders([]);
                    setKeywordHeader(undefined);
                    setImportStats(null);
                  }}
                  onLoaded={(result) => {
                    setCsvFileName(result.stats.fileName ?? "import.csv");
                    setPromptRows(result.promptRows);
                    setSelectedHeaders(result.selectedHeaders);
                    setKeywordHeader(result.keywordHeader);
                    setImportStats(result.stats);
                  }}
                  stats={importStats}
                />
                <p className="text-muted-foreground text-xs">
                  {t("queue.draft.keywordsOptionalHint")}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <CompetitorRefsEditor
              onChange={setCompetitorRefs}
              value={competitorRefs}
            />
          </div>

          <GenerationConstraintsForm
            onChange={setConstraints}
            value={constraints}
          />

          <div className="flex flex-wrap gap-2">
            <Button disabled={createLoading} onClick={onCreate} type="button">
              {createLoading ? "保存中…" : t("queue.draft.create")}
            </Button>
          </div>

          <p className="text-center text-muted-foreground text-sm leading-relaxed">
            {t("queue.draft.hint")}
          </p>
        </div>
      </div>
    </div>
  );
}
