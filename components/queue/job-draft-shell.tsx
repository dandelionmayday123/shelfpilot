"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ProductContextBanner,
  useProductContext,
} from "@/components/catalog/product-context-banner";
import { buildProductInfo } from "@/lib/catalog/product-context";
import { Button } from "@/components/ui/button";
import {
  borderBottomBaseClass,
  primaryButtonClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";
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
  DEFAULT_BULLET_CHARACTER_COUNT,
  DEFAULT_BULLET_COUNT,
  DEFAULT_TITLE_CHARACTER_COUNT,
  JOB_BRAND_NAME_MAX,
  BULLET_CHARACTER_COUNT_MAX,
  BULLET_COUNT_MAX,
  BULLET_COUNT_MIN,
  TITLE_CHARACTER_COUNT_MAX,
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
  parseMarketplace,
} from "@/lib/queue/marketplaces";
import {
  normalizeCompetitorRefs,
  parseBulletCount,
} from "@/lib/queue/workflow-context";
import { DEFAULT_OUTPUT_LANGUAGE } from "@/src/services/buyer-language-service";
import { promptRowsToKeywordText } from "@/src/services/keyword-signal-service";
import { CompetitorRefsEditor } from "./competitor-refs-editor";
import { GenerationConstraintsForm } from "./generation-constraints-form";
import { ListingCharacterCountInput } from "./listing-character-count-input";
import { MarketplaceSelect } from "./marketplace-select";
import { OutputLanguageSelect } from "./output-language-select";
import { QueueKeywordCsvImport } from "./queue-keyword-csv-import";

const TITLE_MAX = 120;

type BrandPlacementOption = "none" | BrandTitlePlacement;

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
  const searchParams = useSearchParams();
  const productId = searchParams.get("productId");
  const { product } = useProductContext(productId);
  const [prefilled, setPrefilled] = useState(false);

  const [title, setTitle] = useState("");
  const [marketplace, setMarketplace] =
    useState<AmazonMarketplace>(DEFAULT_MARKETPLACE);
  const [outputLanguage, setOutputLanguage] = useState(DEFAULT_OUTPUT_LANGUAGE);
  const [brandPlacement, setBrandPlacement] =
    useState<BrandPlacementOption>("none");
  const [brandName, setBrandName] = useState("");
  const [titleCharacterCount, setTitleCharacterCount] = useState(
    DEFAULT_TITLE_CHARACTER_COUNT
  );
  const [bulletCharacterCount, setBulletCharacterCount] = useState(
    DEFAULT_BULLET_CHARACTER_COUNT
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

  useEffect(() => {
    if (!product || prefilled) {
      return;
    }
    setTitle((prev) => (prev.trim() ? prev : product.name));
    setMarketplace(parseMarketplace(product.marketplace));
    setProductInfo((prev) => (prev.trim() ? prev : buildProductInfo(product)));
    setPrefilled(true);
  }, [product, prefilled]);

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
          titleCharacterCount,
          bulletCharacterCount,
          bulletCount,
          productInfo,
          keywords: promptRowsToKeywordText(promptRows, keywordHeader),
          promptRows,
          selectedHeaders,
          importStats,
          generationConstraints: constraints,
          ...(productId ? { productId } : {}),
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
    bulletCharacterCount,
    competitorRefs,
    constraints,
    importStats,
    keywordHeader,
    promptRows,
    selectedHeaders,
    marketplace,
    outputLanguage,
    productId,
    productInfo,
    router,
    t,
    title,
    titleCharacterCount,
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
      <header
        className={cn(
          "flex shrink-0 items-center justify-between gap-3 px-4 py-3",
          borderBottomBaseClass
        )}
      >
        <div className="min-w-0">
          <h1 className="font-bold text-[22px] text-white tracking-tight">
            {t("queue.draft.title")}
          </h1>
          <p className="truncate text-[13px] text-zinc-500">
            {t("queue.draft.subtitle")}
          </p>
        </div>
        <Link
          className="text-[13px] text-zinc-500 underline-offset-4 hover:text-white hover:underline"
          href="/queue"
        >
          {t("queue.backToQueue")}
        </Link>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4">
          {productId ? <ProductContextBanner productId={productId} /> : null}
          <div className={cn(surfaceCardClass, "p-4")}>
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
                <ListingCharacterCountInput
                  defaultValue={DEFAULT_TITLE_CHARACTER_COUNT}
                  hint={t("queue.draft.titleLengthHint")}
                  id="draft-title-length"
                  label={t("queue.draft.titleLength")}
                  max={TITLE_CHARACTER_COUNT_MAX}
                  onChange={setTitleCharacterCount}
                  value={titleCharacterCount}
                />
                <ListingCharacterCountInput
                  defaultValue={DEFAULT_BULLET_CHARACTER_COUNT}
                  hint={t("queue.draft.bulletLengthHint")}
                  id="draft-bullet-length"
                  label={t("queue.draft.bulletLength")}
                  max={BULLET_CHARACTER_COUNT_MAX}
                  onChange={setBulletCharacterCount}
                  value={bulletCharacterCount}
                />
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

          <div className={cn(surfaceCardClass, "p-4")}>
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

          <div className={cn(surfaceCardClass, "p-4")}>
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
            <Button
              className={primaryButtonClass}
              disabled={createLoading}
              onClick={onCreate}
              type="button"
            >
              {createLoading ? "保存中…" : t("queue.draft.create")}
            </Button>
          </div>

          <p className="text-center text-[13px] text-zinc-500 leading-relaxed">
            {t("queue.draft.hint")}
          </p>
        </div>
      </div>
    </div>
  );
}
