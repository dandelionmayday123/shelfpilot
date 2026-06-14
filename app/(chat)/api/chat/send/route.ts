import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { cookies } from "next/headers";
import { getCurrentUserWithAccess } from "@/lib/auth";
import { allowedModelIds } from "@/lib/ai/models";
import {
  computeInitialReveal,
  toClientReveal,
} from "@/lib/ai/output-reveal";
import {
  type GatewayMessage,
  streamChatCompletion,
} from "@/lib/ai/gateway-client";
import { getUserGroupForRouting } from "@/lib/models/get-user-group";
import { getModelForSurface } from "@/lib/models/getModel";
import {
  logModelRoutingDebug,
  resolveChatExecutionModelId,
} from "@/lib/models/resolve-model-policy";
import { getPlanConfig, isModelAllowed, normalizePlanIdForConfig } from "@/lib/plans.config";
import { defaultLocale, locales } from "@/lib/i18n";
import {
  ERROR_MESSAGE_KEYS,
  ProviderError,
} from "@/lib/ai/provider-errors";
import { getTranslation, type Locale } from "@/lib/i18n";
import {
  appendAssistantMessage,
  appendUserMessage,
} from "@/lib/storage/conversations";
import { computeModelCost, computeCreditChargeCny } from "@/lib/storage/wallet";
import { getPlanUsageSnapshot } from "@/lib/storage/plan-usage";
import {
  BillingError,
  checkEntitlementOrThrow,
} from "@/lib/services/entitlement";
import {
  commitUsage,
  createPendingUsage,
  DuplicateRequestError,
  failUsage,
} from "@/lib/services/usage";
import { generateUUID } from "@/lib/utils";
import { chatSystemPrompt } from "@/config/prompts/chat";
import {
  getChatSkillSystemPrompt,
  isChatSkillId,
} from "@/lib/chat/skills";
import {
  deriveSkillSession,
  EMPTY_SKILL_SESSION,
} from "@/lib/chat/skill-session";
import { getConversation } from "@/lib/storage/conversations";
import {
  buildGatewayUserContent,
  extractDocumentAttachments,
  extractUserText,
} from "@/lib/chat/build-gateway-user-content";

export const maxDuration = 60;

interface UIMessagePart {
  type: string;
  text?: string;
}

interface UIMessage {
  id?: string;
  role: string;
  parts?: UIMessagePart[];
}

/**
 * Convert all messages except the last user message to gateway format
 * (text-only; prior context has no document attachments to inject).
 * The last user message is handled separately via buildGatewayUserContent
 * so document extracts are included.
 */
function historyToGatewayMessages(uiMessages: UIMessage[]): GatewayMessage[] {
  const out: GatewayMessage[] = [];
  for (const msg of uiMessages) {
    const role = msg.role === "user" ? "user" : "assistant";
    const text = (msg.parts ?? [])
      .filter((p) => p.type === "text" && p.text)
      .map((p) => p.text!)
      .join("\n");
    if (text) out.push({ role, content: text });
  }
  return out;
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("locale")?.value as Locale | undefined;
  const locale =
    localeCookie && locales.includes(localeCookie) ? localeCookie : defaultLocale;
  const t = getTranslation(locale);

  // ── Auth ──────────────────────────────────────────────────────────────────
  const { user } = await getCurrentUserWithAccess();

  if (!user) {
    return Response.json(
      { code: "UNAUTHENTICATED", error: t("errors.loginRequired") },
      { status: 401 },
    );
  }

  // ── Parse body ────────────────────────────────────────────────────────────
  let body: {
    id?: string;
    message?: UIMessage;
    messages?: UIMessage[];
    selectedChatModel?: string;
    clientRequestId?: string;
    skillId?: string;
    skillExecute?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return new Response(t("errors.invalidRequest"), { status: 400 });
  }

  const conversationId = body.id ?? generateUUID();
  const rawSelected = body.selectedChatModel;
  if (
    rawSelected !== undefined &&
    rawSelected !== null &&
    rawSelected !== "" &&
    !allowedModelIds.has(rawSelected)
  ) {
    return Response.json(
      { code: "INTERNAL_ERROR", error: t("errors.unsupportedModel") },
      { status: 400 },
    );
  }

  const idempotencyKey =
    request.headers.get("x-idempotency-key") ??
    body.clientRequestId ??
    generateUUID();

  const userId = user.id;

  // ── Phase 1a: entitlement check (determines billingMode) ──────────────────
  // Must run before model access check so bypass/credit users skip plan restrictions.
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
    console.error("[chat/send] entitlement check failed", err);
    return Response.json(
      { code: "INTERNAL_ERROR", error: t("errors.internalError") },
      { status: 500 },
    );
  }

  const { billingMode } = entitlement;

  const userGroup = getUserGroupForRouting({
    isAuthenticated: true,
    billingMode,
    quotaPlanId: billingMode === "quota" ? entitlement.planId : null,
  });

  const quotaPlanId = normalizePlanIdForConfig(
    billingMode === "quota" ? user.planId : entitlement.planId,
  );

  let modelId: string;
  try {
    modelId = resolveChatExecutionModelId({
      requestedModelId: rawSelected,
      userGroup,
      billingMode,
      quotaPlanId,
    });
  } catch (err) {
    console.error("[chat/send] model routing failed", err);
    return Response.json(
      { code: "INTERNAL_ERROR", error: t("errors.internalError") },
      { status: 500 },
    );
  }

  logModelRoutingDebug({
    surface: "chat",
    userGroup,
    preferred: getModelForSurface({ surface: "chat", userGroup }),
    chosen: modelId,
  });

  if (!allowedModelIds.has(modelId)) {
    return Response.json(
      { code: "INTERNAL_ERROR", error: t("errors.unsupportedModel") },
      { status: 400 },
    );
  }

  // ── Model access check ────────────────────────────────────────────────────
  // bypass/credit users may use any known model; quota users are plan-restricted.
  if (billingMode === "quota") {
    const planId = user.planId ?? "trial";
    if (!isModelAllowed(planId, modelId)) {
      return Response.json(
        { code: "INTERNAL_ERROR", error: t("errors.unsupportedModel") },
        { status: 403 },
      );
    }
  }

  // ── Pre-flight balance check for credit mode ──────────────────────────────
  if (billingMode === "credit") {
    const balance = entitlement.creditBalanceCny ?? 0;
    if (balance < 0.01) {
      return Response.json(
        { code: "INSUFFICIENT_BALANCE", error: t("billing.insufficientBalance") },
        { status: 402 },
      );
    }
  }

  // Derive planConfig for input/output limits
  // bypass/credit → use pro config; quota → use plan config
  const planId =
    billingMode === "quota" ? (user.planId ?? "trial") : "pro";
  const planConfig = getPlanConfig(planId);

  // ── Phase 1b: hourly rate-limit (soft, file-based) ────────────────────────
  // Bypass users skip the rate-limit entirely.
  if (billingMode !== "bypass") {
    try {
      const usageSnapshot = await getPlanUsageSnapshot(userId, planConfig);
      if (usageSnapshot.requestsInRollingHour >= planConfig.hourlyRequestLimit) {
        return Response.json(
          { code: "QUOTA_EXCEEDED", error: t("errors.hourlyLimitExceeded") },
          { status: 429 },
        );
      }
    } catch {
      return Response.json(
        { code: "INTERNAL_ERROR", error: t("errors.internalError") },
        { status: 500 },
      );
    }
  }

  // ── Validate input ────────────────────────────────────────────────────────
  const uiMessages: UIMessage[] = body.messages
    ? body.messages
    : body.message
      ? [body.message]
      : [];

  if (uiMessages.length === 0) {
    return new Response(t("errors.invalidRequest"), { status: 400 });
  }

  let skillSystemPrompt: string | null = null;
  if (body.skillExecute) {
    const skillId = body.skillId?.trim();
    if (!skillId || !isChatSkillId(skillId)) {
      return Response.json(
        { code: "INVALID_REQUEST", error: t("errors.invalidRequest") },
        { status: 400 },
      );
    }

    const conversation = await getConversation(userId, conversationId);
    const pendingSkill = conversation
      ? deriveSkillSession(conversation.messages)
      : EMPTY_SKILL_SESSION;

    if (
      !pendingSkill.waitingForSkillInput ||
      pendingSkill.selectedSkillId !== skillId
    ) {
      return Response.json(
        { code: "INVALID_REQUEST", error: t("errors.invalidRequest") },
        { status: 400 },
      );
    }

    skillSystemPrompt = getChatSkillSystemPrompt(skillId);
  }

  // ── Build gateway messages ────────────────────────────────────────────────
  // History messages (everything before the last user turn) use text-only
  // conversion.  The last user message is built with document-awareness so
  // extracted file content is injected before sending to the model.
  const historyMessages = uiMessages.slice(0, -1);
  const gatewayHistory = historyToGatewayMessages(historyMessages);

  const documentAttachments = extractDocumentAttachments(uiMessages);
  const userText = extractUserText(uiMessages);
  const { content: lastUserContent, truncated: docTruncated } =
    buildGatewayUserContent({
      userText,
      documentAttachments,
      maxChars: planConfig.maxInputCharsPerRequest,
    });

  // Reject if the message is truly empty (no text, no extractable documents).
  if (!lastUserContent.trim()) {
    return new Response(t("errors.invalidRequest"), { status: 400 });
  }

  const gatewayMessages: GatewayMessage[] = [
    ...gatewayHistory,
    { role: "user", content: lastUserContent },
  ];

  const systemMessage = chatSystemPrompt({
    selectedChatModel: modelId,
    currentDate: new Date().toISOString().slice(0, 10),
  });
  const messagesWithSystem: GatewayMessage[] = [
    { role: "system", content: systemMessage },
    ...(skillSystemPrompt
      ? [{ role: "system" as const, content: skillSystemPrompt }]
      : []),
    ...gatewayMessages,
  ];

  const inputCharCount = gatewayMessages.reduce(
    (n, m) => n + m.content.length,
    0,
  );

  // The builder already trims to maxInputCharsPerRequest for the last user
  // turn, but guard against edge cases where history alone exceeds the limit.
  if (inputCharCount > planConfig.maxInputCharsPerRequest) {
    return Response.json(
      { code: "INTERNAL_ERROR", error: t("errors.inputTooLong") },
      { status: 400 },
    );
  }

  // Log when document content was truncated to aid debugging.
  if (docTruncated) {
    console.info(
      `[chat/send] document content truncated user=${userId} model=${modelId} chars=${inputCharCount}`,
    );
  }

  // ── Phase 1c: reserve usage slot (bypass skips this) ─────────────────────
  let ledgerId: string | null = null;
  if (billingMode !== "bypass") {
    try {
      const result = await createPendingUsage({
        userId,
        userPlanId: entitlement.userPlanId || null,
        operationType: "chat_request",
        idempotencyKey,
        chatId: conversationId,
        metadata: { modelId },
      });
      ledgerId = result.ledgerId;
    } catch (err) {
      if (err instanceof DuplicateRequestError) {
        return Response.json(
          {
            code: "DUPLICATE_REQUEST",
            error: "This request has already been processed.",
          },
          { status: 409 },
        );
      }
      console.error("[chat/send] createPendingUsage failed", err);
      return Response.json(
        { code: "INTERNAL_ERROR", error: t("errors.internalError") },
        { status: 500 },
      );
    }
  }

  // ── Save user message (before streaming) ─────────────────────────────────
  const lastUserMsg = [...uiMessages].reverse().find((m) => m.role === "user");
  if (lastUserMsg) {
    try {
      await appendUserMessage(userId, conversationId, {
        id: lastUserMsg.id ?? generateUUID(),
        role: "user",
        parts: (lastUserMsg.parts ?? []).map((p) => ({ ...p })),
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[chat/send] append messages failed", err);
      if (ledgerId) await failUsage(ledgerId, "message_persist_failed");
      return Response.json(
        { code: "INTERNAL_ERROR", error: t("errors.internalError") },
        { status: 500 },
      );
    }
  }

  // ── Stream ────────────────────────────────────────────────────────────────
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const assistantMsgId = generateUUID();
      writer.write({ type: "start", messageId: assistantMsgId });

      const textId = generateUUID();
      writer.write({ type: "text-start", id: textId });

      // ── Phase 2: call provider ───────────────────────────────────────────
      let upstreamStream: ReadableStream<Uint8Array>;
      try {
        upstreamStream = await streamChatCompletion(modelId, messagesWithSystem, {
          maxTokens: planConfig.maxOutputTokens,
        });
      } catch (err) {
        if (ledgerId) await failUsage(ledgerId, "provider_failed");

        if (err instanceof ProviderError) {
          console.error(
            `[chat/send] provider_error code=${err.code} provider=${err.provider} http=${err.httpStatus} user=${userId} model=${modelId}`,
          );
          writer.write({
            type: "text-delta",
            id: textId,
            delta: t(ERROR_MESSAGE_KEYS[err.code]),
          });
        } else {
          console.error("[chat/send] unexpected_error", err);
          writer.write({
            type: "text-delta",
            id: textId,
            delta: t("errors.unknownUpstream"),
          });
        }
        writer.write({ type: "text-end", id: textId });
        return;
      }

      // Collect streamed content
      const decoder = new TextDecoderStream();
      upstreamStream.pipeTo(decoder.writable as WritableStream<Uint8Array>);
      const reader = decoder.readable.getReader();

      let buffer = "";
      let fullText = "";
      const usageHolder: {
        current: { promptTokens?: number; completionTokens?: number } | null;
      } = { current: null };

      const ingestSsePayload = (payload: string) => {
        if (payload === "[DONE]") return;
        try {
          const chunk = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
            usage?: {
              prompt_tokens?: number;
              completion_tokens?: number;
              total_tokens?: number;
            };
          };
          const delta = chunk.choices?.[0]?.delta?.content;
          if (delta) fullText += delta;

          const usageChunk = chunk.usage;
          if (usageChunk) {
            usageHolder.current = {
              promptTokens: usageChunk.prompt_tokens,
              completionTokens: usageChunk.completion_tokens,
            };
            writer.write({
              type: "data-usage" as `data-${string}`,
              data: {
                promptTokens: usageChunk.prompt_tokens,
                completionTokens: usageChunk.completion_tokens,
                totalTokens: usageChunk.total_tokens,
              },
            });
          }
        } catch {
          // skip malformed chunks
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;
          ingestSsePayload(trimmed.slice(6));
        }
      }
      for (const rawLine of buffer.split("\n")) {
        const trimmed = rawLine.trim();
        if (!trimmed || !trimmed.startsWith("data: ")) continue;
        ingestSsePayload(trimmed.slice(6));
      }

      const chunkChars = planConfig.maxOutputCharsPerChunk;
      const { visibleText, stored } = computeInitialReveal(
        fullText,
        chunkChars,
        modelId,
      );

      if (visibleText.length > 0) {
        writer.write({ type: "text-delta", id: textId, delta: visibleText });
      }
      writer.write({ type: "text-end", id: textId });

      const clientReveal = toClientReveal(stored);
      if (clientReveal && fullText.length > 0) {
        writer.write({
          type: "message-metadata",
          messageMetadata: { outputReveal: clientReveal },
        });
      }

      // ── Phase 3a: persist assistant message ─────────────────────────────
      if (fullText) {
        try {
          await appendAssistantMessage(userId, conversationId, {
            id: assistantMsgId,
            role: "assistant",
            parts: [{ type: "text", text: visibleText }],
            createdAt: new Date().toISOString(),
            metadata: { outputReveal: stored },
          });
        } catch (err) {
          if (ledgerId) await failUsage(ledgerId, "message_persist_failed");
          console.error("[chat/send] append assistant message failed", err);
          return;
        }
      }

      // ── Phase 3b: commit usage ──────────────────────────────────────────
      const promptTokens = usageHolder.current?.promptTokens ?? 0;
      const completionTokens =
        usageHolder.current?.completionTokens ?? Math.ceil(fullText.length / 4);

      // bypass: no ledger entry was created — skip entirely
      if (billingMode === "bypass") {
        console.log(
          `[chat/send] bypass model=${modelId} user=${userId} chars=${fullText.length}`,
        );
        return;
      }

      const cost =
        billingMode === "credit"
          ? 0 // cost stored separately as creditChargeCny
          : entitlement.creditsEnabled
            ? await computeModelCost(modelId, promptTokens, completionTokens)
            : 0;

      const creditChargeCny =
        billingMode === "credit"
          ? await computeCreditChargeCny(modelId, promptTokens, completionTokens)
          : undefined;

      const commitResult = await commitUsage({
        ledgerId: ledgerId!,
        userPlanId: entitlement.userPlanId || null,
        billingMode,
        messageLimit: entitlement.messageLimit,
        promptTokens,
        completionTokens,
        cost,
        outputDelta: fullText.length,
        creditChargeCny,
        creditTarget: entitlement.creditTarget,
        companyId: entitlement.companyId,
      }).catch((err) => {
        console.error("[chat/send] commitUsage failed", err);
        return { committed: false, quotaExceededAtCommit: false };
      });

      if (commitResult.quotaExceededAtCommit) {
        console.warn(
          `[chat/send] quota exceeded at commit (concurrent race) user=${userId} ledger=${ledgerId}`,
        );
      }

      writer.write({
        type: "data-cost" as `data-${string}`,
        data: {
          cost: creditChargeCny ?? cost,
          balance: undefined,
          promptTokens,
          completionTokens,
        },
      });

      console.log(
        `[chat/send] model=${modelId} user=${userId} mode=${billingMode} chars=${fullText.length} visible=${visibleText.length} hasMore=${stored.hasMore} committed=${commitResult.committed}`,
      );
    },
    generateId: generateUUID,
  });

  return createUIMessageStreamResponse({ stream });
}
