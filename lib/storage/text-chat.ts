import "server-only";

import type { TextChatListItem } from "@/lib/chat/text-chat-types";
import { DEFAULT_CHAT_TITLE } from "@/lib/chat/constants";
import { prisma } from "@/lib/db";
import {
  isStudioSession,
  normalizeDerivedTitle,
} from "@/lib/image-studio/studio-title-utils";

/** Text chat row metadata for rename validation and workspace props. */
export type TextChatMeta = {
  id: string;
  title: string;
  messageCount: number;
  assetCount: number;
};

const textChatMetaSelect = {
  id: true,
  title: true,
  _count: {
    select: { assets: true, messages: true },
  },
} as const;

type TextChatIdentity = {
  title: string;
  assetCount: number;
  messageCount: number;
};

function isTextChatSession(chat: TextChatIdentity): boolean {
  return chat.messageCount > 0 && !isStudioSession(chat);
}

function toDisplayTitle(dbTitle: string): string | null {
  const trimmed = dbTitle.trim();
  if (!trimmed || trimmed === DEFAULT_CHAT_TITLE) {
    return null;
  }
  return trimmed;
}

/**
 * List a user's text chats for the chat history list view.
 *
 * Text chats must have persisted messages. Studio sessions are excluded via
 * `isStudioSession` even when they leak into broader AppChat queries.
 */
export async function listTextChats(userId: string): Promise<TextChatListItem[]> {
  const chats = await prisma.appChat.findMany({
    where: {
      userId,
      status: "active",
      messages: { some: {} },
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      _count: {
        select: { assets: true, messages: true },
      },
    },
  });

  return chats
    .filter((chat) =>
      isTextChatSession({
        title: chat.title,
        assetCount: chat._count.assets,
        messageCount: chat._count.messages,
      })
    )
    .map((chat) => ({
      id: chat.id,
      title: toDisplayTitle(chat.title),
      messageCount: chat._count.messages,
      updatedAt: chat.updatedAt.toISOString(),
    }));
}

/**
 * Load text chat metadata for the owning user.
 * Returns null when the chat is missing, not owned, or not a text chat.
 */
export async function getTextChatMeta(
  userId: string,
  chatId: string
): Promise<TextChatMeta | null> {
  const chat = await prisma.appChat.findFirst({
    where: { id: chatId, userId },
    select: textChatMetaSelect,
  });

  if (!chat) {
    return null;
  }

  const assetCount = chat._count.assets;
  const messageCount = chat._count.messages;
  if (
    !isTextChatSession({
      title: chat.title,
      assetCount,
      messageCount,
    })
  ) {
    return null;
  }

  return {
    id: chat.id,
    title: chat.title,
    assetCount,
    messageCount,
  };
}

/**
 * Rename a text chat for the owning user.
 * Returns the normalized title on success, or null when validation fails.
 */
export async function updateTextChatTitle(
  userId: string,
  chatId: string,
  rawTitle: string
): Promise<string | null> {
  const normalized = normalizeDerivedTitle(rawTitle);
  if (!normalized) {
    return null;
  }

  const chat = await prisma.appChat.findFirst({
    where: { id: chatId, userId },
    select: textChatMetaSelect,
  });

  if (!chat) {
    return null;
  }

  const assetCount = chat._count.assets;
  const messageCount = chat._count.messages;
  if (
    !isTextChatSession({
      title: chat.title,
      assetCount,
      messageCount,
    })
  ) {
    return null;
  }

  const result = await prisma.appChat.updateMany({
    where: { id: chatId, userId },
    data: { title: normalized },
  });

  return result.count > 0 ? normalized : null;
}

/**
 * Delete a text chat (and its messages via cascade) for the owning user.
 * Returns false if the chat does not exist, is not owned, or is not a text chat.
 */
export async function deleteTextChat(
  userId: string,
  chatId: string
): Promise<boolean> {
  const meta = await getTextChatMeta(userId, chatId);
  if (!meta) {
    return false;
  }

  const result = await prisma.appChat.deleteMany({
    where: { id: chatId, userId },
  });

  return result.count > 0;
}
