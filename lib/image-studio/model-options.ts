import { IMAGE_STUDIO_MODEL_CONFIG } from "@/config/models/image-studio";
import { getModelById } from "@/lib/models/catalog";
import type { AppModel, AppModelId } from "@/lib/models/types";

export const IMAGE_STUDIO_MODEL_COOKIE = "image-studio-model";

export function getImageStudioModelOptions(): AppModel[] {
  return IMAGE_STUDIO_MODEL_CONFIG.candidates
    .map((id) => getModelById(id))
    .filter((m): m is AppModel => Boolean(m?.enabled));
}

export function getDefaultImageStudioModelId(): AppModelId {
  return IMAGE_STUDIO_MODEL_CONFIG.preferred;
}

export function isImageStudioModelId(id: string): id is AppModelId {
  return (IMAGE_STUDIO_MODEL_CONFIG.candidates as readonly string[]).includes(
    id,
  );
}

export function resolveImageStudioModelId(
  requested?: string | null,
): AppModelId {
  const trimmed = requested?.trim();
  if (trimmed && isImageStudioModelId(trimmed)) {
    return trimmed;
  }
  return getDefaultImageStudioModelId();
}

export function getImageStudioModelLabel(modelId?: string | null): string {
  const id = resolveImageStudioModelId(modelId);
  return getModelById(id)?.label ?? id;
}
