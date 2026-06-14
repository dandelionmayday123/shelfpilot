"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  borderBottomBaseClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/provider";
import {
  emptyGenerationConstraints,
  type CompetitorReference,
  type GenerationConstraints,
  type JobDTO,
} from "@/lib/queue/job-types";
import {
  type AmazonMarketplace,
  parseMarketplace,
} from "@/lib/queue/marketplaces";
import { normalizeCompetitorRefs } from "@/lib/queue/workflow-context";
import { DEFAULT_OUTPUT_LANGUAGE } from "@/src/services/buyer-language-service";
import { CompetitorRefsEditor } from "./competitor-refs-editor";
import { GenerationConstraintsForm } from "./generation-constraints-form";
import { MarketplaceSelect } from "./marketplace-select";
import { OutputLanguageSelect } from "./output-language-select";
import { ImportStatsBar } from "./queue-keyword-csv-import";

function normalizeConstraints(
  raw: GenerationConstraints | undefined
): GenerationConstraints {
  return raw ?? emptyGenerationConstraints();
}

export function JobFieldsPanel({
  job,
  onSaved,
}: {
  job: JobDTO;
  onSaved: (job: JobDTO) => void;
}) {
  const { t } = useTranslation();
  const editable = job.state === "draft";
  const keywordSource = job.stageData.keywordSource;
  const [title, setTitle] = useState(job.title);
  const [marketplace, setMarketplace] = useState<AmazonMarketplace>(
    parseMarketplace(job.marketplace)
  );
  const [outputLanguage, setOutputLanguage] = useState(
    job.stageData.outputLanguage ?? DEFAULT_OUTPUT_LANGUAGE
  );
  const [productInfo, setProductInfo] = useState(job.productInfo);
  const [keywords, setKeywords] = useState(job.keywords);
  const [competitorRefs, setCompetitorRefs] = useState<CompetitorReference[]>(
    job.stageData.competitorRefs ?? []
  );
  const [constraints, setConstraints] = useState<GenerationConstraints>(() =>
    normalizeConstraints(job.stageData.generationConstraints)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTitle(job.title);
    setMarketplace(parseMarketplace(job.marketplace));
    setOutputLanguage(job.stageData.outputLanguage ?? DEFAULT_OUTPUT_LANGUAGE);
    setProductInfo(job.productInfo);
    setKeywords(job.keywords);
    setCompetitorRefs(job.stageData.competitorRefs ?? []);
    setConstraints(normalizeConstraints(job.stageData.generationConstraints));
  }, [
    job.title,
    job.marketplace,
    job.productInfo,
    job.keywords,
    job.stageData.outputLanguage,
    job.stageData.competitorRefs,
    job.stageData.generationConstraints,
  ]);

  const normalizedCompetitors = normalizeCompetitorRefs(competitorRefs) ?? [];
  const savedCompetitors = job.stageData.competitorRefs ?? [];

  const competitorsDirty =
    JSON.stringify(normalizedCompetitors) !== JSON.stringify(savedCompetitors);

  const constraintsDirty =
    JSON.stringify(constraints) !==
    JSON.stringify(normalizeConstraints(job.stageData.generationConstraints));

  const dirty =
    title !== job.title ||
    marketplace !== parseMarketplace(job.marketplace) ||
    outputLanguage !==
      (job.stageData.outputLanguage ?? DEFAULT_OUTPUT_LANGUAGE) ||
    productInfo !== job.productInfo ||
    competitorsDirty ||
    constraintsDirty ||
    (!keywordSource && keywords !== job.keywords);

  const onSave = async () => {
    if (!title.trim()) {
      toast.error("请填写任务标题");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/queue/jobs/${encodeURIComponent(job.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          marketplace,
          outputLanguage,
          competitorRefs: normalizedCompetitors,
          productInfo,
          generationConstraints: constraints,
          ...(keywordSource ? {} : { keywords }),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? "保存失败");
        return;
      }
      const data = (await res.json()) as { job: JobDTO };
      onSaved(data.job);
      toast.success("已保存");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <section className={surfaceCardClass}>
      <header
        className={cn(
          "flex items-center justify-between px-4 py-3",
          borderBottomBaseClass
        )}
      >
        <div>
          <p className="font-semibold text-[15px] text-white">任务输入</p>
          <p className="text-xs text-zinc-500">
            {editable
              ? "草稿阶段可编辑。提交后将锁定并进入队列。"
              : "只读 — 如需修改请请求退回草稿。"}
          </p>
        </div>
        {editable ? (
          <Button
            disabled={!dirty || saving}
            onClick={onSave}
            size="sm"
            type="button"
            variant="outline"
          >
            {saving ? "保存中…" : "保存"}
          </Button>
        ) : null}
      </header>
      <div className="grid gap-3 px-4 py-3">
        <div className="grid gap-1.5">
          <Label htmlFor="field-title">任务标题</Label>
          <Input
            disabled={!editable}
            id="field-title"
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            value={title}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="marketplace-select">
              {t("queue.draft.marketplace")}
            </Label>
            <MarketplaceSelect
              className="max-w-[12rem]"
              disabled={!editable}
              onChange={setMarketplace}
              value={marketplace}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="field-output-language">
              {t("queue.draft.outputLanguage")}
            </Label>
            <OutputLanguageSelect
              className="max-w-[12rem]"
              disabled={!editable}
              onChange={setOutputLanguage}
              value={outputLanguage}
            />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="field-product">产品信息</Label>
          <Textarea
            className="min-h-20"
            disabled={!editable}
            id="field-product"
            onChange={(e) => setProductInfo(e.target.value)}
            value={productInfo}
          />
        </div>
        {keywordSource?.importStats ? (
          <div className="grid gap-1.5">
            <Label>关键词文件</Label>
            <ImportStatsBar stats={keywordSource.importStats} />
            <p className="text-muted-foreground text-xs">
              AI 会基于该参考文件理解买家语言并生成 Listing。
            </p>
          </div>
        ) : (
          <div className="grid gap-1.5">
            <Label htmlFor="field-keywords">种子关键词（可选）</Label>
            <Textarea
              className="min-h-20 font-mono text-xs"
              disabled={!editable}
              id="field-keywords"
              onChange={(e) => setKeywords(e.target.value)}
              value={keywords}
            />
          </div>
        )}
        <CompetitorRefsEditor
          disabled={!editable}
          onChange={setCompetitorRefs}
          value={competitorRefs}
        />
      </div>
    </section>

    <GenerationConstraintsForm
      disabled={!editable}
      onChange={setConstraints}
      value={constraints}
    />
    </>
  );
}
