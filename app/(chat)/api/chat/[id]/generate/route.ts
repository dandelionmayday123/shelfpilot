import { cookies } from "next/headers";
import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { GEMINI_IMAGE_MODEL } from "@/lib/ai/image-client";
import { ProviderError } from "@/lib/ai/provider-errors";
import { ChatbotError } from "@/lib/errors";
import { defaultLocale, getTranslation, locales, type Locale } from "@/lib/i18n";
import {
  IMAGE_GENERATE_CREDIT_CNY,
  recordImageGenerateUsage,
} from "@/lib/image-studio/billing";
import { runImageWorkflow } from "@/lib/image-studio/workflow";
import { resolveImageStudioModelId } from "@/lib/image-studio/model-options";
import {
  BillingError,
  checkEntitlementOrThrow,
} from "@/lib/services/entitlement";
import { userOwnsChat } from "@/lib/storage/chat-assets";

export const maxDuration = 120;

const bodySchema = z.object({
  prompt: z.string().trim().min(1),
  sourceMode: z.enum(["upload", "latest"]).default("latest"),
  modelId: z.string().trim().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("locale")?.value as Locale | undefined;
  const locale =
    localeCookie && locales.includes(localeCookie) ? localeCookie : defaultLocale;
  const t = getTranslation(locale);

  const session = await auth();
  if (!session?.user) {
    return new ChatbotError("unauthorized:api").toResponse();
  }

  const userId = session.user.id;
  const { id: chatId } = await context.params;

  const owns = await userOwnsChat(userId, chatId);
  if (!owns) {
    return new ChatbotError("forbidden:api").toResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new ChatbotError("bad_request:api").toResponse();
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return new ChatbotError("bad_request:api").toResponse();
  }

  let entitlement: Awaited<ReturnType<typeof checkEntitlementOrThrow>>;
  try {
    entitlement = await checkEntitlementOrThrow(userId);
  } catch (err) {
    if (err instanceof BillingError) {
      const statusMap: Record<string, number> = {
        PLAN_REQUIRED: 403,
        PLAN_EXPIRED: 403,
        QUOTA_EXCEEDED: 429,
        INSUFFICIENT_BALANCE: 402,
      };
      return Response.json(
        { code: err.code, error: err.message },
        { status: statusMap[err.code] ?? 403 },
      );
    }
    console.error("[chat/generate] entitlement check failed", err);
    return Response.json(
      { code: "INTERNAL_ERROR", error: t("errors.internalError") },
      { status: 500 },
    );
  }

  if (entitlement.billingMode === "credit") {
    const balance = entitlement.creditBalanceCny ?? 0;
    if (balance < IMAGE_GENERATE_CREDIT_CNY) {
      return Response.json(
        { code: "INSUFFICIENT_BALANCE", error: t("billing.insufficientBalance") },
        { status: 402 },
      );
    }
  }

  try {
    const modelId = resolveImageStudioModelId(parsed.data.modelId);

    const asset = await runImageWorkflow({
      chatId,
      userId,
      prompt: parsed.data.prompt,
      sourceMode: parsed.data.sourceMode,
      modelId,
    });

    try {
      await recordImageGenerateUsage({
        userId,
        chatId,
        assetId: asset.id,
        entitlement,
        modelId,
      });
    } catch (billingErr) {
      console.error(
        `[chat/generate] usage record failed user=${userId} chat=${chatId} asset=${asset.id} model=${GEMINI_IMAGE_MODEL}`,
        billingErr,
      );
    }

    return Response.json({ asset }, { status: 201 });
  } catch (err) {
    if (err instanceof ProviderError) {
      return Response.json(
        {
          code: err.code,
          error: err.message,
        },
        { status: err.httpStatus ?? 502 },
      );
    }
    throw err;
  }
}
