"use client";

import useSWR from "swr";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/lib/i18n/provider";
import type { ListingSourceOption } from "@/lib/image-plans/image-plan-types";
import { fetcher } from "@/lib/utils";

const NONE_VALUE = "__none__";

type SourcesResponse = { sources: ListingSourceOption[] };

export function ListingSourcePicker({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (jobId: string | null) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { data, isLoading } = useSWR<SourcesResponse>(
    "/api/image-plans/listing-sources",
    fetcher,
    { revalidateOnFocus: false }
  );

  const sources = data?.sources ?? [];

  return (
    <div className="space-y-2">
      <Select
        disabled={disabled || isLoading}
        onValueChange={(v) => onChange(v === NONE_VALUE ? null : v)}
        value={value ?? NONE_VALUE}
      >
        <SelectTrigger>
          <SelectValue placeholder={t("imagePlans.listingSource.placeholder")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE_VALUE}>
            {t("imagePlans.listingSource.none")}
          </SelectItem>
          {sources.map((source) => (
            <SelectItem key={source.id} value={source.id}>
              {source.listingTitle || source.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {sources.length === 0 && !isLoading ? (
        <p className="text-muted-foreground text-xs">
          {t("imagePlans.listingSource.empty")}
        </p>
      ) : null}
    </div>
  );
}
