import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { assetUrlSchema } from "@/lib/image-studio/asset-url-schema";
import { ChatbotError } from "@/lib/errors";
import {
  createAsset,
  deleteAsset,
  listAssets,
  userOwnsChat,
} from "@/lib/storage/chat-assets";
import { maybeUpdateStudioTitleFromUpload } from "@/lib/storage/studio-chat";

const postBodySchema = z.object({
  kind: z.enum(["uploaded", "generated"]),
  url: assetUrlSchema,
  prompt: z.string().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return new ChatbotError("unauthorized:api").toResponse();
  }

  const { id: chatId } = await context.params;

  const owns = await userOwnsChat(session.user.id, chatId);
  if (!owns) {
    return Response.json({ assets: [] });
  }

  const assets = await listAssets(chatId);
  return Response.json({ assets });
}

export async function POST(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return new ChatbotError("unauthorized:api").toResponse();
  }

  const { id: chatId } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new ChatbotError("bad_request:api").toResponse();
  }

  const parsed = postBodySchema.safeParse(body);
  if (!parsed.success) {
    return new ChatbotError("bad_request:api").toResponse();
  }

  const asset = await createAsset({
    chatId,
    userId: session.user.id,
    kind: parsed.data.kind,
    url: parsed.data.url,
    prompt: parsed.data.prompt,
  });

  // On first upload, name a still-default Studio session after the file.
  if (parsed.data.kind === "uploaded" && parsed.data.prompt) {
    await maybeUpdateStudioTitleFromUpload(chatId, parsed.data.prompt);
  }

  return Response.json({ asset }, { status: 201 });
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return new ChatbotError("unauthorized:api").toResponse();
  }

  const { id: chatId } = await context.params;
  const assetId = new URL(request.url).searchParams.get("assetId");

  if (!assetId) {
    return new ChatbotError("bad_request:api").toResponse();
  }

  const deleted = await deleteAsset({
    chatId,
    userId: session.user.id,
    assetId,
  });

  if (!deleted) {
    return new ChatbotError("not_found:api").toResponse();
  }

  return Response.json({ deleted: true });
}
