import "server-only";

import { chatCompletionsUrl, gatewayApiKey } from "@/lib/ai/gateway-config";
import { ProviderError } from "@/lib/ai/provider-errors";
import { getModelForSurface } from "@/lib/models/getModel";
import {
  resolveBlobImageForModel,
  uploadBufferToBlob,
} from "@/lib/storage/blob-upload";
import { generateUUID } from "@/lib/utils";
import { MODEL_CONFIG } from "@/lib/models/config";

/** @deprecated Prefer `MODEL_CONFIG["image-studio"].preferred` or `getModelForSurface({ surface: "image-studio" })`. */
export const GEMINI_IMAGE_MODEL = MODEL_CONFIG["image-studio"].preferred;

/**
 * OpenRouter defaults max_tokens to ~36k for image models, which exceeds
 * gemini-2.5-flash-image's 32k context window and yields HTTP 400.
 */
export const IMAGE_GENERATION_MAX_TOKENS = 8192;

type ImageContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface GenerateImageInput {
  prompt: string;
  sourceImageUrl?: string;
  modelId?: string;
}

function inferErrorCode(
  httpStatus: number,
  body: Record<string, unknown>,
): ProviderError["code"] {
  const err = body?.error as { code?: string; message?: string } | undefined;
  const code = err?.code;
  const message = err?.message ?? "";

  if (httpStatus === 401) return "invalid_api_key";
  if (httpStatus === 429) return "rate_limited";
  if (httpStatus === 408 || httpStatus === 504) return "timeout";
  if (httpStatus >= 500) return "unavailable";

  if (
    code === "model_not_found" ||
    message.toLowerCase().includes("model") ||
    message.toLowerCase().includes("not available")
  ) {
    return "model_unavailable";
  }
  if (
    code === "rate_limit" ||
    message.toLowerCase().includes("rate limit")
  ) {
    return "rate_limited";
  }

  return "unknown";
}

async function buildUserContent(
  input: GenerateImageInput,
): Promise<string | ImageContentPart[]> {
  if (!input.sourceImageUrl) {
    return input.prompt;
  }

  const imageUrl = await resolveBlobImageForModel(input.sourceImageUrl);

  return [
    { type: "text", text: input.prompt },
    { type: "image_url", image_url: { url: imageUrl } },
  ];
}

function extractImageDataUrl(body: Record<string, unknown>): string | null {
  const choice = (body.choices as unknown[] | undefined)?.[0] as
    | Record<string, unknown>
    | undefined;
  const message = choice?.message as Record<string, unknown> | undefined;
  if (!message) {
    return null;
  }

  const images = message.images as
    | Array<{ image_url?: { url?: string }; type?: string; url?: string }>
    | undefined;

  if (Array.isArray(images)) {
    for (const image of images) {
      const url = image.image_url?.url ?? image.url;
      if (typeof url === "string" && url.length > 0) {
        return url;
      }
    }
  }

  const content = message.content;
  if (typeof content === "string" && content.startsWith("data:image/")) {
    return content;
  }

  if (Array.isArray(content)) {
    for (const part of content) {
      if (!part || typeof part !== "object") continue;
      const record = part as Record<string, unknown>;
      if (record.type === "image_url") {
        const imageUrl = record.image_url as { url?: string } | undefined;
        if (typeof imageUrl?.url === "string") {
          return imageUrl.url;
        }
      }
      if (
        typeof record.url === "string" &&
        record.url.startsWith("data:image/")
      ) {
        return record.url;
      }
    }
  }

  return null;
}

export function parseImageDataUrl(dataUrl: string): {
  bytes: Uint8Array;
  contentType: string;
} {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrl);
  if (!match) {
    throw new ProviderError({
      code: "unknown",
      provider: "gateway",
      rawBody: "Image response was not a base64 data URL",
    });
  }

  const contentType = match[1];
  const base64 = match[2];
  const binary = Buffer.from(base64, "base64");
  return { bytes: new Uint8Array(binary), contentType };
}

function extensionForContentType(contentType: string): string {
  switch (contentType.toLowerCase()) {
    case "image/jpeg":
    case "image/jpg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "png";
  }
}

async function requestImageDataUrl(input: GenerateImageInput): Promise<string> {
  const apiKey = gatewayApiKey();
  if (!apiKey) {
    throw new ProviderError({
      code: "invalid_api_key",
      provider: "gateway",
      rawBody: "API_GATEWAY_SECRET not set",
    });
  }

  const res = await fetch(chatCompletionsUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model:
        input.modelId ?? getModelForSurface({ surface: "image-studio" }),
      messages: [
        {
          role: "user",
          content: await buildUserContent(input),
        },
      ],
      modalities: ["image", "text"],
      max_tokens: IMAGE_GENERATION_MAX_TOKENS,
    }),
  });

  const rawBody = await res.text();
  if (!res.ok) {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      // keep empty
    }
    throw new ProviderError({
      code: inferErrorCode(res.status, parsed),
      provider: "gateway",
      httpStatus: res.status,
      rawBody,
    });
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    throw new ProviderError({
      code: "unknown",
      provider: "gateway",
      httpStatus: res.status,
      rawBody,
    });
  }

  const dataUrl = extractImageDataUrl(parsed);
  if (!dataUrl) {
    throw new ProviderError({
      code: "unknown",
      provider: "gateway",
      httpStatus: res.status,
      rawBody: "No image found in gateway response",
    });
  }

  return dataUrl;
}

async function uploadImageToBlob(dataUrl: string): Promise<string> {
  const { bytes, contentType } = parseImageDataUrl(dataUrl);
  const ext = extensionForContentType(contentType);
  const pathname = `studio/generated/${generateUUID()}.${ext}`;

  const result = await uploadBufferToBlob({
    pathname,
    data: bytes,
    contentType,
  });

  return result.deliveryUrl;
}

/**
 * Generate an image via Gemini (OpenRouter through API Gateway), persist to
 * Vercel Blob, and return a same-origin delivery URL for the Studio UI.
 */
export async function generateImage(input: GenerateImageInput): Promise<string> {
  const dataUrl = await requestImageDataUrl(input);
  return uploadImageToBlob(dataUrl);
}
