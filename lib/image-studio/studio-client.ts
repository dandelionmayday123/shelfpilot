import type { ImageSourceMode } from "@/lib/image-studio/asset-utils";
import type { Asset } from "@/lib/types/image-studio";

export type { ImageSourceMode };
export type TemplateKey = "lifestyle" | "mainImage" | "aPlus" | "infographic";

export async function uploadProductFile(file: File): Promise<{
  url: string;
  pathname: string;
  contentType: string;
}> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/files/upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      detail?: string;
    };
    throw new Error(body.detail ?? body.error ?? "Upload failed");
  }

  return response.json() as Promise<{
    url: string;
    pathname: string;
    contentType: string;
  }>;
}

export async function registerUploadedAsset(
  chatId: string,
  input: { url: string; prompt?: string },
): Promise<Asset> {
  const response = await fetch(`/api/chat/${chatId}/assets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: "uploaded",
      url: input.url,
      prompt: input.prompt,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to register uploaded asset");
  }

  const data = (await response.json()) as { asset: Asset };
  return data.asset;
}

export async function generateStudioImage(
  chatId: string,
  prompt: string,
  options: {
    sourceMode?: ImageSourceMode;
    modelId?: string;
  } = {},
): Promise<Asset> {
  const response = await fetch(`/api/chat/${chatId}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      sourceMode: options.sourceMode ?? "latest",
      ...(options.modelId ? { modelId: options.modelId } : {}),
    }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      message?: string;
    };
    throw new Error(body.error ?? body.message ?? "Image generation failed");
  }

  const data = (await response.json()) as { asset: Asset };
  return data.asset;
}

export async function deleteStudioAsset(
  chatId: string,
  assetId: string,
): Promise<void> {
  const response = await fetch(
    `/api/chat/${encodeURIComponent(chatId)}/assets?assetId=${encodeURIComponent(assetId)}`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    throw new Error("Failed to delete asset");
  }
}

export async function renameStudioSession(
  sessionId: string,
  title: string,
): Promise<{ title: string }> {
  const response = await fetch(
    `/api/studio/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(body.error ?? "Failed to rename session");
  }

  return response.json() as Promise<{ title: string }>;
}
