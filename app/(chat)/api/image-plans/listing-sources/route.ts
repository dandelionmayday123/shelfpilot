import { NextResponse } from "next/server";
import { imagePlanApiErrorResponse } from "@/lib/image-plans/image-plan-api-errors";
import {
  listListingSourcesForUser,
  requireImagePlanSessionUserId,
} from "@/lib/image-plans/image-plan-service";

export async function GET() {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sources = await listListingSourcesForUser(authd.userId);
    return NextResponse.json({ sources });
  } catch (error) {
    const { error: message, status } = imagePlanApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}
