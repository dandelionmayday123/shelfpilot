import {
  IMAGE_COUNT_DEFAULT,
  IMAGE_COUNT_MAX,
  IMAGE_COUNT_MIN,
  IMAGE_PLAN_NOTES_MAX,
  IMAGE_PLAN_TITLE_MAX,
  REFERENCE_IMAGE_MAX,
  REFERENCE_IMAGE_MIN,
} from "./image-plan-limits";
import type { ReferenceImage } from "./image-plan-types";

export type ImagePlanValidationError = {
  field: string;
  message: string;
};

export function normalizeImageCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return IMAGE_COUNT_DEFAULT;
  }
  return Math.min(IMAGE_COUNT_MAX, Math.max(IMAGE_COUNT_MIN, value));
}

export function validateImageCount(
  imageCount: number
): ImagePlanValidationError | null {
  if (
    !Number.isInteger(imageCount) ||
    imageCount < IMAGE_COUNT_MIN ||
    imageCount > IMAGE_COUNT_MAX
  ) {
    return {
      field: "imageCount",
      message: `imageCount must be between ${IMAGE_COUNT_MIN} and ${IMAGE_COUNT_MAX}`,
    };
  }
  return null;
}

export function validateReferenceImages(
  images: ReferenceImage[]
): ImagePlanValidationError | null {
  if (images.length < REFERENCE_IMAGE_MIN) {
    return {
      field: "referenceImages",
      message: `At least ${REFERENCE_IMAGE_MIN} reference image is required`,
    };
  }
  if (images.length > REFERENCE_IMAGE_MAX) {
    return {
      field: "referenceImages",
      message: `At most ${REFERENCE_IMAGE_MAX} reference images allowed`,
    };
  }
  for (const img of images) {
    if (!img.id?.trim() || !img.url?.trim()) {
      return {
        field: "referenceImages",
        message: "Each reference image must have id and url",
      };
    }
  }
  return null;
}

export function validateGenerationInput(input: {
  notes: string;
  sourceListingJobId: string | null;
  referenceImages: ReferenceImage[];
  imageCount: number;
}): ImagePlanValidationError | null {
  const countError = validateImageCount(input.imageCount);
  if (countError) {
    return countError;
  }
  const imageError = validateReferenceImages(input.referenceImages);
  if (imageError) {
    return imageError;
  }
  const hasNotes = input.notes.trim().length > 0;
  const hasListing = Boolean(input.sourceListingJobId?.trim());
  if (!hasNotes && !hasListing) {
    return {
      field: "context",
      message: "Notes or a linked listing source is required",
    };
  }
  return null;
}

export function validateCreateInput(input: {
  title: string;
  notes?: string;
  referenceImages: ReferenceImage[];
  imageCount?: number;
}): ImagePlanValidationError | null {
  if (!input.title.trim()) {
    return { field: "title", message: "title is required" };
  }
  if (input.title.trim().length > IMAGE_PLAN_TITLE_MAX) {
    return { field: "title", message: `title max ${IMAGE_PLAN_TITLE_MAX}` };
  }
  const notes = input.notes ?? "";
  if (notes.length > IMAGE_PLAN_NOTES_MAX) {
    return { field: "notes", message: `notes max ${IMAGE_PLAN_NOTES_MAX}` };
  }
  const countError = validateImageCount(
    input.imageCount ?? IMAGE_COUNT_DEFAULT
  );
  if (countError) {
    return countError;
  }
  return validateReferenceImages(input.referenceImages);
}
