import { selectColumns } from "./import/column-selector";
import { keywordLookupKey } from "./keywords";
import type { RawKeywordPromptRow } from "@/lib/queue/job-types";

export type KeywordUniverseItem = {
  keyword: string;
  searchVolume?: number;
};

function resolveVolumeHeader(selectedHeaders: string[]): string | undefined {
  const selected = selectColumns(selectedHeaders);
  return selected.searchVolume[0];
}

function resolveKeywordHeader(selectedHeaders: string[]): string | undefined {
  const selected = selectColumns(selectedHeaders);
  return selected.keyword[0];
}

function parseSearchVolume(raw: string | undefined): number | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  const normalized = trimmed.replace(/,/g, "");
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function volumeForSort(item: KeywordUniverseItem): number {
  return item.searchVolume ?? 0;
}

/**
 * Build a deduped, volume-sorted keyword universe from CSV prompt rows.
 */
export function buildKeywordUniverse(
  promptRows: RawKeywordPromptRow[],
  selectedHeaders: string[]
): KeywordUniverseItem[] {
  const keywordHeader = resolveKeywordHeader(selectedHeaders);
  const volumeHeader = resolveVolumeHeader(selectedHeaders);

  const items: KeywordUniverseItem[] = [];
  for (const row of promptRows) {
    if (!row || typeof row !== "object") {
      continue;
    }

    const keyword = keywordHeader
      ? String(row[keywordHeader] ?? "").trim()
      : "";
    if (!keyword) {
      continue;
    }

    const searchVolume = volumeHeader
      ? parseSearchVolume(row[volumeHeader])
      : undefined;

    items.push({
      keyword,
      ...(searchVolume !== undefined ? { searchVolume } : {}),
    });
  }

  items.sort((a, b) => {
    const diff = volumeForSort(b) - volumeForSort(a);
    if (diff !== 0) {
      return diff;
    }
    return 0;
  });

  const byKey = new Map<string, KeywordUniverseItem>();
  for (const item of items) {
    const key = keywordLookupKey(item.keyword);
    if (!key) {
      continue;
    }
    const existing = byKey.get(key);
    if (!existing || volumeForSort(item) > volumeForSort(existing)) {
      byKey.set(key, item);
    }
  }

  const deduped = [...byKey.values()];
  deduped.sort((a, b) => {
    const diff = volumeForSort(b) - volumeForSort(a);
    if (diff !== 0) {
      return diff;
    }
    return 0;
  });

  return deduped;
}
