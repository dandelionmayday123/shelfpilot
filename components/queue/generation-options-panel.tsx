"use client";

import { useTranslation } from "@/lib/i18n/provider";
import type { GenerationTargets } from "@/lib/queue/job-types";
import { cn } from "@/lib/utils";

export function GenerationOptionsPanel({
  value,
  onChange,
  disabled,
}: {
  value: GenerationTargets;
  onChange: (next: GenerationTargets) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();

  const toggleListing = (checked: boolean) => {
    if (!checked && !value.searchTerms) {
      return;
    }
    onChange({ ...value, listing: checked });
  };

  const toggleSearchTerms = (checked: boolean) => {
    if (!checked && !value.listing) {
      return;
    }
    onChange({ ...value, searchTerms: checked });
  };

  return (
    <section className="rounded-lg border bg-card">
      <header className="border-b px-4 py-3">
        <p className="font-medium text-sm">{t("queue.generationOptions.title")}</p>
        <p className="text-muted-foreground text-xs">
          {t("queue.generationOptions.hint")}
        </p>
      </header>
      <div className="flex flex-col gap-3 px-4 py-3">
        <OptionCheckbox
          checked={value.listing}
          disabled={disabled}
          id="generation-target-listing"
          label={t("queue.generationOptions.listing")}
          onChange={toggleListing}
        />
        <OptionCheckbox
          checked={value.searchTerms}
          disabled={disabled}
          id="generation-target-search-terms"
          label={t("queue.generationOptions.searchTerms")}
          onChange={toggleSearchTerms}
        />
      </div>
    </section>
  );
}

function OptionCheckbox({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2.5 text-sm",
        disabled && "cursor-not-allowed opacity-60"
      )}
      htmlFor={id}
    >
      <input
        checked={checked}
        className="size-4 rounded border border-input accent-primary"
        disabled={disabled}
        id={id}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      <span>{label}</span>
    </label>
  );
}
