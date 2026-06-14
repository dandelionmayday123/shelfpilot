"use client";

import { ImagePlus, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/provider";
import { REFERENCE_IMAGE_MAX } from "@/lib/image-plans/image-plan-limits";
import type { ReferenceImage } from "@/lib/image-plans/image-plan-types";
import { generateUUID } from "@/lib/utils";

export function ReferenceImagesUpload({
  images,
  onChange,
  disabled,
}: {
  images: ReferenceImage[];
  onChange: (images: ReferenceImage[]) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const uploadFile = useCallback(
    async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/image-plans/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Upload failed");
      }
      const data = (await res.json()) as { url: string };
      return {
        id: generateUUID(),
        url: data.url,
        name: file.name,
        uploadedAt: new Date().toISOString(),
      } satisfies ReferenceImage;
    },
    []
  );

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList?.length || disabled) {
      return;
    }
    const remaining = REFERENCE_IMAGE_MAX - images.length;
    if (remaining <= 0) {
      toast.error(t("imagePlans.upload.maxReached"));
      return;
    }
    const files = Array.from(fileList).slice(0, remaining);
    setUploading(true);
    try {
      const uploaded: ReferenceImage[] = [];
      for (const file of files) {
        uploaded.push(await uploadFile(file));
      }
      onChange([...images, ...uploaded]);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("imagePlans.upload.failed")
      );
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const removeImage = (id: string) => {
    onChange(images.filter((img) => img.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {images.map((img) => (
          <div
            className="relative h-24 w-24 overflow-hidden rounded-md border border-white/[0.08] bg-[#16161c]"
            key={img.id}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={img.name}
              className="h-full w-full object-cover"
              src={img.url}
            />
            <button
              className="absolute top-1 right-1 rounded-full bg-background/90 p-0.5 shadow"
              disabled={disabled}
              onClick={() => removeImage(img.id)}
              type="button"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {images.length < REFERENCE_IMAGE_MAX ? (
          <button
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-white/[0.08] text-xs text-zinc-500 hover:bg-white/[0.03] disabled:opacity-50"
            disabled={disabled || uploading}
            onClick={() => inputRef.current?.click()}
            type="button"
          >
            <ImagePlus className="h-5 w-5" />
            {uploading ? t("imagePlans.upload.uploading") : t("imagePlans.upload.add")}
          </button>
        ) : null}
      </div>
      <input
        accept="image/jpeg,image/png"
        className="hidden"
        multiple
        onChange={(e) => void handleFiles(e.target.files)}
        ref={inputRef}
        type="file"
      />
      <p className="text-xs text-zinc-500">
        {t("imagePlans.upload.hint")}
      </p>
    </div>
  );
}
