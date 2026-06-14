"use client";

import { AlertTriangleIcon, CheckCircle2Icon } from "lucide-react";
import { useTranslation } from "@/lib/i18n/provider";
import {
  detectDocumentFormat,
  isDocumentMimeType,
} from "@/lib/documents/types";
import type { Attachment } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Loader } from "./elements/loader";
import { FileIcon, CrossSmallIcon } from "./icons";
import { Button } from "./ui/button";

// ── Format badge config ───────────────────────────────────────────────────────

const FORMAT_STYLES = {
  docx: {
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300",
    border: "border-blue-200 dark:border-blue-800",
    i18nKey: "attachment.format.docx" as const,
  },
  xlsx: {
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300",
    border: "border-emerald-200 dark:border-emerald-800",
    i18nKey: "attachment.format.xlsx" as const,
  },
  csv: {
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300",
    border: "border-amber-200 dark:border-amber-800",
    i18nKey: "attachment.format.csv" as const,
  },
} as const;

// ── Component ─────────────────────────────────────────────────────────────────

export const PreviewAttachment = ({
  attachment,
  isUploading = false,
  onRemove,
}: {
  attachment: Attachment;
  isUploading?: boolean;
  onRemove?: () => void;
}) => {
  const { t } = useTranslation();
  const { name, url, contentType, document: documentMeta } = attachment;

  const isImage = !!contentType?.startsWith("image/");
  const isDoc = isDocumentMimeType(contentType ?? "");
  const format = isDoc
    ? detectDocumentFormat(contentType ?? "", name ?? "")
    : null;
  const formatStyle = format ? FORMAT_STYLES[format] : null;

  // Extraction states (only meaningful for documents after upload completes)
  const extractionSuccess = isDoc && !isUploading && !!documentMeta;
  const extractionFailed = isDoc && !isUploading && !documentMeta;

  // Strip blob-path prefix so only the base filename is displayed
  const displayName = name?.split("/").pop() ?? name ?? "";

  // Accessible description for screen readers
  const ariaLabel = isDoc && format
    ? `${displayName} — ${t(FORMAT_STYLES[format].i18nKey)}${
        extractionSuccess
          ? `, ${t("attachment.status.extracted")}`
          : extractionFailed
            ? `, ${t("attachment.status.extractionFailed")}`
            : ""
      }`
    : (displayName || t("attachment.status.uploading"));

  return (
    <div
      aria-label={ariaLabel}
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-muted",
        // Documents get a wider card; images keep the square thumbnail
        isDoc ? "h-16 w-36" : "size-16",
        isDoc && formatStyle ? formatStyle.border : "border-border",
      )}
      data-testid="input-attachment-preview"
      role="img"
    >
      {/* ── Image thumbnail ─────────────────────────────────────────────── */}
      {/* Using <img> intentionally: images are served through a private-blob
          proxy (/api/files/delivery) which cannot be optimised by next/image. */}
      {isImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={displayName || "Image attachment"}
          className="size-full object-cover"
          src={url}
        />
      )}

      {/* ── Document card body ──────────────────────────────────────────── */}
      {isDoc && (
        <div className="flex h-full flex-col gap-1 p-2 pb-5">
          {/* Top row: format badge + extraction status icon */}
          <div className="flex items-center justify-between gap-1">
            {format && formatStyle && (
              <span
                className={cn(
                  "shrink-0 rounded px-1.5 py-0.5 font-bold leading-none",
                  "text-[9px] uppercase tracking-wide",
                  formatStyle.badge,
                )}
              >
                {format.toUpperCase()}
              </span>
            )}

            {extractionSuccess && (
              <CheckCircle2Icon
                aria-hidden="true"
                className="shrink-0 text-emerald-500 dark:text-emerald-400"
                size={12}
              />
            )}
            {extractionFailed && (
              <AlertTriangleIcon
                aria-hidden="true"
                className="shrink-0 text-amber-500 dark:text-amber-400"
                size={12}
              />
            )}
          </div>

          {/* File icon */}
          <div className="text-muted-foreground/30" aria-hidden="true">
            <FileIcon size={16} />
          </div>
        </div>
      )}

      {/* ── Generic uploading placeholder ───────────────────────────────── */}
      {!isImage && !isDoc && (
        <div className="flex size-full items-center justify-center text-[10px] text-muted-foreground">
          {t("attachment.status.uploading")}
        </div>
      )}

      {/* ── Upload spinner overlay ──────────────────────────────────────── */}
      {isUploading && (
        <div
          aria-label={t("attachment.status.uploading")}
          className="absolute inset-0 flex items-center justify-center bg-black/50"
          data-testid="input-attachment-loader"
          role="status"
        >
          <Loader size={16} />
        </div>
      )}

      {/* ── Remove button ───────────────────────────────────────────────── */}
      {onRemove && !isUploading && (
        <Button
          aria-label={`${t("attachment.remove")}: ${displayName}`}
          className={cn(
            "absolute top-0.5 right-0.5 size-4 rounded-full p-0",
            "opacity-0 transition-opacity",
            "group-hover:opacity-100 focus-visible:opacity-100",
          )}
          onClick={onRemove}
          size="sm"
          type="button"
          variant="destructive"
        >
          <CrossSmallIcon size={8} />
          <span className="sr-only">{t("attachment.remove")}: {displayName}</span>
        </Button>
      )}

      {/* ── Filename overlay ────────────────────────────────────────────── */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-1.5 py-0.5 text-[10px] leading-tight text-white"
      >
        {displayName}
      </div>
    </div>
  );
};
