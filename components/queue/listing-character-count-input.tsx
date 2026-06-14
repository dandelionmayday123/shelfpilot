"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n/provider";
import { parseCharacterCountPreference } from "@/lib/queue/workflow-context";
import { cn } from "@/lib/utils";

function formatMaxMessage(template: string, max: number): string {
  return template.replace("{max}", String(max));
}

function parseDigits(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const n = Number.parseInt(trimmed, 10);
  return Number.isNaN(n) ? null : n;
}

export function ListingCharacterCountInput({
  id,
  label,
  hint,
  value,
  defaultValue,
  max,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  defaultValue: number;
  max: number;
  onChange: (next: number) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const parsed = parseDigits(text);
  const showLimitWarning = parsed !== null && parsed >= max;

  const commit = (raw: string) => {
    const next = parseCharacterCountPreference(parseDigits(raw), defaultValue, max);
    setText(String(next));
    onChange(next);
  };

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          className={cn(
            "max-w-[5rem] tabular-nums",
            showLimitWarning && "border-amber-500/50 focus-visible:ring-amber-500/30"
          )}
          id={id}
          inputMode="numeric"
          onBlur={() => commit(text)}
          onChange={(e) => {
            setText(e.target.value.replace(/\D/g, ""));
          }}
          type="text"
          value={text}
        />
        <span className="text-muted-foreground text-xs">
          {t("queue.draft.charactersUnit")}
        </span>
      </div>
      <p className="text-muted-foreground text-xs">{hint}</p>
      {showLimitWarning ? (
        <p className="text-amber-700 text-xs dark:text-amber-300">
          {formatMaxMessage(
            t("queue.draft.characterCountLimitReached"),
            max
          )}
        </p>
      ) : null}
    </div>
  );
}
