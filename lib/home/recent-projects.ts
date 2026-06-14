import "server-only";

import { getLatestImagePlanJob } from "@/lib/image-plans/image-plan-repository";
import { getLatestListingJob } from "@/lib/queue/job-repository";
import { getLatestStudioSession } from "@/lib/storage/studio-chat";
import { HOME_STUDIO_DEFAULT_COVERS } from "./recent-project-covers";
import type {
  HomeRecentProjectItem,
  HomeRecentProjectStudio,
} from "./recent-project-types";

const EMPTY_HREFS: Record<HomeRecentProjectStudio, string> = {
  image: "/studio/new",
  copy: "/queue",
  imagePlan: "/image-plans/new",
};

function buildEmptyProject(
  studio: HomeRecentProjectStudio
): HomeRecentProjectItem {
  return {
    studio,
    empty: true,
    id: null,
    title: null,
    updatedAt: null,
    href: EMPTY_HREFS[studio],
    coverUrl: HOME_STUDIO_DEFAULT_COVERS[studio],
  };
}

/**
 * Returns the latest project card for each studio (image, copy, imagePlan).
 */
export async function getHomeRecentProjects(
  userId: string
): Promise<HomeRecentProjectItem[]> {
  const [imageSession, copyJob, imagePlanJob] = await Promise.all([
    getLatestStudioSession(userId),
    getLatestListingJob(userId),
    getLatestImagePlanJob(userId),
  ]);

  return [
    imageSession
      ? {
          studio: "image",
          empty: false,
          id: imageSession.id,
          title: imageSession.title,
          updatedAt: imageSession.updatedAt,
          href: `/studio/${imageSession.id}`,
          coverUrl: HOME_STUDIO_DEFAULT_COVERS.image,
        }
      : buildEmptyProject("image"),
    copyJob
      ? {
          studio: "copy",
          empty: false,
          id: copyJob.id,
          title: copyJob.title,
          updatedAt: copyJob.updatedAt,
          href: `/queue/${copyJob.id}`,
          coverUrl: HOME_STUDIO_DEFAULT_COVERS.copy,
        }
      : buildEmptyProject("copy"),
    imagePlanJob
      ? {
          studio: "imagePlan",
          empty: false,
          id: imagePlanJob.id,
          title: imagePlanJob.title,
          updatedAt: imagePlanJob.updatedAt,
          href: `/image-plans/${imagePlanJob.id}`,
          coverUrl: HOME_STUDIO_DEFAULT_COVERS.imagePlan,
        }
      : buildEmptyProject("imagePlan"),
  ];
}
