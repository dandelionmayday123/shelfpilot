import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { requireImagePlanSessionUserId } from "@/lib/image-plans/image-plan-service";

export async function GET(request: Request) {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pathname = new URL(request.url).searchParams.get("pathname");
  if (!pathname?.trim()) {
    return NextResponse.json({ error: "Missing pathname" }, { status: 400 });
  }

  try {
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return new Response(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType ?? "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("[image-plans/blob]", error);
    return NextResponse.json({ error: "Failed to load image" }, { status: 500 });
  }
}
