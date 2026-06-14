import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import { MAX_DERIVED_TITLE_LENGTH } from "@/lib/image-studio/studio-title-utils";
import {
  deleteStudioSession,
  updateStudioSessionTitle,
} from "@/lib/storage/studio-chat";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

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
  if (typeof b.title !== "string") {
    return NextResponse.json({ error: "invalid title" }, { status: 400 });
  }

  const trimmed = b.title.trim();
  if (!trimmed || trimmed.length > MAX_DERIVED_TITLE_LENGTH) {
    return NextResponse.json({ error: "invalid title" }, { status: 400 });
  }

  const title = await updateStudioSessionTitle(session.user.id, id, trimmed);
  if (!title) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ title });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await deleteStudioSession(session.user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
