import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { mockCreatePendingUsage, mockCommitUsage } = vi.hoisted(() => ({
  mockCreatePendingUsage: vi.fn(),
  mockCommitUsage: vi.fn(),
}));

vi.mock("@/lib/services/usage", () => ({
  createPendingUsage: mockCreatePendingUsage,
  commitUsage: mockCommitUsage,
}));

import { IMAGE_STUDIO_MODEL_CONFIG } from "@/config/models/image-studio";
import {
  IMAGE_GENERATE_CREDIT_CNY,
  recordImageGenerateUsage,
} from "@/lib/image-studio/billing";
import type { EntitlementResult } from "@/lib/services/entitlement";

const quotaEntitlement: EntitlementResult = {
  billingMode: "quota",
  userPlanId: "plan-1",
  planId: "trial",
  planCode: "trial_1d",
  creditsEnabled: false,
  messageLimit: 20,
  requestUsed: 0,
};

const creditEntitlement: EntitlementResult = {
  billingMode: "credit",
  userPlanId: "",
  planId: "pro",
  planCode: "credit_500",
  creditsEnabled: true,
  messageLimit: Number.MAX_SAFE_INTEGER,
  requestUsed: 0,
  creditBalanceCny: 10,
  creditTarget: "user",
};

describe("recordImageGenerateUsage", () => {
  beforeEach(() => {
    mockCreatePendingUsage.mockReset();
    mockCommitUsage.mockReset();
    mockCreatePendingUsage.mockResolvedValue({ ledgerId: "ledger-1" });
    mockCommitUsage.mockResolvedValue({ committed: true, quotaExceededAtCommit: false });
  });

  it("skips ledger for bypass users", async () => {
    await recordImageGenerateUsage({
      userId: "user-1",
      chatId: "chat-1",
      assetId: "asset-1",
      entitlement: {
        ...quotaEntitlement,
        billingMode: "bypass",
      },
    });

    expect(mockCreatePendingUsage).not.toHaveBeenCalled();
    expect(mockCommitUsage).not.toHaveBeenCalled();
  });

  it("records one image_generate unit on success", async () => {
    await recordImageGenerateUsage({
      userId: "user-1",
      chatId: "chat-1",
      assetId: "asset-1",
      entitlement: quotaEntitlement,
    });

    expect(mockCreatePendingUsage).toHaveBeenCalledWith({
      userId: "user-1",
      userPlanId: "plan-1",
      operationType: "image_generate",
      idempotencyKey: "image_generate:chat-1:asset-1",
      chatId: "chat-1",
      metadata: {
        modelId: IMAGE_STUDIO_MODEL_CONFIG.preferred,
        quantity: 1,
      },
    });

    expect(mockCommitUsage).toHaveBeenCalledWith({
      ledgerId: "ledger-1",
      userPlanId: "plan-1",
      billingMode: "quota",
      messageLimit: 20,
      promptTokens: 0,
      completionTokens: 0,
      cost: 0,
      outputDelta: 1,
      creditChargeCny: undefined,
      creditTarget: undefined,
      companyId: undefined,
    });
  });

  it("charges flat credit CNY in credit mode", async () => {
    await recordImageGenerateUsage({
      userId: "user-1",
      chatId: "chat-1",
      assetId: "asset-2",
      entitlement: creditEntitlement,
    });

    expect(mockCommitUsage).toHaveBeenCalledWith(
      expect.objectContaining({
        billingMode: "credit",
        creditChargeCny: IMAGE_GENERATE_CREDIT_CNY,
        promptTokens: 0,
        completionTokens: 0,
        outputDelta: 1,
      }),
    );
  });
});
