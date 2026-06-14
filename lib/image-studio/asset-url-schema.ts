import { z } from "zod";

export function isAssetUrl(value: string): boolean {
  if (value.startsWith("/api/files/delivery")) {
    return value.includes("pathname=");
  }

  return z.string().url().safeParse(value).success;
}

export const assetUrlSchema = z.string().refine(isAssetUrl, {
  message: "Invalid asset URL",
});
