"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TranslationKey } from "@/lib/i18n";
import { useTranslation } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";
import {
  DEFAULT_OUTPUT_LANGUAGE,
  LISTING_OUTPUT_LANGUAGES,
  type ListingOutputLanguage,
} from "@/src/services/buyer-language-service";

function languageLabelKey(value: ListingOutputLanguage): TranslationKey {
  return `queue.language.${value}` as TranslationKey;
}

export function OutputLanguageSelect({
  value,
  onChange,
  disabled,
  className,
}: {
  value: string;
  onChange: (value: ListingOutputLanguage) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const selected =
    LISTING_OUTPUT_LANGUAGES.find((l) => l.value === value)?.value ??
    DEFAULT_OUTPUT_LANGUAGE;

  return (
    <Select
      disabled={disabled}
      onValueChange={(v) => onChange(v as ListingOutputLanguage)}
      value={selected}
    >
      <SelectTrigger className={cn("h-9", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LISTING_OUTPUT_LANGUAGES.map((lang) => (
          <SelectItem key={lang.value} value={lang.value}>
            {t(languageLabelKey(lang.value))}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
