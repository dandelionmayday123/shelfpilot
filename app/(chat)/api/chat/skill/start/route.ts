import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUserWithAccess } from "@/lib/auth";
import { isChatSkillId, resolveChatSkill, CHAT_SKILL_DEFINITIONS } from "@/lib/chat/skills";
import { defaultLocale, getTranslation, locales, type Locale } from "@/lib/i18n";
import { appendAssistantMessage } from "@/lib/storage/conversations";
import { generateUUID } from "@/lib/utils";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("locale")?.value as Locale | undefined;
  const locale =
    localeCookie && locales.includes(localeCookie) ? localeCookie : defaultLocale;
  const t = getTranslation(locale);

  const { user } = await getCurrentUserWithAccess();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", error: t("errors.loginRequired") },
      { status: 401 },
    );
  }

  let body: { id?: string; skillId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "INVALID_REQUEST", error: t("errors.invalidRequest") },
      { status: 400 },
    );
  }

  const chatId = body.id?.trim();
  const skillId = body.skillId?.trim();

  if (!chatId || !skillId || !isChatSkillId(skillId)) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", error: t("errors.invalidRequest") },
      { status: 400 },
    );
  }

  const definition = CHAT_SKILL_DEFINITIONS.find((skill) => skill.id === skillId);
  if (!definition) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", error: t("errors.invalidRequest") },
      { status: 400 },
    );
  }

  const skill = resolveChatSkill(definition, t);
  const messageId = generateUUID();
  const createdAt = new Date().toISOString();
  const metadata = {
    kind: "skill-intake" as const,
    skillId: skill.id,
  };

  try {
    await appendAssistantMessage(user.id, chatId, {
      id: messageId,
      role: "assistant",
      parts: [{ type: "text", text: skill.starterMessage }],
      createdAt,
      metadata,
    });
  } catch (error) {
    console.error("[chat/skill/start] append intake message failed", error);
    return NextResponse.json(
      { code: "INTERNAL_ERROR", error: t("errors.internalError") },
      { status: 500 },
    );
  }

  return NextResponse.json({
    message: {
      id: messageId,
      role: "assistant",
      parts: [{ type: "text", text: skill.starterMessage }],
      metadata: {
        createdAt,
        ...metadata,
      },
    },
  });
}
