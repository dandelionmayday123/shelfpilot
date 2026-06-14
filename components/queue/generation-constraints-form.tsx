"use client";

import { X } from "lucide-react";
import { useCallback, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { surfaceCardClass } from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import {
  emptyGenerationConstraints,
  type GenerationConstraints,
} from "@/lib/queue/job-types";
import { cn } from "@/lib/utils";

type Props = {
  value: GenerationConstraints;
  onChange: (next: GenerationConstraints) => void;
  disabled?: boolean;
  className?: string;
};

export function GenerationConstraintsForm({
  value,
  onChange,
  disabled,
  className,
}: Props) {
  const { t } = useTranslation();

  const updateList = useCallback(
    (key: "mustInclude" | "mustNotInclude" | "titleRequired") =>
      (next: string[]) => {
        onChange({ ...value, [key]: next });
      },
    [onChange, value]
  );

  return (
    <section className={cn(surfaceCardClass, "p-4", className)}>
      <header className="mb-3 space-y-1">
        <h2 className="font-semibold text-[15px] text-white">
          {t("queue.constraints.title")}{" "}
          <span className="font-normal text-xs text-zinc-500">
            ({t("queue.draft.competitorRefsOptional")})
          </span>
        </h2>
        <p className="text-xs text-zinc-500">
          {t("queue.constraints.subtitle")}
        </p>
      </header>

      <div className="grid gap-4">
        <TagListField
          disabled={disabled}
          label={t("queue.constraints.mustInclude")}
          onChange={updateList("mustInclude")}
          placeholder={t("queue.constraints.mustIncludePlaceholder")}
          removeLabel={t("queue.constraints.tagRemove")}
          values={value.mustInclude}
        />

        <TagListField
          disabled={disabled}
          label={t("queue.constraints.titleRequired")}
          onChange={updateList("titleRequired")}
          placeholder={t("queue.constraints.titleRequiredPlaceholder")}
          removeLabel={t("queue.constraints.tagRemove")}
          values={value.titleRequired}
        />

        <TagListField
          disabled={disabled}
          hint={t("queue.constraints.forbiddenHint")}
          label={t("queue.constraints.forbidden")}
          onChange={updateList("mustNotInclude")}
          placeholder={t("queue.constraints.forbiddenPlaceholder")}
          removeLabel={t("queue.constraints.tagRemove")}
          values={value.mustNotInclude}
        />
      </div>
    </section>
  );
}

function TagListField({
  values,
  onChange,
  label,
  placeholder,
  hint,
  removeLabel,
  disabled,
  tone = "accent",
}: {
  values: string[];
  onChange: (next: string[]) => void;
  label: string;
  placeholder: string;
  hint?: string;
  removeLabel: string;
  disabled?: boolean;
  tone?: "neutral" | "danger" | "accent";
}) {
  const id = useId();
  const [draft, setDraft] = useState("");

  const addTokens = useCallback(
    (raw: string) => {
      const parts = raw
        .split(/[,\n]+/g)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length === 0) {
        return;
      }
      const seen = new Set(values.map((v) => v.toLowerCase()));
      const next = [...values];
      for (const p of parts) {
        const k = p.toLowerCase();
        if (seen.has(k)) {
          continue;
        }
        seen.add(k);
        next.push(p);
      }
      if (next.length !== values.length) {
        onChange(next);
      }
    },
    [onChange, values]
  );

  const commitDraft = useCallback(() => {
    if (!draft.trim()) {
      return;
    }
    addTokens(draft);
    setDraft("");
  }, [addTokens, draft]);

  const removeAt = (i: number) => {
    onChange(values.filter((_, idx) => idx !== i));
  };

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          "flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#16161c] px-2 py-1.5",
          disabled && "cursor-not-allowed opacity-60"
        )}
      >
        {values.map((tag, i) => (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs",
              tone === "danger" &&
                "bg-destructive/12 text-destructive dark:text-red-300",
              tone === "accent" &&
                "bg-violet-500/15 text-violet-700 dark:text-violet-300",
              tone === "neutral" && "bg-white/[0.06] text-zinc-200"
            )}
            key={`${tag}-${i}`}
          >
            <span className="break-all">{tag}</span>
            {!disabled ? (
              <button
                aria-label={removeLabel}
                className="rounded-sm p-0.5 opacity-70 transition-opacity hover:opacity-100"
                onClick={() => removeAt(i)}
                type="button"
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </span>
        ))}
        <Input
          className="h-7 min-w-[8rem] flex-1 border-0 px-1 py-0 text-sm shadow-none focus-visible:ring-0"
          disabled={disabled}
          id={id}
          onBlur={commitDraft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commitDraft();
              return;
            }
            if (
              e.key === "Backspace" &&
              draft.length === 0 &&
              values.length > 0
            ) {
              onChange(values.slice(0, -1));
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (/[,\n]/.test(text)) {
              e.preventDefault();
              addTokens(text);
              setDraft("");
            }
          }}
          placeholder={values.length === 0 ? placeholder : undefined}
          value={draft}
        />
      </div>
      {hint ? <p className="text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export { emptyGenerationConstraints };
