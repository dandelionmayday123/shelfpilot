import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { mockGenerateImage, mockListAssets, mockCreateAsset } = vi.hoisted(() => ({
  mockGenerateImage: vi.fn(),
  mockListAssets: vi.fn(),
  mockCreateAsset: vi.fn(),
}));

vi.mock("@/lib/ai/image-client", () => ({
  generateImage: mockGenerateImage,
}));

vi.mock("@/lib/storage/chat-assets", () => ({
  listAssets: mockListAssets,
  createAsset: mockCreateAsset,
}));

import { runImageWorkflow } from "@/lib/image-studio/workflow";

const existingAssets = [
  {
    id: "upload-1",
    chatId: "chat-1",
    kind: "uploaded" as const,
    url: "https://blob.example/product.jpg",
    prompt: "product.jpg",
    createdAt: "2025-01-01T10:00:00.000Z",
  },
  {
    id: "gen-1",
    chatId: "chat-1",
    kind: "generated" as const,
    url: "https://blob.example/previous-gen.jpg",
    prompt: "first lifestyle",
    createdAt: "2025-01-01T10:05:00.000Z",
  },
];

const createdAsset = {
  id: "gen-2",
  chatId: "chat-1",
  kind: "generated" as const,
  url: "https://blob.example/new-gen.jpg",
  prompt: "Make it brighter",
  createdAt: "2025-01-01T10:10:00.000Z",
};

describe("runImageWorkflow", () => {
  beforeEach(() => {
    mockGenerateImage.mockReset();
    mockListAssets.mockReset();
    mockCreateAsset.mockReset();

    mockListAssets.mockResolvedValue(existingAssets);
    mockGenerateImage.mockResolvedValue("https://blob.example/new-gen.jpg");
    mockCreateAsset.mockResolvedValue(createdAsset);
  });

  it("generates an image and persists a generated asset", async () => {
    const result = await runImageWorkflow({
      chatId: "chat-1",
      userId: "user-1",
      prompt: "Make it brighter",
      sourceMode: "latest",
    });

    expect(mockListAssets).toHaveBeenCalledWith("chat-1");
    expect(mockGenerateImage).toHaveBeenCalledWith({
      prompt: "Make it brighter",
      sourceImageUrl: "https://blob.example/previous-gen.jpg",
      modelId: "google/gemini-2.5-flash-image",
    });
    expect(mockCreateAsset).toHaveBeenCalledWith({
      chatId: "chat-1",
      userId: "user-1",
      kind: "generated",
      url: "https://blob.example/new-gen.jpg",
      prompt: "Make it brighter",
      modelId: "google/gemini-2.5-flash-image",
    });
    expect(result).toEqual(createdAsset);
  });

  it("uses latest upload when sourceMode is upload", async () => {
    await runImageWorkflow({
      chatId: "chat-1",
      userId: "user-1",
      prompt: "Amazon main image",
      sourceMode: "upload",
      modelId: "openai/gpt-5.4-image-2",
    });

    expect(mockGenerateImage).toHaveBeenCalledWith({
      prompt: "Amazon main image",
      sourceImageUrl: "https://blob.example/product.jpg",
      modelId: "openai/gpt-5.4-image-2",
    });
    expect(mockCreateAsset).toHaveBeenCalledWith(
      expect.objectContaining({
        modelId: "openai/gpt-5.4-image-2",
      }),
    );
  });

  it("uses explicit sourceImageUrl when provided", async () => {
    await runImageWorkflow({
      chatId: "chat-1",
      userId: "user-1",
      prompt: "Edit product",
      sourceImageUrl: "https://blob.example/override.jpg",
    });

    expect(mockGenerateImage).toHaveBeenCalledWith({
      prompt: "Edit product",
      sourceImageUrl: "https://blob.example/override.jpg",
      modelId: "google/gemini-2.5-flash-image",
    });
  });

  it("omits sourceImageUrl when chat has no prior assets", async () => {
    mockListAssets.mockResolvedValue([]);

    await runImageWorkflow({
      chatId: "chat-1",
      userId: "user-1",
      prompt: "Generate lifestyle image",
    });

    expect(mockGenerateImage).toHaveBeenCalledWith({
      prompt: "Generate lifestyle image",
      sourceImageUrl: undefined,
      modelId: "google/gemini-2.5-flash-image",
    });
  });
});
