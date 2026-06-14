import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { mockUploadBufferToBlob, mockResolveBlobImageForModel } = vi.hoisted(
  () => ({
    mockUploadBufferToBlob: vi.fn(),
    mockResolveBlobImageForModel: vi.fn(),
  }),
);

vi.mock("@/lib/storage/blob-upload", () => ({
  uploadBufferToBlob: mockUploadBufferToBlob,
  resolveBlobImageForModel: mockResolveBlobImageForModel,
}));

vi.mock("@/lib/ai/gateway-config", () => ({
  gatewayApiKey: () => "test-gateway-secret",
  chatCompletionsUrl: () => "https://gateway.test/v1/chat/completions",
}));

import { IMAGE_STUDIO_MODEL_CONFIG } from "@/config/models/image-studio";

import {
  GEMINI_IMAGE_MODEL,
  generateImage,
  IMAGE_GENERATION_MAX_TOKENS,
  parseImageDataUrl,
} from "@/lib/ai/image-client";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function gatewayImageResponse(dataUrl: string) {
  return {
    choices: [
      {
        message: {
          images: [{ image_url: { url: dataUrl } }],
        },
      },
    ],
  };
}

describe("image-client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUploadBufferToBlob.mockReset();
    mockResolveBlobImageForModel.mockReset();
    mockUploadBufferToBlob.mockResolvedValue({
      deliveryUrl: "/api/files/delivery?pathname=studio%2Fgenerated%2Ftest.png",
      pathname: "studio/generated/test.png",
      blobUrl: "https://store.private.blob.vercel-storage.com/studio/generated/test.png",
      contentType: "image/png",
    });
    mockResolveBlobImageForModel.mockImplementation(async (url: string) => url);
  });

  it("parseImageDataUrl decodes base64 png", () => {
    const { bytes, contentType } = parseImageDataUrl(PNG_1X1);
    expect(contentType).toBe("image/png");
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("generateImage calls gateway with Gemini model and uploads to Blob", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(gatewayImageResponse(PNG_1X1)), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const url = await generateImage({
      prompt: "Amazon lifestyle image of a dog leash in a park",
    });

    expect(url).toBe(
      "/api/files/delivery?pathname=studio%2Fgenerated%2Ftest.png",
    );
    expect(fetchMock).toHaveBeenCalledOnce();

    const [requestUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(requestUrl).toBe("https://gateway.test/v1/chat/completions");

    const body = JSON.parse(init.body as string) as {
      model: string;
      modalities: string[];
      max_tokens: number;
      messages: Array<{ role: string; content: unknown }>;
    };
    expect(body.model).toBe(IMAGE_STUDIO_MODEL_CONFIG.preferred);
    expect(body.model).toBe(GEMINI_IMAGE_MODEL);
    expect(body.modalities).toEqual(["image", "text"]);
    expect(body.max_tokens).toBe(IMAGE_GENERATION_MAX_TOKENS);
    expect(body.messages[0]?.content).toBe(
      "Amazon lifestyle image of a dog leash in a park",
    );

    expect(mockUploadBufferToBlob).toHaveBeenCalledOnce();
    const [args] = mockUploadBufferToBlob.mock.calls[0] as [
      { pathname: string; contentType: string; data: Uint8Array },
    ];
    expect(args.pathname).toMatch(/^studio\/generated\/.+\.png$/);
    expect(args.contentType).toBe("image/png");
    expect(args.data).toBeInstanceOf(Uint8Array);
  });

  it("generateImage resolves blob-backed source images for the model", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(gatewayImageResponse(PNG_1X1)), {
        status: 200,
      }),
    );

    mockResolveBlobImageForModel.mockResolvedValue(PNG_1X1);

    await generateImage({
      prompt: "Make it brighter",
      sourceImageUrl: "/api/files/delivery?pathname=studio%2Fuploads%2Fproduct.jpg",
    });

    expect(mockResolveBlobImageForModel).toHaveBeenCalledWith(
      "/api/files/delivery?pathname=studio%2Fuploads%2Fproduct.jpg",
    );

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(init.body as string) as {
      messages: Array<{
        content: Array<{ type: string; text?: string; image_url?: { url: string } }>;
      }>;
    };

    expect(body.messages[0]?.content).toEqual([
      { type: "text", text: "Make it brighter" },
      {
        type: "image_url",
        image_url: { url: PNG_1X1 },
      },
    ]);
  });

  it("generateImage throws ProviderError when gateway returns no image", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), {
        status: 200,
      }),
    );

    await expect(
      generateImage({ prompt: "generate an image" }),
    ).rejects.toMatchObject({
      name: "ProviderError",
      provider: "gateway",
    });
  });
});
