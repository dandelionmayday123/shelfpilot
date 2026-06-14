import "server-only";

import { get, put } from "@vercel/blob";
import { generateUUID } from "@/lib/utils";

export class BlobUploadError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "BlobUploadError";
  }
}

export function getBlobToken(): string {
  const raw = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!raw) {
    throw new BlobUploadError("BLOB_READ_WRITE_TOKEN is not set");
  }
  return raw.replace(/^["']|["']$/g, "");
}

export function toDeliveryUrl(pathname: string): string {
  return `/api/files/delivery?pathname=${encodeURIComponent(pathname)}`;
}

export function parseDeliveryPathname(sourceUrl: string): string | null {
  try {
    if (sourceUrl.startsWith("/api/files/delivery")) {
      return new URL(sourceUrl, "http://localhost").searchParams.get("pathname");
    }
    const url = new URL(sourceUrl);
    if (url.pathname === "/api/files/delivery") {
      return url.searchParams.get("pathname");
    }
  } catch {
    return null;
  }
  return null;
}

function pathnameFromPrivateBlobUrl(sourceUrl: string): string | null {
  try {
    const url = new URL(sourceUrl);
    if (url.hostname.includes(".private.blob.vercel-storage.com")) {
      return decodeURIComponent(url.pathname.replace(/^\//, ""));
    }
  } catch {
    return null;
  }
  return null;
}

export function buildUploadPathname(originalName: string): string {
  const safe = originalName.replace(/[^a-zA-Z0-9._-]/g, "_") || "upload";
  return `studio/uploads/${generateUUID()}-${safe}`;
}

export async function uploadBufferToBlob(input: {
  pathname: string;
  data: Uint8Array | ArrayBuffer | Buffer;
  contentType: string;
}): Promise<{
  pathname: string;
  deliveryUrl: string;
  blobUrl: string;
  contentType: string;
}> {
  try {
    const body = Buffer.isBuffer(input.data)
      ? input.data
      : input.data instanceof ArrayBuffer
        ? Buffer.from(new Uint8Array(input.data))
        : Buffer.from(input.data);

    const result = await put(input.pathname, body, {
      access: "private",
      token: getBlobToken(),
      contentType: input.contentType,
    });

    return {
      pathname: result.pathname,
      deliveryUrl: toDeliveryUrl(result.pathname),
      blobUrl: result.url,
      contentType: result.contentType,
    };
  } catch (error) {
    throw new BlobUploadError(
      error instanceof Error ? error.message : "Blob upload failed",
      error,
    );
  }
}

/**
 * Resolve a stored delivery/private blob URL into a data URL for multimodal models.
 * External HTTP(S) URLs are returned unchanged.
 */
export async function resolveBlobImageForModel(
  sourceUrl: string,
): Promise<string> {
  const pathname =
    parseDeliveryPathname(sourceUrl) ?? pathnameFromPrivateBlobUrl(sourceUrl);

  if (!pathname) {
    return sourceUrl;
  }

  const result = await get(pathname, {
    access: "private",
    token: getBlobToken(),
  });

  if (!result || result.statusCode !== 200) {
    throw new BlobUploadError(`Failed to read blob asset: ${pathname}`);
  }

  const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
  const contentType = result.blob.contentType ?? "image/jpeg";
  return `data:${contentType};base64,${buffer.toString("base64")}`;
}

export function formatBlobUploadError(error: unknown): string {
  if (error instanceof BlobUploadError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Upload failed";
}
