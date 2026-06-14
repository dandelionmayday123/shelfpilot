import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import type { StudioSessionListItem } from "@/lib/image-studio/studio-session-types";
import { listStudioSessions } from "@/lib/storage/studio-chat";

export type StudioSessionsResponse = { sessions: StudioSessionListItem[] };

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sessions = await listStudioSessions(session.user.id);
  return NextResponse.json({ sessions } satisfies StudioSessionsResponse);
}
