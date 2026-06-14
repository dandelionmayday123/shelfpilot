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
import {
  AMAZON_MARKETPLACES,
  DEFAULT_MARKETPLACE,
  parseMarketplace,
  type AmazonMarketplace,
} from "@/lib/queue/marketplaces";
import { cn } from "@/lib/utils";

function marketplaceLabelKey(value: AmazonMarketplace): TranslationKey {
  return `queue.marketplace.${value}` as TranslationKey;
}

export function MarketplaceSelect({
  value,
  onChange,
  disabled,
  className,
}: {
  value: string;
  onChange: (value: AmazonMarketplace) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const selected = parseMarketplace(value);

  return (
    <Select
      disabled={disabled}
      onValueChange={(v) => onChange(parseMarketplace(v))}
      value={selected}
    >
      <SelectTrigger className={cn("h-9", className)} id="marketplace-select">
        <SelectValue placeholder={t(`queue.marketplace.${DEFAULT_MARKETPLACE}`)} />
      </SelectTrigger>
      <SelectContent>
        {AMAZON_MARKETPLACES.map((market) => (
          <SelectItem key={market.value} value={market.value}>
            {t(marketplaceLabelKey(market.value))}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
