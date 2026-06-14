import type { ImagePlanState } from "@/lib/image-plans/image-plan-types";
import type { JobState } from "@/lib/queue/job-types";

/** User-facing generation lifecycle shared across workflow studios. */
export type WorkGenerationStatus =
  | "draft"
  | "generating"
  | "completed"
  | "failed";

const QUEUE_GENERATING_STATES = new Set<JobState>([
  "queued",
  "processing_keywords",
  "waiting_for_review",
  "approved",
  "generating",
]);

const QUEUE_COMPLETED_STATES = new Set<JobState>([
  "qa_review",
  "completed",
  "exported",
]);

/** Collapse a queue JobState into the unified presentation status. */
export function mapQueueJobState(state: JobState): WorkGenerationStatus {
  if (state === "draft") {
    return "draft";
  }
  if (QUEUE_GENERATING_STATES.has(state)) {
    return "generating";
  }
  if (QUEUE_COMPLETED_STATES.has(state)) {
    return "completed";
  }
  return "draft";
}

/** Map an image plan state to the unified presentation status (1:1). */
export function mapImagePlanState(state: ImagePlanState): WorkGenerationStatus {
  return state;
}

export function isGeneratingStatus(
  status: WorkGenerationStatus
): status is "generating" {
  return status === "generating";
}
