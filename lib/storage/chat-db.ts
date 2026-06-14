import "server-only";

import type { Prisma } from "@prisma/client";
import { generateTitleFromUserMessage } from "@/config/prompts/chat";
import { prisma } from "@/lib/db";
import type { Chat } from "@/lib/db/schema";
import { ChatbotError } from "@/lib/errors";
import { generateUUID } from "@/lib/utils";

export const DEFAULT_CHAT_TITLE = "New chat";

export interface MessagePart {
  type: string;
  text?: string;
}

export interface StoredMessage {
  id: string;
  role: "user" | "assistant";
  parts: MessagePart[];
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  visibility: "public" | "private";
  status?: string;
  messages: StoredMessage[];
}

export interface ListChatsOptions {
  limit?: number;
  startingAfter?: string;
  endingBefore?: string;
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function getTextFromParts(parts: MessagePart[]): string {
  return parts
    .filter((p) => p.type === "text" && p.text)
    .map((p) => p.text!)
    .join("\n")
    .trim();
}

/** Derives a sidebar title from the first user message (truncated summary). */
function deriveChatTitleFromParts(parts: MessagePart[]): string {
  const text = getTextFromParts(parts);
  if (!text) {
    return DEFAULT_CHAT_TITLE;
  }
  return generateTitleFromUserMessage(text);
}

function toConversation(
  row: Prisma.AppChatGetPayload<{ include: { messages: true } }>,
): Conversation {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    visibility: row.visibility as "public" | "private",
    status: row.status,
    messages: row.messages.map((m) => ({
      id: m.id,
      role: m.role as "user" | "assistant",
      parts: m.parts as unknown as MessagePart[],
      createdAt: m.createdAt.toISOString(),
      metadata:
        m.metadata && typeof m.metadata === "object"
          ? (m.metadata as Record<string, unknown>)
          : undefined,
    })),
  };
}

export async function getConversation(
  userId: string,
  conversationId: string,
): Promise<Conversation | null> {
  const row = await prisma.appChat.findFirst({
    where: { id: conversationId, userId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  return row ? toConversation(row) : null;
}

export async function appendUserMessage(
  userId: string,
  conversationId: string,
  message: {
    id?: string;
    role: "user";
    parts: MessagePart[];
    createdAt: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const msgId = message.id ?? generateUUID();
  const parts = toJson(message.parts);
  const metadata = message.metadata ? toJson(message.metadata) : undefined;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.appChat.findFirst({
      where: { id: conversationId, userId },
    });

    if (!existing) {
      await tx.appChat.create({
        data: {
          id: conversationId,
          userId,
          title: deriveChatTitleFromParts(message.parts),
          visibility: "private",
          status: "active",
          messages: {
            create: [
              {
                id: msgId,
                role: "user",
                parts,
                metadata,
              },
            ],
          },
        },
      });
      return;
    }

    const priorUserCount = await tx.appChatMessage.count({
      where: { chatId: conversationId, role: "user" },
    });

    await tx.appChatMessage.create({
      data: {
        id: msgId,
        chatId: conversationId,
        role: "user",
        parts,
        metadata,
      },
    });

    let nextTitle = existing.title;
    if (existing.title === DEFAULT_CHAT_TITLE) {
      if (priorUserCount === 0) {
        nextTitle = deriveChatTitleFromParts(message.parts);
      } else {
        const firstUser = await tx.appChatMessage.findFirst({
          where: { chatId: conversationId, role: "user" },
          orderBy: { createdAt: "asc" },
        });
        if (firstUser) {
          nextTitle = deriveChatTitleFromParts(
            firstUser.parts as unknown as MessagePart[],
          );
        }
      }
    }

    await tx.appChat.update({
      where: { id: conversationId },
      data: {
        updatedAt: new Date(),
        ...(nextTitle !== existing.title ? { title: nextTitle } : {}),
      },
    });
  });
}

export async function appendAssistantMessage(
  userId: string,
  conversationId: string,
  message: {
    id: string;
    role: "assistant";
    parts: MessagePart[];
    createdAt: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const parts = toJson(message.parts);
  const metadata = message.metadata ? toJson(message.metadata) : undefined;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.appChat.findFirst({
      where: { id: conversationId, userId },
    });

    if (!existing) {
      await tx.appChat.create({
        data: {
          id: conversationId,
          userId,
          title: DEFAULT_CHAT_TITLE,
          visibility: "private",
          status: "active",
          messages: {
            create: [
              {
                id: message.id,
                role: "assistant",
                parts,
                metadata,
              },
            ],
          },
        },
      });
      return;
    }

    await tx.appChatMessage.create({
      data: {
        id: message.id,
        chatId: conversationId,
        role: "assistant",
        parts,
        metadata,
      },
    });

    await tx.appChat.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
  });
}

export async function updateAssistantMessageById(
  userId: string,
  conversationId: string,
  messageId: string,
  patch: Partial<Pick<StoredMessage, "parts" | "metadata">>,
): Promise<boolean> {
  const existing = await prisma.appChatMessage.findFirst({
    where: {
      id: messageId,
      chatId: conversationId,
      role: "assistant",
      chat: { userId },
    },
  });

  if (!existing) {
    return false;
  }

  const nextParts =
    patch.parts !== undefined ? toJson(patch.parts) : toJson(existing.parts);

  const data: {
    parts: Prisma.InputJsonValue;
    metadata?: Prisma.InputJsonValue;
  } = { parts: nextParts };

  if (patch.metadata !== undefined) {
    const base =
      existing.metadata && typeof existing.metadata === "object"
        ? (existing.metadata as Record<string, unknown>)
        : {};
    data.metadata = toJson({ ...base, ...patch.metadata });
  }

  await prisma.$transaction([
    prisma.appChatMessage.update({
      where: { id: messageId },
      data,
    }),
    prisma.appChat.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    }),
  ]);

  return true;
}

export async function listChatsByUserId(
  userId: string,
  options: ListChatsOptions = {},
): Promise<{ chats: Chat[]; hasMore: boolean }> {
  const { limit = 20, startingAfter, endingBefore } = options;
  const extendedLimit = limit + 1;

  let rows: Awaited<ReturnType<typeof prisma.appChat.findMany>>;

  if (startingAfter) {
    const cursor = await prisma.appChat.findFirst({
      where: { id: startingAfter, userId },
    });
    if (!cursor) {
      throw new ChatbotError(
        "not_found:database",
        `Chat with id ${startingAfter} not found`,
      );
    }
    rows = await prisma.appChat.findMany({
      where: { userId, updatedAt: { gt: cursor.updatedAt } },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: extendedLimit,
    });
  } else if (endingBefore) {
    const cursor = await prisma.appChat.findFirst({
      where: { id: endingBefore, userId },
    });
    if (!cursor) {
      throw new ChatbotError(
        "not_found:database",
        `Chat with id ${endingBefore} not found`,
      );
    }
    rows = await prisma.appChat.findMany({
      where: { userId, updatedAt: { lt: cursor.updatedAt } },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: extendedLimit,
    });
  } else {
    rows = await prisma.appChat.findMany({
      where: { userId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: extendedLimit,
    });
  }

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  const chats: Chat[] = page.map((c) => ({
    id: c.id,
    createdAt: c.createdAt,
    title: c.title,
    userId: c.userId,
    visibility: c.visibility as Chat["visibility"],
  }));

  return { chats, hasMore };
}

/** Single chat row for /chat/[id] and vote auth (no messages). */
export async function getAppChatById(id: string): Promise<Chat | null> {
  const c = await prisma.appChat.findUnique({ where: { id } });
  if (!c) {
    return null;
  }
  return {
    id: c.id,
    createdAt: c.createdAt,
    title: c.title,
    userId: c.userId,
    visibility: c.visibility as Chat["visibility"],
  };
}

export async function getAppChatMessagesOrdered(chatId: string) {
  return prisma.appChatMessage.findMany({
    where: { chatId },
    orderBy: { createdAt: "asc" },
  });
}

export async function voteAppChatMessage({
  chatId,
  messageId,
  type,
}: {
  chatId: string;
  messageId: string;
  type: "up" | "down";
}) {
  await prisma.appChatVote.upsert({
    where: {
      chatId_messageId: { chatId, messageId },
    },
    create: {
      chatId,
      messageId,
      isUpvoted: type === "up",
    },
    update: { isUpvoted: type === "up" },
  });
}

export async function getAppChatVotesByChatId(chatId: string) {
  return prisma.appChatVote.findMany({ where: { chatId } });
}

export async function getAppChatMessageById(messageId: string) {
  return prisma.appChatMessage.findUnique({ where: { id: messageId } });
}

export async function deleteAppChatMessagesAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  const toDelete = await prisma.appChatMessage.findMany({
    where: { chatId, createdAt: { gte: timestamp } },
    select: { id: true },
  });
  const messageIds = toDelete.map((m) => m.id);
  if (messageIds.length === 0) {
    return;
  }
  await prisma.$transaction([
    prisma.appChatVote.deleteMany({
      where: { chatId, messageId: { in: messageIds } },
    }),
    prisma.appChatMessage.deleteMany({
      where: { chatId, id: { in: messageIds } },
    }),
  ]);
}

export async function updateAppChatVisibilityById({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: "private" | "public";
}) {
  await prisma.appChat.update({
    where: { id: chatId },
    data: { visibility },
  });
}

export async function deleteConversationById(
  userId: string,
  conversationId: string,
): Promise<boolean> {
  const result = await prisma.appChat.deleteMany({
    where: { id: conversationId, userId },
  });
  return result.count > 0;
}

export async function deleteAllChatsByUserId(userId: string): Promise<{
  deletedCount: number;
}> {
  const result = await prisma.appChat.deleteMany({ where: { userId } });
  return { deletedCount: result.count };
}
