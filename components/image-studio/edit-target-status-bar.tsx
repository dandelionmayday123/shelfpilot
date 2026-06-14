"use client";

import { InfoIcon } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getChatEditTarget } from "@/lib/image-studio/edit-target-label";
import { latestUpload } from "@/lib/image-studio/asset-utils";
import { useTranslation } from "@/lib/i18n/provider";
import type { Asset } from "@/lib/types/image-studio";

export function EditTargetStatusBar({ assets }: { assets: Asset[] }) {
  const { t } = useTranslation();
  const [infoOpen, setInfoOpen] = useState(false);

  const hasUpload = Boolean(latestUpload(assets));
  const editTarget = useMemo(() => getChatEditTarget(assets), [assets]);

  const targetLabel =
    editTarget.kind === "upload"
      ? t("studio.chat.editTarget.upload")
      : t("studio.chat.editTarget.generated").replace(
          "{n}",
          String(editTarget.index),
        );

  if (!hasUpload) {
    return null;
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div className="mb-2 flex w-full items-center justify-between gap-3 pt-0.5">
        <p className="min-w-0 truncate text-[13px] font-medium leading-tight text-zinc-300">
          {t("studio.chat.editTarget.prefix")}
          {targetLabel}
        </p>
        <Tooltip open={infoOpen} onOpenChange={setInfoOpen}>
          <TooltipTrigger asChild>
            <button
              aria-expanded={infoOpen}
              aria-label={t("studio.chat.editTarget.infoAria")}
              className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-300"
              onClick={() => setInfoOpen((open) => !open)}
              type="button"
            >
              <InfoIcon className="size-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent
            className="max-w-[240px] space-y-1 border-white/[0.08] bg-[#1c1c22] px-3 py-2 text-xs leading-relaxed text-zinc-300"
            side="top"
            sideOffset={6}
          >
            <p>{t("studio.chat.editTarget.infoLine1")}</p>
            <p>{t("studio.chat.editTarget.infoLine2")}</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
