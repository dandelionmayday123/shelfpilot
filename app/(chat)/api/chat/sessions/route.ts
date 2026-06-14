import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import type { TextChatListItem } from "@/lib/chat/text-chat-types";
import { listTextChats } from "@/lib/storage/text-chat";

export type TextChatSessionsResponse = { sessions: TextChatListItem[] };

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sessions = await listTextChats(session.user.id);
  return NextResponse.json({ sessions } satisfies TextChatSessionsResponse);
}
