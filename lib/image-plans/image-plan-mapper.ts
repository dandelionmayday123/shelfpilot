import "server-only";

import type { ImagePlanJob as ImagePlanJobRow } from "@prisma/client";
import { IMAGE_COUNT_DEFAULT } from "./image-plan-limits";
import { isValidImagePlanState } from "./image-plan-states";
import { normalizeImageCount } from "./image-plan-validation";
import type {
  ImagePlanJobDTO,
  ImagePlanListItemDTO,
  ImagePlanStageData,
  ImagePlanState,
  ReferenceImage,
} from "./image-plan-types";

function parseState(raw: string): ImagePlanState {
  return isValidImagePlanState(raw) ? raw : "draft";
}

function parseReferenceImages(raw: unknown): ReferenceImage[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: ReferenceImage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const r = item as Record<string, unknown>;
    const id = typeof r.id === "string" ? r.id : "";
    const url = typeof r.url === "string" ? r.url : "";
    const name = typeof r.name === "string" ? r.name : "";
    const uploadedAt =
      typeof r.uploadedAt === "string" ? r.uploadedAt : new Date().toISOString();
    if (id && url) {
      out.push({ id, url, name, uploadedAt });
    }
  }
  return out;
}

function parseStageData(raw: unknown): ImagePlanStageData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  return raw as ImagePlanStageData;
}

export function mapImagePlanListItem(
  row: ImagePlanJobRow
): ImagePlanListItemDTO {
  const stageData = parseStageData(row.stageData);
  const referenceImages = parseReferenceImages(row.referenceImages);
  return {
    id: row.id,
    title: row.title,
    state: parseState(row.state),
    referenceImageCount: referenceImages.length,
    imageCount: normalizeImageCount(row.imageCount ?? IMAGE_COUNT_DEFAULT),
    hasPlan: Boolean(stageData.listingImagePlan),
    sourceListingJobId: row.sourceListingJobId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapImagePlanDTO(row: ImagePlanJobRow): ImagePlanJobDTO {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    imageCount: normalizeImageCount(row.imageCount ?? IMAGE_COUNT_DEFAULT),
    sourceListingJobId: row.sourceListingJobId,
    referenceImages: parseReferenceImages(row.referenceImages),
    state: parseState(row.state),
    stageData: parseStageData(row.stageData),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
