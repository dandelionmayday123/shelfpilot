import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type {
  CreateJobInput,
  JobState,
  StageData,
  UpdateJobFieldsInput,
} from "./job-types";

export function createJob(userId: string, input: CreateJobInput) {
  const stageData: StageData = {
    outputLanguage: input.outputLanguage ?? "en",
    titleCharacterCount: input.titleCharacterCount,
    bulletCharacterCount: input.bulletCharacterCount,
    bulletCount: input.bulletCount,
    ...(input.competitorRefs?.length
      ? { competitorRefs: input.competitorRefs }
      : {}),
    ...(input.keywordSource ? { keywordSource: input.keywordSource } : {}),
    ...(input.generationConstraints
      ? { generationConstraints: input.generationConstraints }
      : {}),
    ...(input.brand ? { brand: input.brand } : {}),
  };
  return prisma.listingJob.create({
    data: {
      userId,
      title: input.title,
      marketplace: input.marketplace,
      productInfo: input.productInfo,
      keywords: input.keywords,
      state: "draft",
      stageData: stageData as Prisma.InputJsonValue,
      ...(input.productId ? { productId: input.productId } : {}),
    },
  });
}

export function listJobsByUser(userId: string, state?: JobState) {
  return prisma.listingJob.findMany({
    where: {
      userId,
      ...(state ? { state } : {}),
    },
    orderBy: { updatedAt: "desc" },
  });
}

export type LatestListingJob = {
  id: string;
  title: string;
  updatedAt: string;
};

/** Most recently updated listing job for the home recent-projects card. */
export async function getLatestListingJob(
  userId: string
): Promise<LatestListingJob | null> {
  const job = await prisma.listingJob.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, updatedAt: true },
  });

  if (!job) {
    return null;
  }

  return {
    id: job.id,
    title: job.title,
    updatedAt: job.updatedAt.toISOString(),
  };
}

export function getJobByIdForUser(userId: string, id: string) {
  return prisma.listingJob.findFirst({
    where: { id, userId },
  });
}

export function deleteJobForUser(userId: string, id: string) {
  return prisma.listingJob.deleteMany({
    where: { id, userId },
  });
}

/**
 * Update mutable user-editable fields on a job. Does NOT touch `state` or
 * `stageData` — those flow exclusively through the state machine in
 * `job-service.ts`.
 */
export function updateJobFields(
  userId: string,
  id: string,
  patch: UpdateJobFieldsInput
) {
  const data: Prisma.ListingJobUpdateManyMutationInput = {};
  if (patch.title !== undefined) {
    data.title = patch.title;
  }
  if (patch.marketplace !== undefined) {
    data.marketplace = patch.marketplace;
  }
  if (patch.productInfo !== undefined) {
    data.productInfo = patch.productInfo;
  }
  if (patch.keywords !== undefined) {
    data.keywords = patch.keywords;
  }
  if (patch.reviewNotes !== undefined) {
    data.reviewNotes = patch.reviewNotes;
  }
  if (patch.stageData !== undefined) {
    data.stageData = patch.stageData as unknown as Prisma.InputJsonValue;
  }
  return prisma.listingJob.updateMany({
    where: { id, userId },
    data,
  });
}

/** Persist a state transition: new `state` and patched `stageData`. */
export function persistTransition(
  userId: string,
  id: string,
  next: {
    state: JobState;
    stageData: StageData;
  }
) {
  return prisma.listingJob.updateMany({
    where: { id, userId },
    data: {
      state: next.state,
      stageData: next.stageData as unknown as Prisma.InputJsonValue,
    },
  });
}
