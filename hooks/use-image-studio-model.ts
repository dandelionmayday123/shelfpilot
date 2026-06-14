"use client";

import { useCallback, useEffect, useState } from "react";
import { getModelById } from "@/lib/models/catalog";
import {
  getDefaultImageStudioModelId,
  getImageStudioModelOptions,
  IMAGE_STUDIO_MODEL_COOKIE,
  isImageStudioModelId,
} from "@/lib/image-studio/model-options";

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : undefined;
}

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

export function useImageStudioModel() {
  const options = getImageStudioModelOptions();
  const [modelId, setModelIdState] = useState(getDefaultImageStudioModelId);

  useEffect(() => {
    const saved = readCookie(IMAGE_STUDIO_MODEL_COOKIE);
    if (saved && isImageStudioModelId(saved)) {
      setModelIdState(saved);
    }
  }, []);

  const setModelId = useCallback((id: string) => {
    if (!isImageStudioModelId(id)) {
      return;
    }
    setModelIdState(id);
    writeCookie(IMAGE_STUDIO_MODEL_COOKIE, id);
  }, []);

  const label = getModelById(modelId)?.label ?? modelId;

  return { modelId, setModelId, label, options };
}
