import type { Asset } from "@/lib/types/image-studio";

/** Which asset to use as the multimodal reference image. */
export type ImageSourceMode = "upload" | "latest";

export function latestUpload(assets: Asset[]): Asset | undefined {
  return assets.filter((a) => a.kind === "uploaded").at(-1);
}

export function latestGenerated(assets: Asset[]): Asset | undefined {
  return assets.filter((a) => a.kind === "generated").at(-1);
}

export function generatedAssets(assets: Asset[]): Asset[] {
  return assets.filter((a) => a.kind === "generated");
}

export function resolveSourceImageUrl(
  assets: Asset[],
  sourceMode: ImageSourceMode = "latest",
): string | undefined {
  if (sourceMode === "upload") {
    return latestUpload(assets)?.url;
  }
  return latestGenerated(assets)?.url ?? latestUpload(assets)?.url;
}
