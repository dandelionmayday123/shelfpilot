import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  mockCreate,
  mockFindFirst,
  mockFindMany,
  mockUpdateMany,
  mockDeleteMany,
} = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockFindFirst: vi.fn(),
  mockFindMany: vi.fn(),
  mockUpdateMany: vi.fn(),
  mockDeleteMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    appChat: {
      create: mockCreate,
      findFirst: mockFindFirst,
      findMany: mockFindMany,
      updateMany: mockUpdateMany,
      deleteMany: mockDeleteMany,
    },
  },
}));

vi.mock("@/lib/utils", () => ({
  generateUUID: () => "studio-chat-uuid",
}));

import {
  createStudioChat,
  deleteStudioSession,
  deriveStudioDisplayTitle,
  getLatestStudioChat,
  getStudioSessionMeta,
  listStudioSessions,
  maybeUpdateStudioTitleFromUpload,
  pickLatestGeneratedUrl,
  updateStudioSessionTitle,
} from "@/lib/storage/studio-chat";

const STUDIO_TITLE = "Image Studio";

type TitleAsset = {
  kind: string;
  url: string;
  prompt: string | null;
  modelId?: string | null;
};

const uploaded = (prompt: string | null, url = "u.png"): TitleAsset => ({
  kind: "uploaded",
  url,
  prompt,
});

const generated = (
  prompt: string | null,
  url = "g.png",
  modelId: string | null = null,
): TitleAsset => ({
  kind: "generated",
  url,
  prompt,
  modelId,
});

describe("createStudioChat", () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockCreate.mockResolvedValue({ id: "studio-chat-uuid" });
  });

  it("creates an AppChat with Image Studio title", async () => {
    const id = await createStudioChat("user-1");

    expect(id).toBe("studio-chat-uuid");
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        id: "studio-chat-uuid",
        userId: "user-1",
        title: "Image Studio",
        visibility: "private",
        status: "active",
      },
    });
  });
});

describe("getLatestStudioChat", () => {
  beforeEach(() => {
    mockFindFirst.mockReset();
  });

  it("returns the most recently updated Image Studio chat", async () => {
    mockFindFirst.mockResolvedValue({ id: "studio-latest" });

    await expect(getLatestStudioChat("user-1")).resolves.toEqual({
      id: "studio-latest",
    });

    expect(mockFindFirst).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        title: "Image Studio",
        status: "active",
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });
  });

  it("returns null when user has no studio chat", async () => {
    mockFindFirst.mockResolvedValue(null);

    await expect(getLatestStudioChat("user-1")).resolves.toBeNull();
  });
});

describe("deriveStudioDisplayTitle", () => {
  it("prefers a non-default DB title (trimmed)", () => {
    expect(
      deriveStudioDisplayTitle("  My Product  ", [uploaded("ignored.png")])
    ).toBe("My Product");
  });

  it("falls back to the first uploaded file name with extension stripped", () => {
    expect(
      deriveStudioDisplayTitle(STUDIO_TITLE, [uploaded("red-shoes.jpeg")])
    ).toBe("red-shoes");
  });

  it("uses the uploaded prompt over a later generated prompt", () => {
    expect(
      deriveStudioDisplayTitle(STUDIO_TITLE, [
        uploaded("hero.png"),
        generated("a lifestyle render"),
      ])
    ).toBe("hero");
  });

  it("falls back to the first generated prompt when no usable upload", () => {
    expect(
      deriveStudioDisplayTitle(STUDIO_TITLE, [generated("studio scene")])
    ).toBe("studio scene");
  });

  it("skips whitespace-only upload prompt and uses generated", () => {
    expect(
      deriveStudioDisplayTitle(STUDIO_TITLE, [
        uploaded("   "),
        generated("fallback prompt"),
      ])
    ).toBe("fallback prompt");
  });

  it("collapses internal whitespace in derived titles", () => {
    expect(
      deriveStudioDisplayTitle(STUDIO_TITLE, [uploaded("a   b\n c.png")])
    ).toBe("a b c");
  });

  it("truncates long derived titles to 120 chars", () => {
    const longName = `${"x".repeat(130)}.png`;
    const result = deriveStudioDisplayTitle(STUDIO_TITLE, [uploaded(longName)]);
    expect(result).toHaveLength(120);
  });

  it("returns null for default title with no usable assets", () => {
    expect(deriveStudioDisplayTitle(STUDIO_TITLE, [])).toBeNull();
  });

  it("returns null when an upload prompt is only an extension", () => {
    expect(
      deriveStudioDisplayTitle(STUDIO_TITLE, [uploaded(".png")])
    ).toBeNull();
  });

  it("treats an empty title like the default", () => {
    expect(deriveStudioDisplayTitle("", [uploaded("name.png")])).toBe("name");
  });
});

describe("pickLatestGeneratedUrl", () => {
  it("returns the last generated asset by createdAt order", () => {
    const assets = [
      uploaded("box.png", "upload-1"),
      generated("render a", "gen-1"),
      generated("render b", "gen-2"),
    ];

    expect(pickLatestGeneratedUrl(assets)).toBe("gen-2");
  });

  it("returns null when only uploads exist", () => {
    const assets = [uploaded("first.png", "u1"), uploaded("second.png", "u2")];

    expect(pickLatestGeneratedUrl(assets)).toBeNull();
  });

  it("returns null for an empty asset list", () => {
    expect(pickLatestGeneratedUrl([])).toBeNull();
  });

  it("ignores uploads even when they are newer than generated assets", () => {
    const assets = [generated("older", "gen-1"), uploaded("newer.png", "u1")];

    expect(pickLatestGeneratedUrl(assets)).toBe("gen-1");
  });
});

describe("listStudioSessions", () => {
  beforeEach(() => {
    mockFindMany.mockReset();
  });

  it("queries studio chats with the expected shape", async () => {
    mockFindMany.mockResolvedValue([]);

    await listStudioSessions("user-1");

    expect(mockFindMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        status: "active",
        OR: [
          { title: STUDIO_TITLE },
          { assets: { some: {} } },
          { messages: { none: {} } },
        ],
      },
      orderBy: { updatedAt: "desc" },
      include: {
        assets: {
          orderBy: { createdAt: "asc" },
          select: { kind: true, url: true, prompt: true, modelId: true },
        },
      },
    });
  });

  it("maps title, counts, thumbnail, and ISO updatedAt", async () => {
    const updatedAt = new Date("2026-01-02T03:04:05.000Z");
    mockFindMany.mockResolvedValue([
      {
        id: "chat-1",
        title: STUDIO_TITLE,
        updatedAt,
        assets: [
          uploaded("box.png", "upload-1"),
          generated("render a", "gen-1", "google/gemini-2.5-flash-image"),
          generated("render b", "gen-2", "openai/gpt-5.4-image-2"),
        ],
      },
    ]);

    const sessions = await listStudioSessions("user-1");

    expect(sessions).toEqual([
      {
        id: "chat-1",
        title: "box",
        thumbnailUrl: "gen-2",
        uploadedCount: 1,
        generatedCount: 2,
        latestModelLabel: "GPT-5.4 Image 2",
        updatedAt: "2026-01-02T03:04:05.000Z",
      },
    ]);
  });

  it("falls back to the default model label for legacy generated assets", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-legacy",
        title: STUDIO_TITLE,
        updatedAt: new Date("2026-01-02T03:04:05.000Z"),
        assets: [generated("old render", "gen-1")],
      },
    ]);

    const [session] = await listStudioSessions("user-1");

    expect(session.latestModelLabel).toBe("Gemini 2.5 Flash Image");
  });

  it("returns null latestModelLabel when nothing was generated", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-upload-only",
        title: STUDIO_TITLE,
        updatedAt: new Date("2026-01-02T03:04:05.000Z"),
        assets: [uploaded("box.png", "upload-1")],
      },
    ]);

    const [session] = await listStudioSessions("user-1");

    expect(session.latestModelLabel).toBeNull();
  });

  it("uses the last uploaded asset as thumbnail when none are generated", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-2",
        title: STUDIO_TITLE,
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        assets: [uploaded("first.png", "u1"), uploaded("second.png", "u2")],
      },
    ]);

    const [session] = await listStudioSessions("user-1");

    expect(session.thumbnailUrl).toBe("u2");
    expect(session.title).toBe("first");
  });

  it("returns null title and thumbnail for an empty session", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-3",
        title: STUDIO_TITLE,
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        assets: [],
      },
    ]);

    const [session] = await listStudioSessions("user-1");

    expect(session.title).toBeNull();
    expect(session.thumbnailUrl).toBeNull();
    expect(session.uploadedCount).toBe(0);
    expect(session.generatedCount).toBe(0);
  });

  it("includes a default studio session with no assets", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-default",
        title: STUDIO_TITLE,
        updatedAt: new Date("2026-02-01T00:00:00.000Z"),
        assets: [],
      },
    ]);

    const sessions = await listStudioSessions("user-1");

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.id).toBe("chat-default");
    expect(sessions[0]?.title).toBeNull();
  });

  it("includes a studio session that has assets", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-with-assets",
        title: STUDIO_TITLE,
        updatedAt: new Date("2026-02-02T00:00:00.000Z"),
        assets: [uploaded("product.png", "u1")],
      },
    ]);

    const sessions = await listStudioSessions("user-1");

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.id).toBe("chat-with-assets");
    expect(sessions[0]?.title).toBe("product");
    expect(sessions[0]?.uploadedCount).toBe(1);
  });

  it("includes a renamed studio session with no assets", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-renamed",
        title: "My Campaign",
        updatedAt: new Date("2026-02-03T00:00:00.000Z"),
        assets: [],
      },
    ]);

    const sessions = await listStudioSessions("user-1");

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.id).toBe("chat-renamed");
    expect(sessions[0]?.title).toBe("My Campaign");
    expect(sessions[0]?.uploadedCount).toBe(0);
    expect(sessions[0]?.generatedCount).toBe(0);
  });
});

describe("maybeUpdateStudioTitleFromUpload", () => {
  beforeEach(() => {
    mockUpdateMany.mockReset();
    mockUpdateMany.mockResolvedValue({ count: 1 });
  });

  it("renames a still-default session using the file name", async () => {
    await maybeUpdateStudioTitleFromUpload("chat-1", "Red Shoes.png");

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: "chat-1", title: STUDIO_TITLE },
      data: { title: "Red Shoes" },
    });
  });

  it("does not write when the derived title is empty", async () => {
    await maybeUpdateStudioTitleFromUpload("chat-1", "   ");

    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("does not write when the file name is only an extension", async () => {
    await maybeUpdateStudioTitleFromUpload("chat-1", ".png");

    expect(mockUpdateMany).not.toHaveBeenCalled();
  });
});

describe("getStudioSessionMeta", () => {
  beforeEach(() => {
    mockFindFirst.mockReset();
  });

  it("returns meta for an owned studio session", async () => {
    mockFindFirst.mockResolvedValue({
      id: "chat-1",
      title: STUDIO_TITLE,
      _count: { assets: 2, messages: 0 },
    });

    await expect(getStudioSessionMeta("user-1", "chat-1")).resolves.toEqual({
      id: "chat-1",
      title: STUDIO_TITLE,
      assetCount: 2,
      messageCount: 0,
    });
  });

  it("returns null when the chat is not owned by the user", async () => {
    mockFindFirst.mockResolvedValue(null);

    await expect(getStudioSessionMeta("user-1", "missing")).resolves.toBeNull();
  });

  it("returns null for a non-studio text chat", async () => {
    mockFindFirst.mockResolvedValue({
      id: "text-chat",
      title: "Product questions",
      _count: { assets: 0, messages: 4 },
    });

    await expect(
      getStudioSessionMeta("user-1", "text-chat")
    ).resolves.toBeNull();
  });
});

describe("updateStudioSessionTitle", () => {
  beforeEach(() => {
    mockFindFirst.mockReset();
    mockUpdateMany.mockReset();
    mockUpdateMany.mockResolvedValue({ count: 1 });
  });

  const studioChatRow = {
    id: "chat-1",
    title: STUDIO_TITLE,
    _count: { assets: 0, messages: 0 },
  };

  it("renames an owned studio session with a normalized title", async () => {
    mockFindFirst.mockResolvedValue(studioChatRow);

    await expect(
      updateStudioSessionTitle("user-1", "chat-1", "  My   Campaign  ")
    ).resolves.toBe("My Campaign");

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: "chat-1", userId: "user-1" },
      data: { title: "My Campaign" },
    });
  });

  it("rejects an empty title without querying the database", async () => {
    await expect(
      updateStudioSessionTitle("user-1", "chat-1", "   ")
    ).resolves.toBeNull();

    expect(mockFindFirst).not.toHaveBeenCalled();
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("returns null when the chat is not owned by the user", async () => {
    mockFindFirst.mockResolvedValue(null);

    await expect(
      updateStudioSessionTitle("user-1", "missing", "New Name")
    ).resolves.toBeNull();

    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("returns null for a non-studio text chat", async () => {
    mockFindFirst.mockResolvedValue({
      id: "text-chat",
      title: "Daily standup",
      _count: { assets: 0, messages: 5 },
    });

    await expect(
      updateStudioSessionTitle("user-1", "text-chat", "New Name")
    ).resolves.toBeNull();

    expect(mockUpdateMany).not.toHaveBeenCalled();
  });
});

describe("deleteStudioSession", () => {
  beforeEach(() => {
    mockDeleteMany.mockReset();
  });

  it("returns true and scopes deletion to the owner when a row is removed", async () => {
    mockDeleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteStudioSession("user-1", "chat-1")).resolves.toBe(true);
    expect(mockDeleteMany).toHaveBeenCalledWith({
      where: { id: "chat-1", userId: "user-1" },
    });
  });

  it("returns false when nothing was deleted (not found or not owned)", async () => {
    mockDeleteMany.mockResolvedValue({ count: 0 });

    await expect(deleteStudioSession("user-1", "missing")).resolves.toBe(false);
  });
});
