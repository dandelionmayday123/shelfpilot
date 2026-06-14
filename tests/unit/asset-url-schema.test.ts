import { describe, expect, it } from "vitest";
import { assetUrlSchema, isAssetUrl } from "@/lib/image-studio/asset-url-schema";

describe("asset URL schema", () => {
  it("accepts private blob delivery paths", () => {
    const url =
      "/api/files/delivery?pathname=studio%2Fuploads%2Fabc-product.jpg";
    expect(isAssetUrl(url)).toBe(true);
    expect(assetUrlSchema.safeParse(url).success).toBe(true);
  });

  it("accepts absolute https URLs", () => {
    const url = "https://blob.example/upload.jpg";
    expect(isAssetUrl(url)).toBe(true);
    expect(assetUrlSchema.safeParse(url).success).toBe(true);
  });

  it("rejects bare relative paths", () => {
    expect(isAssetUrl("/uploads/test.jpg")).toBe(false);
    expect(assetUrlSchema.safeParse("/uploads/test.jpg").success).toBe(false);
  });

  it("rejects delivery paths without pathname", () => {
    expect(isAssetUrl("/api/files/delivery")).toBe(false);
    expect(assetUrlSchema.safeParse("/api/files/delivery").success).toBe(false);
  });
});
