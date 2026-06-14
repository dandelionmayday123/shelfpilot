import { describe, expect, it } from "vitest";
import { IMAGE_COUNT_DEFAULT } from "@/lib/image-plans/image-plan-limits";
import {
  validateCreateInput,
  validateGenerationInput,
  validateImageCount,
} from "@/lib/image-plans/image-plan-validation";
import type { ReferenceImage } from "@/lib/image-plans/image-plan-types";

const image: ReferenceImage = {
  id: "img-1",
  url: "https://example.com/a.png",
  name: "a.png",
  uploadedAt: "2026-06-06T00:00:00.000Z",
};

describe("image-plan-validation", () => {
  it("requires at least one reference image", () => {
    expect(
      validateGenerationInput({
        notes: "hello",
        sourceListingJobId: null,
        referenceImages: [],
        imageCount: IMAGE_COUNT_DEFAULT,
      })?.field
    ).toBe("referenceImages");
  });

  it("requires notes or linked listing for generation", () => {
    expect(
      validateGenerationInput({
        notes: "",
        sourceListingJobId: null,
        referenceImages: [image],
        imageCount: IMAGE_COUNT_DEFAULT,
      })?.field
    ).toBe("context");
  });

  it("accepts notes with reference images", () => {
    expect(
      validateGenerationInput({
        notes: "premium foam",
        sourceListingJobId: null,
        referenceImages: [image],
        imageCount: IMAGE_COUNT_DEFAULT,
      })
    ).toBeNull();
  });

  it("accepts linked listing with reference images", () => {
    expect(
      validateGenerationInput({
        notes: "",
        sourceListingJobId: "job-1",
        referenceImages: [image],
        imageCount: IMAGE_COUNT_DEFAULT,
      })
    ).toBeNull();
  });

  it("validates create title", () => {
    expect(
      validateCreateInput({
        title: "",
        notes: "x",
        referenceImages: [image],
      })?.field
    ).toBe("title");
  });

  it("rejects out-of-range image count", () => {
    expect(validateImageCount(3)?.field).toBe("imageCount");
    expect(validateImageCount(10)?.field).toBe("imageCount");
  });
});
