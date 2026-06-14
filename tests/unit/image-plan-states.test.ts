import { describe, expect, it } from "vitest";
import {
  isValidImagePlanEvent,
  isValidImagePlanState,
  nextImagePlanState,
} from "@/lib/image-plans/image-plan-states";

describe("image-plan-states", () => {
  it("advances draft to generating on start_generation", () => {
    expect(nextImagePlanState("draft", "start_generation")).toBe("generating");
  });

  it("advances generating to completed on generation_done", () => {
    expect(nextImagePlanState("generating", "generation_done")).toBe(
      "completed"
    );
  });

  it("advances generating to failed on generation_failed", () => {
    expect(nextImagePlanState("generating", "generation_failed")).toBe("failed");
  });

  it("allows retry from failed", () => {
    expect(nextImagePlanState("failed", "start_generation")).toBe("generating");
  });

  it("rejects invalid transitions", () => {
    expect(nextImagePlanState("completed", "start_generation")).toBeNull();
    expect(nextImagePlanState("draft", "generation_done")).toBeNull();
  });

  it("validates state and event strings", () => {
    expect(isValidImagePlanState("draft")).toBe(true);
    expect(isValidImagePlanState("bogus")).toBe(false);
    expect(isValidImagePlanEvent("start_generation")).toBe(true);
    expect(isValidImagePlanEvent("submit")).toBe(false);
  });
});
