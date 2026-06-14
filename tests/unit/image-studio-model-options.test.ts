import { describe, expect, it } from "vitest";
import {
  getDefaultImageStudioModelId,
  getImageStudioModelOptions,
  isImageStudioModelId,
  resolveImageStudioModelId,
} from "@/lib/image-studio/model-options";

describe("image-studio model options", () => {
  it("lists all configured image studio candidates", () => {
    const ids = getImageStudioModelOptions().map((m) => m.id);
    expect(ids).toEqual([
      "google/gemini-2.5-flash-image",
      "openai/gpt-5.4-image-2",
      "openai/gpt-5-image-mini",
      "openai/gpt-5-image",
    ]);
  });

  it("defaults to preferred model", () => {
    expect(getDefaultImageStudioModelId()).toBe(
      "google/gemini-2.5-flash-image",
    );
    expect(resolveImageStudioModelId()).toBe("google/gemini-2.5-flash-image");
    expect(resolveImageStudioModelId("invalid")).toBe(
      "google/gemini-2.5-flash-image",
    );
  });

  it("accepts valid image studio model ids", () => {
    expect(isImageStudioModelId("openai/gpt-5-image")).toBe(true);
    expect(resolveImageStudioModelId("openai/gpt-5-image")).toBe(
      "openai/gpt-5-image",
    );
  });
});
