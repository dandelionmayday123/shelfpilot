import { NextResponse } from "next/server";
import { getModelForSurface } from "@/lib/models/getModel";
import { checkEntitlementOrThrow } from "@/lib/services/entitlement";
import {
  commitUsage,
  createPendingUsage,
  DuplicateRequestError,
  failUsage,
} from "@/lib/services/usage";
import {
  computeCreditChargeCny,
  computeModelCost,
} from "@/lib/storage/wallet";
import { generateUUID } from "@/lib/utils";
import { generateImagePlanForJob, requireImagePlanSessionUserId } from "@/lib/image-plans/image-plan-service";

export const maxDuration = 180;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    // optional body
  }

  const idempotencyKey =
    request.headers.get("x-idempotency-key") ??
    (typeof body.clientRequestId === "string" ? body.clientRequestId : null) ??
    generateUUID();

  let entitlement: Awaited<ReturnType<typeof checkEntitlementOrThrow>>;
  try {
    entitlement = await checkEntitlementOrThrow(authd.userId);
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code: string }).code)
        : "PLAN_REQUIRED";
    return NextResponse.json({ code, error: "Entitlement check failed" }, {
      status: 402,
    });
  }

  const billingMode = entitlement.billingMode;
  const modelId = getModelForSurface({ surface: "image-plans" });

  let ledgerId: string | null = null;
  if (billingMode !== "bypass") {
    try {
      const pending = await createPendingUsage({
        userId: authd.userId,
        userPlanId: entitlement.userPlanId || null,
        operationType: "image_plan_generation",
        idempotencyKey,
        metadata: { modelId, jobId: id },
      });
      ledgerId = pending.ledgerId;
    } catch (error) {
      if (error instanceof DuplicateRequestError) {
        return NextResponse.json(
          {
            code: "DUPLICATE_REQUEST",
            error: "This request has already been processed.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }
  }

  const result = await generateImagePlanForJob(authd.userId, id);

  if (!result.ok) {
    if (ledgerId) {
      await failUsage(ledgerId, result.code.toLowerCase());
    }
    const status =
      result.code === "NOT_FOUND"
        ? 404
        : result.code === "VALIDATION_ERROR" ||
            result.code === "LISTING_SOURCE_INVALID"
          ? 400
          : result.code === "INVALID_STATE"
            ? 409
            : 500;
    return NextResponse.json(
      { code: result.code, error: result.message ?? result.code },
      { status }
    );
  }

  if (billingMode !== "bypass" && ledgerId) {
    const promptTokens = result.usage.promptTokens;
    const completionTokens = result.usage.completionTokens;
    const cost =
      billingMode === "credit"
        ? 0
        : entitlement.creditsEnabled
          ? await computeModelCost(modelId, promptTokens, completionTokens)
          : 0;
    const creditChargeCny =
      billingMode === "credit"
        ? await computeCreditChargeCny(modelId, promptTokens, completionTokens)
        : undefined;

    await commitUsage({
      ledgerId,
      userPlanId: entitlement.userPlanId || null,
      billingMode,
      messageLimit: entitlement.messageLimit,
      promptTokens,
      completionTokens,
      cost,
      outputDelta: completionTokens,
      creditChargeCny,
      creditTarget: entitlement.creditTarget,
      companyId: entitlement.companyId,
    }).catch((err) => {
      console.error("[image-plans/generate] commitUsage failed", err);
    });
  }

  return NextResponse.json({ job: result.job });
}
