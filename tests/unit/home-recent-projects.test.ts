import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  mockGetLatestStudioSession,
  mockGetLatestListingJob,
  mockGetLatestImagePlanJob,
} = vi.hoisted(() => ({
  mockGetLatestStudioSession: vi.fn(),
  mockGetLatestListingJob: vi.fn(),
  mockGetLatestImagePlanJob: vi.fn(),
}));

vi.mock("@/lib/storage/studio-chat", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/storage/studio-chat")>();
  return {
    ...actual,
    getLatestStudioSession: mockGetLatestStudioSession,
  };
});

vi.mock("@/lib/queue/job-repository", () => ({
  getLatestListingJob: mockGetLatestListingJob,
}));

vi.mock("@/lib/image-plans/image-plan-repository", () => ({
  getLatestImagePlanJob: mockGetLatestImagePlanJob,
}));

import { HOME_STUDIO_DEFAULT_COVERS } from "@/lib/home/recent-project-covers";
import { getHomeRecentProjects } from "@/lib/home/recent-projects";

describe("getHomeRecentProjects", () => {
  beforeEach(() => {
    mockGetLatestStudioSession.mockReset();
    mockGetLatestListingJob.mockReset();
    mockGetLatestImagePlanJob.mockReset();
    mockGetLatestListingJob.mockResolvedValue(null);
    mockGetLatestImagePlanJob.mockResolvedValue(null);
  });

  describe("default image cover", () => {
    it("always uses ImageStudio.webp for the image studio cover", async () => {
      mockGetLatestStudioSession.mockResolvedValue({
        id: "studio-1",
        title: "Scene",
        updatedAt: "2026-06-09T12:00:00.000Z",
        assets: [
          { kind: "uploaded", url: "upload.png", prompt: "upload.png" },
          { kind: "generated", url: "gen-1.png", prompt: "a" },
          { kind: "generated", url: "gen-2.png", prompt: "b" },
        ],
      });

      const [image] = await getHomeRecentProjects("user-1");

      expect(image).toMatchObject({
        studio: "image",
        empty: false,
        id: "studio-1",
        title: "Scene",
        href: "/studio/studio-1",
        coverUrl: HOME_STUDIO_DEFAULT_COVERS.image,
      });
    });

    it("uses ImageStudio.webp when no generated assets exist", async () => {
      mockGetLatestStudioSession.mockResolvedValue({
        id: "studio-2",
        title: "Upload only",
        updatedAt: "2026-06-09T12:00:00.000Z",
        assets: [{ kind: "uploaded", url: "upload.png", prompt: "upload.png" }],
      });

      const [image] = await getHomeRecentProjects("user-1");

      expect(image.coverUrl).toBe(HOME_STUDIO_DEFAULT_COVERS.image);
      expect(image.empty).toBe(false);
    });

    it("uses studio default covers for copy and imagePlan projects", async () => {
      mockGetLatestStudioSession.mockResolvedValue(null);
      mockGetLatestListingJob.mockResolvedValue({
        id: "job-1",
        title: "Listing",
        updatedAt: "2026-06-09T12:00:00.000Z",
      });
      mockGetLatestImagePlanJob.mockResolvedValue({
        id: "plan-1",
        title: "Plan",
        updatedAt: "2026-06-09T12:00:00.000Z",
      });

      const [, copy, imagePlan] = await getHomeRecentProjects("user-1");

      expect(copy.coverUrl).toBe(HOME_STUDIO_DEFAULT_COVERS.copy);
      expect(imagePlan.coverUrl).toBe(HOME_STUDIO_DEFAULT_COVERS.imagePlan);
    });
  });

  describe("empty state", () => {
    it("returns three empty cards with default covers and create links", async () => {
      mockGetLatestStudioSession.mockResolvedValue(null);

      const projects = await getHomeRecentProjects("user-1");

      expect(projects).toHaveLength(3);
      expect(projects.map((project) => project.studio)).toEqual([
        "image",
        "copy",
        "imagePlan",
      ]);
      expect(projects.every((project) => project.empty)).toBe(true);
      expect(projects.map((project) => project.id)).toEqual([null, null, null]);
      expect(projects.map((project) => project.title)).toEqual([
        null,
        null,
        null,
      ]);
      expect(projects.map((project) => project.updatedAt)).toEqual([
        null,
        null,
        null,
      ]);
      expect(projects.map((project) => project.href)).toEqual([
        "/studio/new",
        "/queue",
        "/image-plans/new",
      ]);
      expect(projects.map((project) => project.coverUrl)).toEqual([
        HOME_STUDIO_DEFAULT_COVERS.image,
        HOME_STUDIO_DEFAULT_COVERS.copy,
        HOME_STUDIO_DEFAULT_COVERS.imagePlan,
      ]);
    });
  });
});
