import { describe, expect, it } from "vitest";
import {
  countStudioSessionsInFilter,
  studioSessionMatchesFilter,
} from "@/lib/image-studio/studio-filters";
import type { StudioSessionListItem } from "@/lib/image-studio/studio-session-types";

function session(
  overrides: Partial<StudioSessionListItem> = {}
): StudioSessionListItem {
  return {
    id: "s-1",
    title: "Test",
    thumbnailUrl: null,
    uploadedCount: 0,
    generatedCount: 0,
    latestModelLabel: null,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("studioSessionMatchesFilter", () => {
  it("excludes empty sessions from generating and completed buckets", () => {
    expect(studioSessionMatchesFilter(session(), "all")).toBe(true);
    expect(studioSessionMatchesFilter(session(), "generating")).toBe(false);
    expect(studioSessionMatchesFilter(session(), "completed")).toBe(false);
  });

  it("maps uploaded-only sessions to generating", () => {
    const item = session({ uploadedCount: 2, generatedCount: 0 });
    expect(studioSessionMatchesFilter(item, "generating")).toBe(true);
  });

  it("maps generated sessions to completed", () => {
    const item = session({ uploadedCount: 1, generatedCount: 3 });
    expect(studioSessionMatchesFilter(item, "completed")).toBe(true);
    expect(studioSessionMatchesFilter(item, "generating")).toBe(false);
  });
});

describe("countStudioSessionsInFilter", () => {
  it("counts all sessions for the all bucket", () => {
    const sessions = [
      session({ id: "a" }),
      session({ id: "b", generatedCount: 1 }),
    ];
    expect(countStudioSessionsInFilter(sessions, "all")).toBe(2);
    expect(countStudioSessionsInFilter(sessions, "completed")).toBe(1);
  });
});
