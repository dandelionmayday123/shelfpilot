import { describe, expect, it } from "vitest";
import {
  generatedAssets,
  latestGenerated,
  latestUpload,
  resolveSourceImageUrl,
} from "@/lib/image-studio/asset-utils";
import type { Asset } from "@/lib/types/image-studio";

const assets: Asset[] = [
  {
    id: "1",
    chatId: "c1",
    kind: "uploaded",
    url: "https://blob.example/upload.jpg",
    prompt: "dog-leash.jpg",
    createdAt: "2025-01-01T10:00:00.000Z",
  },
  {
    id: "2",
    chatId: "c1",
    kind: "generated",
    url: "https://blob.example/gen-1.jpg",
    prompt: "lifestyle park",
    createdAt: "2025-01-01T10:05:00.000Z",
  },
  {
    id: "3",
    chatId: "c1",
    kind: "uploaded",
    url: "https://blob.example/upload-2.jpg",
    createdAt: "2025-01-01T10:10:00.000Z",
  },
  {
    id: "4",
    chatId: "c1",
    kind: "generated",
    url: "https://blob.example/gen-2.jpg",
    createdAt: "2025-01-01T10:15:00.000Z",
  },
];

describe("image studio asset utils", () => {
  it("latestUpload returns last uploaded asset", () => {
    expect(latestUpload(assets)?.id).toBe("3");
  });

  it("latestGenerated returns last generated asset", () => {
    expect(latestGenerated(assets)?.id).toBe("4");
  });

  it("generatedAssets filters generated only", () => {
    expect(generatedAssets(assets).map((a) => a.id)).toEqual(["2", "4"]);
  });

  it("resolveSourceImageUrl with latest prefers latest generated over upload", () => {
    expect(resolveSourceImageUrl(assets, "latest")).toBe(
      "https://blob.example/gen-2.jpg",
    );
  });

  it("resolveSourceImageUrl with upload uses latest upload only", () => {
    expect(resolveSourceImageUrl(assets, "upload")).toBe(
      "https://blob.example/upload-2.jpg",
    );
  });

  it("resolveSourceImageUrl with latest falls back to latest upload", () => {
    const uploadOnly = assets.filter((a) => a.kind === "uploaded");
    expect(resolveSourceImageUrl(uploadOnly, "latest")).toBe(
      "https://blob.example/upload-2.jpg",
    );
  });

  it("resolveSourceImageUrl with upload returns undefined when no upload", () => {
    const generatedOnly = assets.filter((a) => a.kind === "generated");
    expect(resolveSourceImageUrl(generatedOnly, "upload")).toBeUndefined();
  });
});
