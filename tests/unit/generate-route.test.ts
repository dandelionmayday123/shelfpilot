import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  mockAuth,
  mockUserOwnsChat,
  mockRunImageWorkflow,
  mockCheckEntitlementOrThrow,
  mockRecordImageGenerateUsage,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockUserOwnsChat: vi.fn(),
  mockRunImageWorkflow: vi.fn(),
  mockCheckEntitlementOrThrow: vi.fn(),
  mockRecordImageGenerateUsage: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: () => undefined,
  })),
}));

vi.mock("@/app/(auth)/auth", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/storage/chat-assets", () => ({
  userOwnsChat: mockUserOwnsChat,
}));

vi.mock("@/lib/image-studio/workflow", () => ({
  runImageWorkflow: mockRunImageWorkflow,
}));

vi.mock("@/lib/services/entitlement", () => ({
  BillingError: class BillingError extends Error {
    constructor(
      public readonly code: string,
      message: string,
    ) {
      super(message);
      this.name = "BillingError";
    }
  },
  checkEntitlementOrThrow: mockCheckEntitlementOrThrow,
}));

vi.mock("@/lib/image-studio/billing", () => ({
  IMAGE_GENERATE_CREDIT_CNY: 1,
  recordImageGenerateUsage: mockRecordImageGenerateUsage,
}));

import { ProviderError } from "@/lib/ai/provider-errors";
import { POST } from "@/app/(chat)/api/chat/[id]/generate/route";

const createdAsset = {
  id: "gen-1",
  chatId: "chat-1",
  kind: "generated" as const,
  url: "https://blob.example/generated.jpg",
  prompt: "Amazon lifestyle image",
  createdAt: "2025-01-01T10:00:00.000Z",
};

const quotaEntitlement = {
  billingMode: "quota" as const,
  userPlanId: "plan-1",
  planId: "trial",
  planCode: "trial_1d",
  creditsEnabled: false,
  messageLimit: 20,
  requestUsed: 0,
};

describe("POST /api/chat/[id]/generate", () => {
  beforeEach(() => {
    mockAuth.mockReset();
    mockUserOwnsChat.mockReset();
    mockRunImageWorkflow.mockReset();
    mockCheckEntitlementOrThrow.mockReset();
    mockRecordImageGenerateUsage.mockReset();

    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockUserOwnsChat.mockResolvedValue(true);
    mockCheckEntitlementOrThrow.mockResolvedValue(quotaEntitlement);
    mockRunImageWorkflow.mockResolvedValue(createdAsset);
    mockRecordImageGenerateUsage.mockResolvedValue(undefined);
  });

  it("returns generated asset and records image_generate usage", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Amazon lifestyle image" }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ asset: createdAsset });
    expect(mockRunImageWorkflow).toHaveBeenCalledWith({
      chatId: "chat-1",
      userId: "user-1",
      prompt: "Amazon lifestyle image",
      sourceMode: "latest",
      modelId: "google/gemini-2.5-flash-image",
    });
    expect(mockRecordImageGenerateUsage).toHaveBeenCalledWith({
      userId: "user-1",
      chatId: "chat-1",
      assetId: "gen-1",
      entitlement: quotaEntitlement,
      modelId: "google/gemini-2.5-flash-image",
    });
  });

  it("passes sourceMode upload for template-style generation", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: "Amazon main image",
          sourceMode: "upload",
        }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(201);
    expect(mockRunImageWorkflow).toHaveBeenCalledWith({
      chatId: "chat-1",
      userId: "user-1",
      prompt: "Amazon main image",
      sourceMode: "upload",
      modelId: "google/gemini-2.5-flash-image",
    });
  });

  it("passes requested modelId when valid for image studio", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: "Amazon main image",
          modelId: "openai/gpt-5-image",
        }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(201);
    expect(mockRunImageWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({
        modelId: "openai/gpt-5-image",
      }),
    );
  });

  it("does not record usage when generation fails", async () => {
    mockRunImageWorkflow.mockRejectedValue(
      new ProviderError({
        code: "unavailable",
        provider: "gateway",
        httpStatus: 502,
        rawBody: "upstream error",
      }),
    );

    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "test" }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(502);
    expect(mockRecordImageGenerateUsage).not.toHaveBeenCalled();
  });

  it("returns forbidden when user does not own chat", async () => {
    mockUserOwnsChat.mockResolvedValue(false);

    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "test" }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(403);
    expect(mockRunImageWorkflow).not.toHaveBeenCalled();
    expect(mockRecordImageGenerateUsage).not.toHaveBeenCalled();
  });

  it("returns bad request for empty prompt", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "   " }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(400);
    expect(mockRunImageWorkflow).not.toHaveBeenCalled();
    expect(mockRecordImageGenerateUsage).not.toHaveBeenCalled();
  });

  it("blocks credit users with insufficient balance before generation", async () => {
    mockCheckEntitlementOrThrow.mockResolvedValue({
      ...quotaEntitlement,
      billingMode: "credit",
      creditBalanceCny: 0,
    });

    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "test" }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(402);
    expect(mockRunImageWorkflow).not.toHaveBeenCalled();
    expect(mockRecordImageGenerateUsage).not.toHaveBeenCalled();
  });
});
