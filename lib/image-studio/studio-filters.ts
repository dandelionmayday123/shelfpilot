import type { StudioSessionListItem } from "./studio-session-types";

/** User-facing studio list filter buckets (aligned with queue list UI). */
export type StudioFilterBucket = "all" | "generating" | "completed";

export type StudioFilterDef = {
  id: StudioFilterBucket;
  labelKey: string;
  matches: (session: StudioSessionListItem) => boolean;
};

export const STUDIO_FILTER_BUCKETS: StudioFilterDef[] = [
  {
    id: "all",
    labelKey: "queue.filter.all",
    matches: () => true,
  },
  {
    id: "generating",
    labelKey: "queue.state.generating",
    matches: (session) =>
      session.uploadedCount > 0 && session.generatedCount === 0,
  },
  {
    id: "completed",
    labelKey: "queue.state.completed",
    matches: (session) => session.generatedCount > 0,
  },
];

export function studioSessionMatchesFilter(
  session: StudioSessionListItem,
  filter: StudioFilterBucket
): boolean {
  if (filter === "all") {
    return true;
  }
  const def = STUDIO_FILTER_BUCKETS.find((bucket) => bucket.id === filter);
  return def?.matches(session) ?? false;
}

export function countStudioSessionsInFilter(
  sessions: StudioSessionListItem[],
  filter: StudioFilterBucket
): number {
  if (filter === "all") {
    return sessions.length;
  }
  const def = STUDIO_FILTER_BUCKETS.find((bucket) => bucket.id === filter);
  if (!def) {
    return 0;
  }
  return sessions.filter((session) => def.matches(session)).length;
}
