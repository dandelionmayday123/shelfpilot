import type { SurfaceModelPolicy } from "@/lib/models/types";

/** Image Studio generation (multimodal image output). */
export const IMAGE_STUDIO_MODEL_CONFIG = {
  candidates: [
    "google/gemini-2.5-flash-image",
    "openai/gpt-5.4-image-2",
    "openai/gpt-5-image-mini",
    "openai/gpt-5-image",
  ],
  preferred: "google/gemini-2.5-flash-image",
} as const satisfies SurfaceModelPolicy;
