import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { mockAuth, mockCreateAsset } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCreateAsset: vi.fn(),
}));

vi.mock("@/app/(auth)/auth", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/storage/chat-assets", () => ({
  createAsset: mockCreateAsset,
  deleteAsset: vi.fn(),
  listAssets: vi.fn(),
  userOwnsChat: vi.fn(),
}));

import { POST } from "@/app/(chat)/api/chat/[id]/assets/route";

const createdAsset = {
  id: "asset-1",
  chatId: "chat-1",
  kind: "uploaded" as const,
  url: "/api/files/delivery?pathname=studio%2Fuploads%2Fproduct.jpg",
  prompt: "product.jpg",
  createdAt: "2025-01-01T10:00:00.000Z",
};

describe("POST /api/chat/[id]/assets", () => {
  beforeEach(() => {
    mockAuth.mockReset();
    mockCreateAsset.mockReset();
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockCreateAsset.mockResolvedValue(createdAsset);
  });

  it("accepts delivery URLs returned by the upload route", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "uploaded",
          url: createdAsset.url,
          prompt: "product.jpg",
        }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ asset: createdAsset });
    expect(mockCreateAsset).toHaveBeenCalledWith({
      chatId: "chat-1",
      userId: "user-1",
      kind: "uploaded",
      url: createdAsset.url,
      prompt: "product.jpg",
    });
  });

  it("rejects invalid asset URLs", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat/chat-1/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "uploaded",
          url: "/uploads/product.jpg",
        }),
      }),
      { params: Promise.resolve({ id: "chat-1" }) },
    );

    expect(response.status).toBe(400);
    expect(mockCreateAsset).not.toHaveBeenCalled();
  });
});
