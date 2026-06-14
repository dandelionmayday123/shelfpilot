import "server-only";

import { getModelForSurface } from "@/lib/models/getModel";
import type { EntitlementResult } from "@/lib/services/entitlement";
import { commitUsage, createPendingUsage } from "@/lib/services/usage";

/** Flat CNY charge per generated image in credit mode (1 image = 1 unit). */
export const IMAGE_GENERATE_CREDIT_CNY = 1;

/**
 * Records one successful image generation in usage_ledger.
 * Call only after runImageWorkflow succeeds — failed generations must not call this.
 */
export async function recordImageGenerateUsage(input: {
  userId: string;
  chatId: string;
  assetId: string;
  entitlement: EntitlementResult;
  modelId?: string;
}): Promise<void> {
  if (input.entitlement.billingMode === "bypass") {
    return;
  }

  const { ledgerId } = await createPendingUsage({
    userId: input.userId,
    userPlanId: input.entitlement.userPlanId || null,
    operationType: "image_generate",
    idempotencyKey: `image_generate:${input.chatId}:${input.assetId}`,
    chatId: input.chatId,
    metadata: {
      modelId:
        input.modelId ?? getModelForSurface({ surface: "image-studio" }),
      quantity: 1,
    },
  });

  await commitUsage({
    ledgerId,
    userPlanId: input.entitlement.userPlanId || null,
    billingMode: input.entitlement.billingMode,
    messageLimit: input.entitlement.messageLimit,
    promptTokens: 0,
    completionTokens: 0,
    cost: 0,
    outputDelta: 1,
    creditChargeCny:
      input.entitlement.billingMode === "credit"
        ? IMAGE_GENERATE_CREDIT_CNY
        : undefined,
    creditTarget: input.entitlement.creditTarget,
    companyId: input.entitlement.companyId,
  });
}
