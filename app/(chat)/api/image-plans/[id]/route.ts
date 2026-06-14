import { NextResponse } from "next/server";
import { imagePlanApiErrorResponse } from "@/lib/image-plans/image-plan-api-errors";
import {
  IMAGE_COUNT_MAX,
  IMAGE_COUNT_MIN,
  IMAGE_PLAN_NOTES_MAX,
  IMAGE_PLAN_TITLE_MAX,
} from "@/lib/image-plans/image-plan-limits";
import { mapImagePlanDTO } from "@/lib/image-plans/image-plan-mapper";
import {
  deleteImagePlanJobForUser,
  getImagePlanJobByIdForUser,
  updateImagePlanJobFields,
} from "@/lib/image-plans/image-plan-repository";
import { requireImagePlanSessionUserId } from "@/lib/image-plans/image-plan-service";
import type { UpdateImagePlanInput } from "@/lib/image-plans/image-plan-types";
import { parseReferenceImagesPayload } from "@/lib/image-plans/parse-reference-images";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const row = await getImagePlanJobByIdForUser(authd.userId, id);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ job: mapImagePlanDTO(row) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getImagePlanJobByIdForUser(authd.userId, id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (existing.state !== "draft") {
    return NextResponse.json({ error: "Only draft jobs can be edited" }, {
      status: 409,
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  const patch: UpdateImagePlanInput = {};

  if (typeof b.title === "string") {
    const v = b.title.trim();
    if (!v || v.length > IMAGE_PLAN_TITLE_MAX) {
      return NextResponse.json({ error: "invalid title" }, { status: 400 });
    }
    patch.title = v;
  }
  if (typeof b.notes === "string") {
    if (b.notes.length > IMAGE_PLAN_NOTES_MAX) {
      return NextResponse.json({ error: "notes too long" }, { status: 400 });
    }
    patch.notes = b.notes;
  }
  if ("sourceListingJobId" in b) {
    patch.sourceListingJobId =
      typeof b.sourceListingJobId === "string" && b.sourceListingJobId.trim()
        ? b.sourceListingJobId.trim()
        : null;
  }
  if ("referenceImages" in b) {
    patch.referenceImages = parseReferenceImagesPayload(b.referenceImages);
  }
  if ("imageCount" in b) {
    const imageCount =
      typeof b.imageCount === "number" ? b.imageCount : Number.NaN;
    if (
      !Number.isInteger(imageCount) ||
      imageCount < IMAGE_COUNT_MIN ||
      imageCount > IMAGE_COUNT_MAX
    ) {
      return NextResponse.json({ error: "invalid imageCount" }, { status: 400 });
    }
    patch.imageCount = imageCount;
  }

  try {
    const result = await updateImagePlanJobFields(authd.userId, id, patch);
    if (result.count === 0) {
      return NextResponse.json({ error: "Update failed" }, { status: 409 });
    }
    const row = await getImagePlanJobByIdForUser(authd.userId, id);
    if (!row) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ job: mapImagePlanDTO(row) });
  } catch (error) {
    const { error: message, status } = imagePlanApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const result = await deleteImagePlanJobForUser(authd.userId, id);
    if (result.count === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const { error: message, status } = imagePlanApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}
