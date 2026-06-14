import type { Asset } from "@/lib/types/image-studio";
import { generatedAssets, latestGenerated } from "@/lib/image-studio/asset-utils";

/** 1-based index of a generated asset in chronological order. */
export function getGeneratedAssetIndex(
  assets: Asset[],
  assetId: string,
): number {
  const generated = generatedAssets(assets).sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const index = generated.findIndex((asset) => asset.id === assetId);
  return index >= 0 ? index + 1 : generated.length;
}

/** Which asset free-chat edits will reference (`sourceMode: "latest"`). */
export function getChatEditTarget(
  assets: Asset[],
): { kind: "upload" } | { kind: "generated"; index: number } {
  const latestGen = latestGenerated(assets);
  if (!latestGen) {
    return { kind: "upload" };
  }
  return {
    kind: "generated",
    index: getGeneratedAssetIndex(assets, latestGen.id),
  };
}
