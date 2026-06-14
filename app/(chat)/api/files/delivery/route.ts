import { get } from "@vercel/blob";
import { auth } from "@/app/(auth)/auth";
import { getBlobToken } from "@/lib/storage/blob-upload";
import { ChatbotError } from "@/lib/errors";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return new ChatbotError("unauthorized:api").toResponse();
  }

  const pathname = new URL(request.url).searchParams.get("pathname");
  if (!pathname || !pathname.startsWith("studio/")) {
    return new ChatbotError("bad_request:api").toResponse();
  }

  try {
    const result = await get(pathname, {
      access: "private",
      token: getBlobToken(),
    });

    if (!result || result.statusCode !== 200) {
      return new ChatbotError("not_found:api").toResponse();
    }

    return new Response(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[files/delivery] Blob read failed:", error);
    return new ChatbotError("not_found:api").toResponse();
  }
}
