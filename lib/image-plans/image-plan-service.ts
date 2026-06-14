import "server-only";

import { auth } from "@/app/(auth)/auth";
import { mapJobDTO } from "@/lib/queue/job-mapper";
import { getJobByIdForUser } from "@/lib/queue/job-repository";
import type { ListingStage } from "@/lib/queue/job-types";
import { runImagePlanGeneration } from "@/src/services/image-plan-service";
import { mapImagePlanDTO } from "./image-plan-mapper";
import {
  getImagePlanJobByIdForUser,
  persistImagePlanTransition,
} from "./image-plan-repository";
import { nextImagePlanState } from "./image-plan-states";
import type {
  ImagePlanJobDTO,
  ImagePlanStageData,
  SourceListingSnapshot,
} from "./image-plan-types";
import { validateGenerationInput } from "./image-plan-validation";

export type ImagePlanAuthResult =
  | { ok: true; userId: string }
  | { ok: false };

export async function requireImagePlanSessionUserId(): Promise<ImagePlanAuthResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false };
  }
  return { ok: true, userId: session.user.id };
}

export type GenerateImagePlanResult =
  | { ok: true; job: ImagePlanJobDTO; usage: { promptTokens: number; completionTokens: number } }
  | {
      ok: false;
      code:
        | "NOT_FOUND"
        | "INVALID_STATE"
        | "VALIDATION_ERROR"
        | "LISTING_SOURCE_INVALID"
        | "GENERATION_FAILED";
      message?: string;
    };

async function resolveSourceListingSnapshot(
  userId: string,
  sourceListingJobId: string | null
): Promise<SourceListingSnapshot | undefined> {
  if (!sourceListingJobId?.trim()) {
    return undefined;
  }
  const row = await getJobByIdForUser(userId, sourceListingJobId);
  if (!row) {
    return undefined;
  }
  const dto = mapJobDTO(row);
  const listing = dto.stageData.listing as ListingStage | undefined;
  if (!listing?.title) {
    return undefined;
  }
  return {
    jobId: dto.id,
    title: dto.title,
    bullets: listing.bullets ?? [],
    description: listing.description ?? "",
    productInfo: dto.productInfo || undefined,
  };
}

export async function generateImagePlanForJob(
  userId: string,
  jobId: string
): Promise<GenerateImagePlanResult> {
  const row = await getImagePlanJobByIdForUser(userId, jobId);
  if (!row) {
    return { ok: false, code: "NOT_FOUND" };
  }

  const dto = mapImagePlanDTO(row);
  if (dto.state !== "draft" && dto.state !== "failed") {
    return { ok: false, code: "INVALID_STATE" };
  }

  const validationError = validateGenerationInput({
    notes: dto.notes,
    sourceListingJobId: dto.sourceListingJobId,
    referenceImages: dto.referenceImages,
    imageCount: dto.imageCount,
  });
  if (validationError) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: validationError.message,
    };
  }

  let sourceListing: SourceListingSnapshot | undefined;
  if (dto.sourceListingJobId) {
    sourceListing = await resolveSourceListingSnapshot(
      userId,
      dto.sourceListingJobId
    );
    if (!sourceListing) {
      return { ok: false, code: "LISTING_SOURCE_INVALID" };
    }
  }

  const toGenerating = nextImagePlanState(dto.state, "start_generation");
  if (!toGenerating) {
    return { ok: false, code: "INVALID_STATE" };
  }

  await persistImagePlanTransition(userId, jobId, { state: toGenerating });

  try {
    const result = await runImagePlanGeneration({
      notes: dto.notes,
      referenceImages: dto.referenceImages,
      imageCount: dto.imageCount,
      ...(sourceListing ? { sourceListing } : {}),
    });

    const stageData: ImagePlanStageData = {
      ...(sourceListing ? { sourceListing } : {}),
      listingImagePlan: result.plan,
      generationMeta: {
        model: result.model,
        generatedAt: new Date().toISOString(),
        raw: result.raw,
      },
    };

    await persistImagePlanTransition(userId, jobId, {
      state: "completed",
      stageData,
    });

    const updated = await getImagePlanJobByIdForUser(userId, jobId);
    if (!updated) {
      return { ok: false, code: "NOT_FOUND" };
    }

    return {
      ok: true,
      job: mapImagePlanDTO(updated),
      usage: result.usage,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Image plan generation failed";
    const failedStage: ImagePlanStageData = {
      ...(dto.stageData ?? {}),
      ...(sourceListing ? { sourceListing } : {}),
      generationMeta: {
        model: "",
        generatedAt: new Date().toISOString(),
        error: message,
      },
    };
    await persistImagePlanTransition(userId, jobId, {
      state: "failed",
      stageData: failedStage,
    });
    return { ok: false, code: "GENERATION_FAILED", message };
  }
}

export async function listListingSourcesForUser(userId: string) {
  const { listJobsByUser } = await import("@/lib/queue/job-repository");
  const { mapJobListItem } = await import("@/lib/queue/job-mapper");
  const rows = await listJobsByUser(userId);
  return rows
    .map((row) => {
      const item = mapJobListItem(row);
      if (!item.hasListing) {
        return null;
      }
      const dto = mapJobDTO(row);
      return {
        id: item.id,
        title: item.title,
        listingTitle: dto.stageData.listing?.title ?? item.title,
        hasListing: true,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}
