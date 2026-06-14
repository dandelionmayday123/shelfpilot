import { describe, expect, it } from "vitest";
import {
  countImagePlansInFilter,
  imagePlanMatchesFilter,
} from "@/lib/image-plans/image-plan-filters";
import type { ImagePlanState } from "@/lib/image-plans/image-plan-types";

describe("imagePlanMatchesFilter", () => {
  it("includes all states when filter is all", () => {
    const states: ImagePlanState[] = [
      "draft",
      "generating",
      "completed",
      "failed",
    ];
    for (const state of states) {
      expect(imagePlanMatchesFilter(state, "all")).toBe(true);
    }
  });

  it("maps generating bucket to generating and failed", () => {
    expect(imagePlanMatchesFilter("generating", "generating")).toBe(true);
    expect(imagePlanMatchesFilter("failed", "generating")).toBe(true);
    expect(imagePlanMatchesFilter("draft", "generating")).toBe(false);
  });

  it("excludes draft from generating and completed buckets", () => {
    expect(imagePlanMatchesFilter("draft", "generating")).toBe(false);
    expect(imagePlanMatchesFilter("draft", "completed")).toBe(false);
    expect(imagePlanMatchesFilter("draft", "all")).toBe(true);
  });

  it("maps completed bucket", () => {
    expect(imagePlanMatchesFilter("completed", "completed")).toBe(true);
    expect(imagePlanMatchesFilter("generating", "completed")).toBe(false);
  });
});

describe("countImagePlansInFilter", () => {
  const counts: Partial<Record<ImagePlanState, number>> = {
    draft: 1,
    generating: 2,
    failed: 1,
    completed: 3,
  };

  it("returns total for all", () => {
    expect(countImagePlansInFilter(counts, "all", 7)).toBe(7);
  });

  it("sums states in bucket", () => {
    expect(countImagePlansInFilter(counts, "generating", 7)).toBe(3);
    expect(countImagePlansInFilter(counts, "completed", 7)).toBe(3);
  });
});
