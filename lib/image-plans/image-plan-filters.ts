import type { ImagePlanState } from "./image-plan-types";

export type ImagePlanFilterBucket = "all" | "generating" | "completed";

export type ImagePlanFilterDef = {
  id: ImagePlanFilterBucket;
  labelKey: string;
  states: ImagePlanState[];
};

/** Same tab labels as the copywriting studio (`queue`). */
export const IMAGE_PLAN_FILTER_BUCKETS: ImagePlanFilterDef[] = [
  {
    id: "all",
    labelKey: "queue.filter.all",
    states: [],
  },
  {
    id: "generating",
    labelKey: "queue.state.generating",
    states: ["generating", "failed"],
  },
  {
    id: "completed",
    labelKey: "queue.state.completed",
    states: ["completed"],
  },
];

export function imagePlanMatchesFilter(
  state: ImagePlanState,
  filter: ImagePlanFilterBucket
): boolean {
  if (filter === "all") {
    return true;
  }
  const def = IMAGE_PLAN_FILTER_BUCKETS.find((b) => b.id === filter);
  return def?.states.includes(state) ?? false;
}

export function countImagePlansInFilter(
  counts: Partial<Record<ImagePlanState, number>>,
  filter: ImagePlanFilterBucket,
  total: number
): number {
  if (filter === "all") {
    return total;
  }
  const def = IMAGE_PLAN_FILTER_BUCKETS.find((b) => b.id === filter);
  if (!def) {
    return 0;
  }
  return def.states.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
}
