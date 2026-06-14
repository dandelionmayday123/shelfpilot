import "server-only";

import { get } from "@vercel/blob";

export const IMAGE_PLAN_BLOB_DELIVERY_PATH = "/api/image-plans/blob";

export function buildImagePlanBlobDeliveryUrl(pathname: string): string {
  return `${IMAGE_PLAN_BLOB_DELIVERY_PATH}?pathname=${encodeURIComponent(pathname)}`;
}

export function parseImagePlanBlobPathname(url: string): string | null {
  if (!url.includes(IMAGE_PLAN_BLOB_DELIVERY_PATH)) {
    return null;
  }
  try {
    return new URL(url, "http://localhost").searchParams.get("pathname");
  } catch {
    return null;
  }
}

export async function resolveReferenceImageForModel(
  url: string
): Promise<URL | string> {
  const pathname = parseImagePlanBlobPathname(url);
  if (!pathname) {
    return new URL(url);
  }

  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200 || !result.stream) {
    throw new Error(`Reference image not found: ${pathname}`);
  }

  const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
  return `data:${result.blob.contentType};base64,${buffer.toString("base64")}`;
}
