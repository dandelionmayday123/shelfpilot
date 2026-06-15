import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { IMAGE_COUNT_DEFAULT } from "./image-plan-limits";
import type {
  CreateImagePlanInput,
  ImagePlanStageData,
  ImagePlanState,
  ReferenceImage,
  UpdateImagePlanInput,
} from "./image-plan-types";
import { normalizeImageCount } from "./image-plan-validation";

export function createImagePlanJob(
  userId: string,
  input: CreateImagePlanInput
) {
  return prisma.imagePlanJob.create({
    data: {
      userId,
      title: input.title,
      notes: input.notes ?? "",
      imageCount: normalizeImageCount(input.imageCount ?? IMAGE_COUNT_DEFAULT),
      sourceListingJobId: input.sourceListingJobId ?? null,
      referenceImages: input.referenceImages as Prisma.InputJsonValue,
      state: "draft",
      stageData: {} as Prisma.InputJsonValue,
      ...(input.productId ? { productId: input.productId } : {}),
    },
  });
}

export function listImagePlanJobsByUser(userId: string) {
  return prisma.imagePlanJob.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
}

export type LatestImagePlanJob = {
  id: string;
  title: string;
  updatedAt: string;
};

/** Most recently updated image-plan job for the home recent-projects card. */
export async function getLatestImagePlanJob(
  userId: string
): Promise<LatestImagePlanJob | null> {
  const job = await prisma.imagePlanJob.findFirst({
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

export function getImagePlanJobByIdForUser(userId: string, id: string) {
  return prisma.imagePlanJob.findFirst({
    where: { id, userId },
  });
}

export function deleteImagePlanJobForUser(userId: string, id: string) {
  return prisma.imagePlanJob.deleteMany({
    where: { id, userId },
  });
}

export function updateImagePlanJobFields(
  userId: string,
  id: string,
  patch: UpdateImagePlanInput
) {
  const data: Prisma.ImagePlanJobUpdateManyMutationInput = {};
  if (patch.title !== undefined) {
    data.title = patch.title;
  }
  if (patch.notes !== undefined) {
    data.notes = patch.notes;
  }
  if (patch.imageCount !== undefined) {
    data.imageCount = normalizeImageCount(patch.imageCount);
  }
  if (patch.sourceListingJobId !== undefined) {
    data.sourceListingJobId = patch.sourceListingJobId;
  }
  if (patch.referenceImages !== undefined) {
    data.referenceImages = patch.referenceImages as Prisma.InputJsonValue;
  }
  return prisma.imagePlanJob.updateMany({
    where: { id, userId, state: "draft" },
    data,
  });
}

export function persistImagePlanTransition(
  userId: string,
  id: string,
  patch: {
    state: ImagePlanState;
    stageData?: ImagePlanStageData;
    referenceImages?: ReferenceImage[];
  }
) {
  const data: Prisma.ImagePlanJobUpdateManyMutationInput = {
    state: patch.state,
  };
  if (patch.stageData !== undefined) {
    data.stageData = patch.stageData as Prisma.InputJsonValue;
  }
  if (patch.referenceImages !== undefined) {
    data.referenceImages = patch.referenceImages as Prisma.InputJsonValue;
  }
  return prisma.imagePlanJob.updateMany({
    where: { id, userId },
    data,
  });
}
