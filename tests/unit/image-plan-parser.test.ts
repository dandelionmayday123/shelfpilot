import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { parseListingImagePlan } from "@/src/private/amazon-engine/image-plans/image-plan-parser";

const refIds = ["ref-1", "ref-2", "ref-3", "ref-4", "ref-5", "ref-6"];

const bt = (zh: string, en: string) => ({ zh, en });

const validPlan = {
  hero: {
    goal: bt("清晰展示产品", "Show product clearly"),
    coreSellingPoint: bt("优质支撑", "Premium support"),
    referenceImageIds: ["ref-1"],
  },
  features: [
    {
      sellingPoint: bt("厚实泡棉", "Thick foam"),
      copySuggestion: bt("极致舒适", "Maximum Comfort"),
      referenceImageIds: ["ref-2"],
    },
    {
      sellingPoint: bt("防滑底面", "Non-slip base"),
      copySuggestion: bt("稳固防滑", "Stays Put"),
      referenceImageIds: ["ref-3"],
    },
    {
      sellingPoint: bt("易于清洁", "Easy clean"),
      copySuggestion: bt("轻松打理", "Low Maintenance"),
      referenceImageIds: ["ref-4"],
    },
  ],
  lifestyles: [
    {
      scene: bt("办公室", "Office"),
      targetUser: bt("上班族", "Office workers"),
      referenceImageIds: ["ref-5"],
    },
  ],
  comparisons: [
    {
      comparisonContent: bt("普通地垫 vs 我们的产品", "Generic mat vs ours"),
      comparisonFocus: bt("厚度", "Thickness"),
      referenceImageIds: ["ref-6"],
    },
  ],
};

const parseOptions = {
  expectedTotalCount: 6,
  validReferenceImageIds: refIds,
};

describe("parseListingImagePlan", () => {
  it("parses valid JSON", () => {
    const result = parseListingImagePlan(JSON.stringify(validPlan), parseOptions);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.plan.hero.goal.zh).toBe("清晰展示产品");
      expect(result.plan.features).toHaveLength(3);
      expect(result.plan.features[0].copySuggestion.zh).toBe("极致舒适");
    }
  });

  it("parses fenced JSON", () => {
    const result = parseListingImagePlan(
      "```json\n" + JSON.stringify(validPlan) + "\n```",
      parseOptions
    );
    expect(result.ok).toBe(true);
  });

  it("accepts 1-based image indices in referenceImageIds", () => {
    const planWithIndices = {
      ...validPlan,
      hero: {
        ...validPlan.hero,
        referenceImageIds: [1],
      },
    };
    const result = parseListingImagePlan(
      JSON.stringify(planWithIndices),
      parseOptions
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.plan.hero.referenceImageIds).toEqual(["ref-1"]);
    }
  });

  it("rejects invalid hero", () => {
    const result = parseListingImagePlan(
      JSON.stringify({ ...validPlan, hero: { goal: "x" } }),
      parseOptions
    );
    expect(result.ok).toBe(false);
  });

  it("rejects image count mismatch", () => {
    const result = parseListingImagePlan(
      JSON.stringify({
        ...validPlan,
        features: [validPlan.features[0]],
      }),
      parseOptions
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Image count mismatch");
    }
  });
});
