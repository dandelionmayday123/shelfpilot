import "server-only";

import { prisma } from "@/lib/db";
import type { Asset, AssetKind } from "@/lib/types/image-studio";
import { generateUUID } from "@/lib/utils";

export {
  generatedAssets,
  latestGenerated,
  latestUpload,
  resolveSourceImageUrl,
} from "@/lib/image-studio/asset-utils";

function toAsset(row: {
  id: string;
  chatId: string;
  kind: string;
  url: string;
  prompt: string | null;
  modelId: string | null;
  createdAt: Date;
}): Asset {
  return {
    id: row.id,
    chatId: row.chatId,
    kind: row.kind as AssetKind,
    url: row.url,
    prompt: row.prompt ?? undefined,
    modelId: row.modelId ?? undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

async function ensureChatForUser(userId: string, chatId: string): Promise<void> {
  const existing = await prisma.appChat.findFirst({
    where: { id: chatId, userId },
  });

  if (existing) {
    return;
  }

  await prisma.appChat.create({
    data: {
      id: chatId,
      userId,
      title: "Image Studio",
      visibility: "private",
      status: "active",
    },
  });
}

export async function listAssets(chatId: string): Promise<Asset[]> {
  const rows = await prisma.appChatAsset.findMany({
    where: { chatId },
    orderBy: { createdAt: "asc" },
  });

  return rows.map(toAsset);
}

export async function createAsset(input: {
  chatId: string;
  userId: string;
  kind: AssetKind;
  url: string;
  prompt?: string;
  modelId?: string;
}): Promise<Asset> {
  await ensureChatForUser(input.userId, input.chatId);

  const row = await prisma.appChatAsset.create({
    data: {
      id: generateUUID(),
      chatId: input.chatId,
      kind: input.kind,
      url: input.url,
      prompt: input.prompt ?? null,
      modelId: input.modelId ?? null,
    },
  });

  await prisma.appChat.update({
    where: { id: input.chatId },
    data: { updatedAt: new Date() },
  });

  return toAsset(row);
}

export async function deleteAsset(input: {
  chatId: string;
  userId: string;
  assetId: string;
}): Promise<boolean> {
  const chat = await prisma.appChat.findFirst({
    where: { id: input.chatId, userId: input.userId },
  });

  if (!chat) {
    return false;
  }

  const result = await prisma.appChatAsset.deleteMany({
    where: { id: input.assetId, chatId: input.chatId },
  });

  if (result.count > 0) {
    await prisma.appChat.update({
      where: { id: input.chatId },
      data: { updatedAt: new Date() },
    });
  }

  return result.count > 0;
}

export async function userOwnsChat(
  userId: string,
  chatId: string,
): Promise<boolean> {
  const chat = await prisma.appChat.findFirst({
    where: { id: chatId, userId },
  });
  return chat !== null;
}
