"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PlusIcon, TrashIcon } from "@/components/icons";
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
import { primaryButtonClass } from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import {
  JOB_COMPETITOR_CONTENT_MAX,
  JOB_COMPETITOR_MAX,
  JOB_COMPETITOR_TITLE_MAX,
} from "@/lib/queue/job-limits";
import type { CompetitorReference } from "@/lib/queue/job-types";
import { createCompetitorReference } from "@/lib/queue/workflow-context";
import {
  AMAZON_DOMAINS,
  DEFAULT_AMAZON_DOMAIN,
} from "@/lib/rainforest/domains";

export function CompetitorRefsEditor({
  value,
  onChange,
  disabled,
}: {
  value: CompetitorReference[];
  onChange: (value: CompetitorReference[]) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const atMax = value.length >= JOB_COMPETITOR_MAX;

  const [asin, setAsin] = useState("");
  const [amazonDomain, setAmazonDomain] = useState<string>(
    DEFAULT_AMAZON_DOMAIN
  );
  const [resolving, setResolving] = useState(false);

  const updateItem = (id: string, patch: Partial<CompetitorReference>) => {
    onChange(
      value.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const removeItem = (id: string) => {
    onChange(value.filter((item) => item.id !== id));
  };

  const addItem = () => {
    if (atMax) {
      return;
    }
    onChange([...value, createCompetitorReference()]);
  };

  const addByAsin = async () => {
    const trimmed = asin.trim().toUpperCase();
    if (!trimmed) {
      toast.error(t("queue.draft.asinRequired"));
      return;
    }
    if (atMax) {
      toast.error(t("queue.draft.tooManyCompetitors"));
      return;
    }
    setResolving(true);
    try {
      const res = await fetch("/api/products/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asin: trimmed, amazonDomain }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? t("queue.draft.asinResolveFailed"));
        return;
      }
      const competitor = json?.competitor as
        | { title?: string; content?: string }
        | undefined;
      onChange([
        ...value,
        {
          ...createCompetitorReference(),
          title: competitor?.title ?? "",
          content: competitor?.content ?? "",
        },
      ]);
      setAsin("");
      toast.success(
        json?.source === "cache"
          ? t("queue.draft.asinResolvedFromDb")
          : t("queue.draft.asinResolvedFromApi")
      );
    } catch {
      toast.error(t("queue.draft.asinResolveFailed"));
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="grid gap-3">
      <div>
        <Label className="font-normal">
          {t("queue.draft.competitorRefs")}{" "}
          <span className="font-normal text-xs text-zinc-500">
            ({t("queue.draft.competitorRefsOptional")})
          </span>
        </Label>
        <p className="text-xs text-zinc-500">
          {t("queue.draft.competitorRefsHint")}
        </p>
      </div>

      {value.length === 0 ? (
        <p className="rounded-md border border-dashed border-white/[0.08] px-3 py-2 text-xs text-zinc-500">
          {t("queue.draft.competitorRefsEmpty")}
        </p>
      ) : (
        <div className="grid gap-2">
          {value.map((item, index) => (
            <div
              className="rounded-xl border border-white/[0.08] bg-[#16161c] p-3"
              key={item.id}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-medium text-xs text-zinc-500">
                  {t("queue.draft.competitorLabel")} {index + 1}
                </span>
                {!disabled ? (
                  <Button
                    className="h-7 px-2 text-muted-foreground"
                    onClick={() => removeItem(item.id)}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    <TrashIcon size={14} />
                    <span className="sr-only">
                      {t("queue.draft.removeCompetitor")}
                    </span>
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-2">
                <div className="grid gap-1.5">
                  <Label
                    className="text-xs"
                    htmlFor={`competitor-title-${item.id}`}
                  >
                    {t("queue.draft.competitorTitle")}
                  </Label>
                  <Input
                    disabled={disabled}
                    id={`competitor-title-${item.id}`}
                    maxLength={JOB_COMPETITOR_TITLE_MAX}
                    onChange={(e) =>
                      updateItem(item.id, { title: e.target.value })
                    }
                    value={item.title}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label
                    className="text-xs"
                    htmlFor={`competitor-content-${item.id}`}
                  >
                    {t("queue.draft.competitorContent")}
                  </Label>
                  <Textarea
                    className="min-h-[72px] max-h-40 resize-y text-sm"
                    disabled={disabled}
                    id={`competitor-content-${item.id}`}
                    maxLength={JOB_COMPETITOR_CONTENT_MAX}
                    onChange={(e) =>
                      updateItem(item.id, { content: e.target.value })
                    }
                    value={item.content}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!disabled ? (
        <div className="grid gap-3">
          <Button
            className="w-fit"
            disabled={atMax}
            onClick={addItem}
            size="sm"
            type="button"
            variant="outline"
          >
            <PlusIcon size={14} />
            {t("queue.draft.addCompetitor")}
          </Button>

          <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#16161c] p-3">
            <Label className="text-xs">
              {t("queue.draft.addCompetitorByAsin")}
            </Label>
            <p className="mb-2 text-xs text-zinc-500">
              {t("queue.draft.addCompetitorByAsinHint")}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                className="sm:max-w-[180px]"
                disabled={resolving}
                onChange={(e) => setAsin(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addByAsin();
                  }
                }}
                placeholder={t("queue.draft.asinPlaceholder")}
                value={asin}
              />
              <Select
                disabled={resolving}
                onValueChange={setAmazonDomain}
                value={amazonDomain}
              >
                <SelectTrigger className="h-9 sm:max-w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AMAZON_DOMAINS.map((d) => (
                    <SelectItem key={d.domain} value={d.domain}>
                      {d.labelZh}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                className={`w-fit ${primaryButtonClass}`}
                disabled={resolving || atMax}
                onClick={() => void addByAsin()}
                size="sm"
                type="button"
              >
                {resolving
                  ? t("queue.draft.asinResolving")
                  : t("queue.draft.asinFetchAndAdd")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
