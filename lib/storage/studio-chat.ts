import "server-only";

import { prisma } from "@/lib/db";
import { STUDIO_CHAT_TITLE } from "@/lib/image-studio/constants";
import { getImageStudioModelLabel } from "@/lib/image-studio/model-options";
import type { StudioSessionListItem } from "@/lib/image-studio/studio-session-types";
import {
  deriveStudioDisplayTitle,
  isStudioSession,
  normalizeDerivedTitle,
  type StudioTitleAsset,
  stripFileExtension,
} from "@/lib/image-studio/studio-title-utils";
import { generateUUID } from "@/lib/utils";

export { deriveStudioDisplayTitle } from "@/lib/image-studio/studio-title-utils";

export async function getLatestStudioChat(
  userId: string
): Promise<{ id: string } | null> {
  const chat = await prisma.appChat.findFirst({
    where: {
      userId,
      title: STUDIO_CHAT_TITLE,
      status: "active",
    },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });

  return chat;
}

export async function createStudioChat(
  userId: string,
  productId?: string
): Promise<string> {
  const id = generateUUID();

  await prisma.appChat.create({
    data: {
      id,
      userId,
      title: STUDIO_CHAT_TITLE,
      visibility: "private",
      status: "active",
      ...(productId ? { productId } : {}),
    },
  });

  return id;
}

export async function getStudioChatForUser(
  userId: string,
  chatId: string
): Promise<{ id: string; title: string; productId: string | null } | null> {
  const chat = await prisma.appChat.findFirst({
    where: { id: chatId, userId },
    select: { id: true, title: true, productId: true },
  });

  return chat;
}

/** Studio session row metadata for rename validation and workspace props. */
export type StudioSessionMeta = {
  id: string;
  title: string;
  assetCount: number;
  messageCount: number;
};

const studioSessionMetaSelect = {
  id: true,
  title: true,
  _count: {
    select: { assets: true, messages: true },
  },
} as const;

/**
 * Load studio session metadata for the owning user.
 * Returns null when the chat is missing, not owned, or not a studio session.
 */
export async function getStudioSessionMeta(
  userId: string,
  chatId: string
): Promise<StudioSessionMeta | null> {
  const chat = await prisma.appChat.findFirst({
    where: { id: chatId, userId },
    select: studioSessionMetaSelect,
  });

  if (!chat) {
    return null;
  }

  const assetCount = chat._count.assets;
  const messageCount = chat._count.messages;
  if (
    !isStudioSession({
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
 * Rename a studio session for the owning user.
 * Returns the normalized title on success, or null when validation fails.
 */
export async function updateStudioSessionTitle(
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
    select: studioSessionMetaSelect,
  });

  if (!chat) {
    return null;
  }

  const assetCount = chat._count.assets;
  const messageCount = chat._count.messages;
  if (
    !isStudioSession({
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
 * Latest generated asset URL (ascending `createdAt` order).
 * No upload fallback — used for home recent-project covers.
 */
export function pickLatestGeneratedUrl(
  assets: StudioTitleAsset[]
): string | null {
  const lastGenerated = [...assets]
    .reverse()
    .find((a) => a.kind === "generated");
  return lastGenerated?.url ?? null;
}

function pickLatestGeneratedModelId(
  assets: { kind: string; modelId?: string | null }[]
): string | null {
  const lastGenerated = [...assets]
    .reverse()
    .find((asset) => asset.kind === "generated");
  return lastGenerated?.modelId ?? null;
}

function pickThumbnailUrl(assets: StudioTitleAsset[]): string | null {
  const generated = pickLatestGeneratedUrl(assets);
  if (generated) {
    return generated;
  }
  const lastUpload = [...assets].reverse().find((a) => a.kind === "uploaded");
  return lastUpload?.url ?? null;
}

export type LatestStudioSession = {
  id: string;
  title: string | null;
  updatedAt: string;
  assets: StudioTitleAsset[];
};

/**
 * Most recently updated Image Studio session for the home recent-projects card.
 * Uses the same studio-session identification rules as `listStudioSessions`.
 */
export async function getLatestStudioSession(
  userId: string
): Promise<LatestStudioSession | null> {
  const chat = await prisma.appChat.findFirst({
    where: {
      userId,
      status: "active",
      OR: [
        { title: STUDIO_CHAT_TITLE },
        { assets: { some: {} } },
        { messages: { none: {} } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    include: {
      assets: {
        orderBy: { createdAt: "asc" },
        select: { kind: true, url: true, prompt: true },
      },
    },
  });

  if (!chat) {
    return null;
  }

  return {
    id: chat.id,
    title: deriveStudioDisplayTitle(chat.title, chat.assets),
    updatedAt: chat.updatedAt.toISOString(),
    assets: chat.assets,
  };
}

/**
 * List a user's Image Studio sessions for the studio list view.
 *
 * Studio sessions are identified by the default studio title, any asset, or
 * having no persisted messages (studio chats are created without messages;
 * text chats always get a message on first write). This keeps renamed,
 * not-yet-uploaded sessions visible in the list.
 */
export async function listStudioSessions(
  userId: string
): Promise<StudioSessionListItem[]> {
  const chats = await prisma.appChat.findMany({
    where: {
      userId,
      status: "active",
      OR: [
        { title: STUDIO_CHAT_TITLE },
        { assets: { some: {} } },
        { messages: { none: {} } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    include: {
      assets: {
        orderBy: { createdAt: "asc" },
        select: { kind: true, url: true, prompt: true, modelId: true },
      },
    },
  });

  return chats.map((chat) => {
    const assets = chat.assets;
    const generatedCount = assets.filter((a) => a.kind === "generated").length;
    return {
      id: chat.id,
      title: deriveStudioDisplayTitle(chat.title, assets),
      thumbnailUrl: pickThumbnailUrl(assets),
      uploadedCount: assets.filter((a) => a.kind === "uploaded").length,
      generatedCount,
      latestModelLabel:
        generatedCount > 0
          ? getImageStudioModelLabel(pickLatestGeneratedModelId(assets))
          : null,
      updatedAt: chat.updatedAt.toISOString(),
    };
  });
}

/**
 * On first upload, name a still-default studio session after the uploaded file.
 * No-op if the session was already renamed (title differs from the default).
 */
export async function maybeUpdateStudioTitleFromUpload(
  chatId: string,
  fileName: string
): Promise<void> {
  const derived = normalizeDerivedTitle(stripFileExtension(fileName));
  if (!derived) {
    return;
  }

  await prisma.appChat.updateMany({
    where: { id: chatId, title: STUDIO_CHAT_TITLE },
    data: { title: derived },
  });
}

/**
 * Delete a studio session (and its assets via cascade) for the owning user.
 * Returns false if the session does not exist or is not owned by the user.
 */
export async function deleteStudioSession(
  userId: string,
  chatId: string
): Promise<boolean> {
  const result = await prisma.appChat.deleteMany({
    where: { id: chatId, userId },
  });

  return result.count > 0;
}
