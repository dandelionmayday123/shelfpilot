import { describe, expect, it } from "vitest";
import {
  isGeneratingStatus,
  mapImagePlanState,
  mapQueueJobState,
  type WorkGenerationStatus,
} from "@/lib/workflow/generation-status";
import type { ImagePlanState } from "@/lib/image-plans/image-plan-types";
import type { JobState } from "@/lib/queue/job-types";

describe("mapImagePlanState", () => {
  const cases: [ImagePlanState, WorkGenerationStatus][] = [
    ["draft", "draft"],
    ["generating", "generating"],
    ["completed", "completed"],
    ["failed", "failed"],
  ];

  it.each(cases)("maps %s -> %s", (input, expected) => {
    expect(mapImagePlanState(input)).toBe(expected);
  });
});

describe("mapQueueJobState", () => {
  it("maps draft -> draft", () => {
    expect(mapQueueJobState("draft")).toBe("draft");
  });

  it("maps in-flight states -> generating", () => {
    const generating: JobState[] = [
      "queued",
      "processing_keywords",
      "waiting_for_review",
      "approved",
      "generating",
    ];
    for (const state of generating) {
      expect(mapQueueJobState(state)).toBe("generating");
    }
  });

  it("maps qa_review and terminal success states -> completed", () => {
    const completed: JobState[] = ["qa_review", "completed", "exported"];
    for (const state of completed) {
      expect(mapQueueJobState(state)).toBe("completed");
    }
  });

  it("does not map any queue state to failed", () => {
    const all: JobState[] = [
      "draft",
      "queued",
      "processing_keywords",
      "waiting_for_review",
      "approved",
      "generating",
      "qa_review",
      "completed",
      "exported",
    ];
    for (const state of all) {
      expect(mapQueueJobState(state)).not.toBe("failed");
    }
  });

  it("covers every JobState value", () => {
    const all: JobState[] = [
      "draft",
      "queued",
      "processing_keywords",
      "waiting_for_review",
      "approved",
      "generating",
      "qa_review",
      "completed",
      "exported",
    ];
    for (const state of all) {
      expect(["draft", "generating", "completed"]).toContain(
        mapQueueJobState(state)
      );
    }
  });
});

describe("isGeneratingStatus", () => {
  it("returns true only for generating", () => {
    expect(isGeneratingStatus("generating")).toBe(true);
  });

  it("returns false for other statuses", () => {
    expect(isGeneratingStatus("draft")).toBe(false);
    expect(isGeneratingStatus("completed")).toBe(false);
    expect(isGeneratingStatus("failed")).toBe(false);
  });
});

describe("cross-studio parity", () => {
  it("maps both studios generating states to generating", () => {
    expect(mapImagePlanState("generating")).toBe("generating");
    expect(mapQueueJobState("generating")).toBe("generating");
  });

  it("maps both studios draft states to draft", () => {
    expect(mapImagePlanState("draft")).toBe("draft");
    expect(mapQueueJobState("draft")).toBe("draft");
  });
});
