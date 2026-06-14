import { auth } from "@/app/(auth)/auth";
import { ChatbotError } from "@/lib/errors";
import {
  deleteConversationById,
  getConversation,
} from "@/lib/storage/conversations";

export async function POST() {
  return new Response(null, { status: 404 });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return new ChatbotError("bad_request:api").toResponse();
  }

  const session = await auth();

  if (!session?.user) {
    return new ChatbotError("unauthorized:chat").toResponse();
  }

  const conv = await getConversation(session.user.id, id);
  if (!conv) {
    return new ChatbotError("not_found:chat").toResponse();
  }

  if (conv.userId !== session.user.id) {
    return new ChatbotError("forbidden:chat").toResponse();
  }

  const deleted = await deleteConversationById(session.user.id, id);
  return Response.json(deleted ? { id } : { id: null }, { status: 200 });
}
