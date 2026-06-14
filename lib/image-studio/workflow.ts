import "server-only";

import { generateImage } from "@/lib/ai/image-client";
import {
  type ImageSourceMode,
  resolveSourceImageUrl,
} from "@/lib/image-studio/asset-utils";
import { resolveImageStudioModelId } from "@/lib/image-studio/model-options";
import { createAsset, listAssets } from "@/lib/storage/chat-assets";
import type { Asset } from "@/lib/types/image-studio";

export interface RunImageWorkflowInput {
  chatId: string;
  userId: string;
  prompt: string;
  /**
   * `upload` — template flows: always reference the original product upload.
   * `latest` — free chat: chain from the most recent generated image.
   */
  sourceMode?: ImageSourceMode;
  /** When omitted, uses image-studio preferred model. */
  modelId?: string;
  /** When set, overrides `sourceMode` resolution. */
  sourceImageUrl?: string;
}

/**
 * prompt → generateImage (Gemini → Blob) → createAsset(kind=generated) → Asset
 */
export async function runImageWorkflow(
  input: RunImageWorkflowInput,
): Promise<Asset> {
  const assets = await listAssets(input.chatId);
  const sourceImageUrl =
    input.sourceImageUrl ??
    resolveSourceImageUrl(assets, input.sourceMode ?? "latest");
  const modelId = resolveImageStudioModelId(input.modelId);

  const url = await generateImage({
    prompt: input.prompt,
    sourceImageUrl,
    modelId,
  });

  return createAsset({
    chatId: input.chatId,
    userId: input.userId,
    kind: "generated",
    url,
    prompt: input.prompt,
    modelId,
  });
}
