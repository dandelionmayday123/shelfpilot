import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import {
  computeNextReveal,
  toClientReveal,
  type OutputRevealStored,
} from "@/lib/ai/output-reveal";
import { defaultLocale, getTranslation, locales, type Locale } from "@/lib/i18n";
import { getPlanConfig } from "@/lib/plans.config";
import {
  getConversation,
  updateAssistantMessageById,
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

const DEV_USER_ID = "user_dev";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("locale")?.value as Locale | undefined;
  const locale =
    localeCookie && locales.includes(localeCookie) ? localeCookie : defaultLocale;
  const t = getTranslation(locale);

  const user = await getCurrentUser();
  const userId = user?.id ?? DEV_USER_ID;

  // ── Parse body ────────────────────────────────────────────────────────────
  let body: { conversationId?: string; messageId?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: t("errors.invalidRequest") }, { status: 400 });
  }

  const { conversationId, messageId } = body;
  if (!conversationId || !messageId) {
    return Response.json({ error: t("errors.invalidRequest") }, { status: 400 });
  }

  // ── Load conversation + stored reveal state ───────────────────────────────
  const conv = await getConversation(userId, conversationId);
  if (!conv || conv.status === "deleted") {
    return Response.json({ error: t("errors.invalidRequest") }, { status: 404 });
  }

  const msg = conv.messages.find((m) => m.id === messageId);
  if (!msg || msg.role !== "assistant") {
    return Response.json({ error: t("errors.invalidRequest") }, { status: 404 });
  }

  const stored = msg.metadata?.outputReveal as OutputRevealStored | undefined;
  if (
    !stored?.hasMore ||
    typeof stored.fullContent !== "string" ||
    typeof stored.outputChunkSize !== "number"
  ) {
    return Response.json({ error: t("errors.invalidRequest") }, { status: 400 });
  }

  // ── Phase 1a: auth check ──────────────────────────────────────────────────
  const idempotencyKey = `reveal:${messageId}:${stored.revealedLength}`;

  if (!user) {
    return Response.json(
      { code: "UNAUTHENTICATED", error: t("errors.loginRequired") },
      { status: 401 },
    );
  }

  // ── Phase 1b: entitlement check ───────────────────────────────────────────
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
    console.error("[reveal-next] entitlement check failed", err);
    return Response.json({ error: t("errors.internalError") }, { status: 500 });
  }

  const { billingMode } = entitlement;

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

  // Derive planConfig for hourly rate limits
  const planId =
    billingMode === "quota" ? (user.planId ?? "trial") : "pro";
  const planConfig = getPlanConfig(planId);

  // ── Phase 1c: hourly rate-limit (bypass skips) ────────────────────────────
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
      return Response.json({ error: t("errors.internalError") }, { status: 500 });
    }
  }

  // ── Phase 1d: reserve usage slot (bypass skips) ───────────────────────────
  let ledgerId: string | null = null;
  if (billingMode !== "bypass") {
    try {
      const result = await createPendingUsage({
        userId,
        userPlanId: entitlement.userPlanId || null,
        operationType: "chat_continue",
        idempotencyKey,
        chatId: conversationId,
        messageId,
        metadata: { modelId: stored.modelId },
      });
      ledgerId = result.ledgerId;
    } catch (err) {
      if (err instanceof DuplicateRequestError) {
        return Response.json(
          { code: "DUPLICATE_REQUEST", error: "This reveal has already been processed." },
          { status: 409 },
        );
      }
      console.error("[reveal-next] createPendingUsage failed", err);
      return Response.json({ error: t("errors.internalError") }, { status: 500 });
    }
  }

  // ── Phase 2: compute next reveal chunk ────────────────────────────────────
  const next = computeNextReveal(stored);
  if (!next) {
    if (ledgerId) await failUsage(ledgerId, "no_more_content");
    return Response.json({ error: t("errors.invalidRequest") }, { status: 400 });
  }

  // ── Phase 3a: persist updated message ─────────────────────────────────────
  const updated = await updateAssistantMessageById(
    userId,
    conversationId,
    messageId,
    {
      parts: [{ type: "text", text: next.visibleText }],
      metadata: { outputReveal: next.stored },
    },
  );

  if (!updated) {
    if (ledgerId) await failUsage(ledgerId, "message_persist_failed");
    return Response.json({ error: t("errors.internalError") }, { status: 500 });
  }

  // ── Phase 3b: commit usage ─────────────────────────────────────────────────
  // bypass: no ledger entry — return immediately
  if (billingMode === "bypass") {
    return Response.json({
      visibleText: next.visibleText,
      outputReveal: toClientReveal(next.stored),
      balanceAfter: undefined,
    });
  }

  const completionTokens = Math.ceil(stored.outputChunkSize / 4);

  const cost =
    billingMode === "credit"
      ? 0
      : entitlement.creditsEnabled
        ? await computeModelCost(stored.modelId, 0, completionTokens)
        : 0;

  const creditChargeCny =
    billingMode === "credit"
      ? await computeCreditChargeCny(stored.modelId, 0, completionTokens)
      : undefined;

  const commitResult = await commitUsage({
    ledgerId: ledgerId!,
    userPlanId: entitlement.userPlanId || null,
    billingMode,
    messageLimit: entitlement.messageLimit,
    promptTokens: 0,
    completionTokens,
    cost,
    outputDelta: stored.outputChunkSize,
    creditChargeCny,
    creditTarget: entitlement.creditTarget,
    companyId: entitlement.companyId,
  }).catch((err) => {
    console.error("[reveal-next] commitUsage failed", err);
    return { committed: false, quotaExceededAtCommit: false };
  });

  if (commitResult.quotaExceededAtCommit) {
    console.warn(
      `[reveal-next] quota exceeded at commit user=${userId} ledger=${ledgerId}`,
    );
  }

  return Response.json({
    visibleText: next.visibleText,
    outputReveal: toClientReveal(next.stored),
    balanceAfter: undefined,
  });
}
