import { NextResponse } from "next/server";
import { imagePlanApiErrorResponse } from "@/lib/image-plans/image-plan-api-errors";
import { mapImagePlanDTO, mapImagePlanListItem } from "@/lib/image-plans/image-plan-mapper";
import { createImagePlanJob, listImagePlanJobsByUser } from "@/lib/image-plans/image-plan-repository";
import { requireImagePlanSessionUserId } from "@/lib/image-plans/image-plan-service";
import {
  normalizeImageCount,
  validateCreateInput,
} from "@/lib/image-plans/image-plan-validation";
import { parseReferenceImagesPayload } from "@/lib/image-plans/parse-reference-images";
import { productExistsForUser } from "@/lib/catalog/product-repository";

export async function GET() {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rows = await listImagePlanJobsByUser(authd.userId);
    return NextResponse.json({
      jobs: rows.map(mapImagePlanListItem),
    });
  } catch (error) {
    const { error: message, status } = imagePlanApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
  const title = typeof b.title === "string" ? b.title.trim() : "";
  const notes = typeof b.notes === "string" ? b.notes : "";
  const sourceListingJobId =
    typeof b.sourceListingJobId === "string" && b.sourceListingJobId.trim()
      ? b.sourceListingJobId.trim()
      : null;
  const referenceImages = parseReferenceImagesPayload(b.referenceImages);
  const imageCount = normalizeImageCount(b.imageCount);

  const validationError = validateCreateInput({
    title,
    notes,
    referenceImages,
    imageCount,
  });
  if (validationError) {
    return NextResponse.json({ error: validationError.message }, { status: 400 });
  }

  let productId: string | undefined;
  if (typeof b.productId === "string" && b.productId.trim()) {
    const candidate = b.productId.trim();
    if (await productExistsForUser(authd.userId, candidate)) {
      productId = candidate;
    }
  }

  try {
    const row = await createImagePlanJob(authd.userId, {
      title,
      notes,
      imageCount,
      sourceListingJobId,
      referenceImages,
      ...(productId ? { productId } : {}),
    });
    return NextResponse.json({ job: mapImagePlanDTO(row) }, { status: 201 });
  } catch (error) {
    const { error: message, status } = imagePlanApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}
