import { describe, expect, it } from "vitest";
import {
  getChatEditTarget,
  getGeneratedAssetIndex,
} from "@/lib/image-studio/edit-target-label";
import type { Asset } from "@/lib/types/image-studio";

function asset(
  overrides: Partial<Asset> & Pick<Asset, "id" | "kind" | "createdAt">,
): Asset {
  return {
    chatId: "chat-1",
    url: overrides.url ?? "https://example.com/image.png",
    ...overrides,
  };
}

describe("getChatEditTarget", () => {
  it("returns upload when nothing has been generated", () => {
    const assets = [
      asset({
        id: "u1",
        kind: "uploaded",
        createdAt: "2026-01-01T10:00:00.000Z",
      }),
    ];

    expect(getChatEditTarget(assets)).toEqual({ kind: "upload" });
  });

  it("returns the latest generated index after multiple generations", () => {
    const assets = [
      asset({
        id: "u1",
        kind: "uploaded",
        createdAt: "2026-01-01T10:00:00.000Z",
      }),
      asset({
        id: "g1",
        kind: "generated",
        createdAt: "2026-01-01T10:05:00.000Z",
      }),
      asset({
        id: "g2",
        kind: "generated",
        createdAt: "2026-01-01T10:10:00.000Z",
      }),
    ];

    expect(getChatEditTarget(assets)).toEqual({
      kind: "generated",
      index: 2,
    });
  });
});

describe("getGeneratedAssetIndex", () => {
  it("numbers generated assets in chronological order", () => {
    const assets = [
      asset({
        id: "g1",
        kind: "generated",
        createdAt: "2026-01-01T10:05:00.000Z",
      }),
      asset({
        id: "g2",
        kind: "generated",
        createdAt: "2026-01-01T10:10:00.000Z",
      }),
    ];

    expect(getGeneratedAssetIndex(assets, "g1")).toBe(1);
    expect(getGeneratedAssetIndex(assets, "g2")).toBe(2);
  });
});
