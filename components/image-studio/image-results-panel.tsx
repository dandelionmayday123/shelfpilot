"use client";

import { format } from "date-fns";
import {
  DownloadIcon,
  EllipsisIcon,
  ImageIcon,
  Loader2Icon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslation } from "@/lib/i18n/provider";
import type { Asset } from "@/lib/types/image-studio";
import { getGeneratedAssetIndex } from "@/lib/image-studio/edit-target-label";
import { cn } from "@/lib/utils";
import { captionTextClass, surfaceCardClass, bgBrandClass, bgSurfaceElevatedClass, borderBaseClass, borderBottomBaseClass, borderLeftBaseClass, borderTopBaseClass, hoverBgBrandSameClass } from "@/lib/design/class-bundles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type ImageResultItem = {
  id: string;
  label: string;
  imageUrl: string;
};

export const MOCK_IMAGE_RESULTS: ImageResultItem[] = [
  {
    id: "mock-1",
    label: "Lifestyle #1",
    imageUrl: "https://picsum.photos/seed/studio-dog-1/640/640",
  },
  {
    id: "mock-2",
    label: "Lifestyle #2",
    imageUrl: "https://picsum.photos/seed/studio-dog-2/640/640",
  },
  {
    id: "mock-3",
    label: "Lifestyle #3",
    imageUrl: "https://picsum.photos/seed/studio-dog-3/640/640",
  },
  {
    id: "mock-4",
    label: "Lifestyle #4",
    imageUrl: "https://picsum.photos/seed/studio-dog-4/640/640",
  },
  {
    id: "mock-5",
    label: "Lifestyle #5",
    imageUrl: "https://picsum.photos/seed/studio-dog-5/640/640",
  },
];

export function assetsToResultItems(
  assets: Asset[],
  imageLabel: (index: number) => string,
): ImageResultItem[] {
  const sorted = [...assets].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return sorted.map((asset) => ({
    id: asset.id,
    label: imageLabel(getGeneratedAssetIndex(assets, asset.id)),
    imageUrl: asset.url,
  }));
}

function ImageResultLoadingCard() {
  const { t } = useTranslation();

  return (
    <article
      aria-busy="true"
      aria-live="polite"
      className={cn(surfaceCardClass, "overflow-hidden border-violet-500/40")}
    >
      <div className="relative flex aspect-square w-full flex-col items-center justify-center gap-3 bg-violet-500/5">
        <Loader2Icon className="size-8 animate-spin text-violet-500" />
        <p className="font-medium text-[14px] text-zinc-400">
          {t("studio.results.generatingImage")}
        </p>
      </div>
      <div className={cn("border-t px-3 py-2", borderTopBaseClass)}>
        <span className={captionTextClass}>
          {t("studio.results.generatingImage")}
        </span>
      </div>
    </article>
  );
}

type ImageResultsPanelProps = {
  results: ImageResultItem[];
  generatedAt?: string;
  isGenerating?: boolean;
  isClearing?: boolean;
  onClear?: () => void;
  className?: string;
};

export function ImageResultsPanel({
  results,
  generatedAt,
  isGenerating = false,
  isClearing = false,
  onClear,
  className,
}: ImageResultsPanelProps) {
  const { t } = useTranslation();

  if (results.length === 0 && !isGenerating) {
    return <ImageResultsPanelEmpty className={className} />;
  }

  const timeLabel = generatedAt ?? format(new Date(), "yyyy-MM-dd HH:mm");

  return (
    <aside
      aria-busy={isGenerating}
      className={cn(
        "flex h-full min-h-0 flex-col bg-background",
        borderLeftBaseClass,
        className,
      )}
    >
      <div className={cn("flex items-start justify-between gap-2 px-4 py-3", borderBottomBaseClass)}>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-[15px] text-white">
              {t("studio.results.title")}
            </h2>
            {results.length > 0 && (
              <Badge
                className={cn(
                  "h-5 min-w-5 justify-center rounded-full px-1.5 text-[10px] text-white",
                  bgBrandClass,
                  hoverBgBrandSameClass,
                )}
                variant="secondary"
              >
                {results.length}
              </Badge>
            )}
          </div>
          {results.length > 0 && (
            <p className={cn("mt-1", captionTextClass)}>
              {t("studio.results.generatedAt").replace("{time}", timeLabel)}
            </p>
          )}
        </div>
        <Button
          className="h-8 shrink-0 text-[13px] text-zinc-500 hover:text-white"
          disabled={!onClear || isClearing || isGenerating || results.length === 0}
          onClick={onClear}
          size="sm"
          type="button"
          variant="ghost"
        >
          {isClearing ? (
            <Loader2Icon className="mr-1 size-3.5 animate-spin" />
          ) : (
            <Trash2Icon className="mr-1 size-3.5" />
          )}
          {t("studio.results.clear")}
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="flex flex-col gap-3">
          {isGenerating && <ImageResultLoadingCard />}
          {results.map((result) => (
            <article
              className={cn(surfaceCardClass, "overflow-hidden")}
              key={result.id}
            >
              <div className={cn("relative aspect-square w-full", bgSurfaceElevatedClass)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt={result.label}
                  className="size-full object-cover"
                  src={result.imageUrl}
                />
              </div>
              <div className={cn("flex items-center justify-between gap-2 border-t px-3 py-2", borderTopBaseClass)}>
                <span className={cn("truncate", captionTextClass)}>
                  {result.label}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    asChild
                    className="h-7 px-2 text-xs"
                    size="sm"
                    variant="ghost"
                  >
                    <a download href={result.imageUrl}>
                      <DownloadIcon className="mr-1 size-3" />
                      {t("studio.results.download")}
                    </a>
                  </Button>
                  <Button
                    className="h-7 px-2 text-xs"
                    disabled
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    <PencilIcon className="mr-1 size-3" />
                    {t("studio.results.edit")}
                  </Button>
                  <Button
                    className="size-7 p-0"
                    disabled
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <EllipsisIcon className="size-3.5" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className={cn("p-3", borderTopBaseClass)}>
        <Button
          className={cn("w-full rounded-xl text-zinc-300", borderBaseClass)}
          disabled
          type="button"
          variant="outline"
        >
          {t("studio.results.loadMore")}
        </Button>
      </div>
    </aside>
  );
}

export function ImageResultsPanelEmpty({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <aside
      className={cn(
        "flex h-full min-h-0 flex-col items-center justify-center bg-background px-6 text-center",
        borderLeftBaseClass,
        className,
      )}
    >
      <div className={cn("flex size-12 items-center justify-center rounded-full", bgSurfaceElevatedClass)}>
        <ImageIcon className="size-6 text-zinc-500" />
      </div>
      <p className="mt-3 font-medium text-[15px] text-white">
        {t("studio.results.emptyTitle")}
      </p>
      <p className={cn("mt-1", captionTextClass)}>
        {t("studio.results.emptyDesc")}
      </p>
    </aside>
  );
}
