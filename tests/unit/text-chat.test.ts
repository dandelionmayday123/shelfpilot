import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { mockFindFirst, mockFindMany, mockUpdateMany, mockDeleteMany } =
  vi.hoisted(() => ({
    mockFindFirst: vi.fn(),
    mockFindMany: vi.fn(),
    mockUpdateMany: vi.fn(),
    mockDeleteMany: vi.fn(),
  }));

vi.mock("@/lib/db", () => ({
  prisma: {
    appChat: {
      findFirst: mockFindFirst,
      findMany: mockFindMany,
      updateMany: mockUpdateMany,
      deleteMany: mockDeleteMany,
    },
  },
}));

import { DEFAULT_CHAT_TITLE } from "@/lib/chat/constants";
import {
  deleteTextChat,
  getTextChatMeta,
  listTextChats,
  updateTextChatTitle,
} from "@/lib/storage/text-chat";

const STUDIO_TITLE = "Image Studio";

describe("listTextChats", () => {
  beforeEach(() => {
    mockFindMany.mockReset();
  });

  it("queries active chats with messages ordered by updatedAt desc", async () => {
    mockFindMany.mockResolvedValue([]);

    await listTextChats("user-1");

    expect(mockFindMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        status: "active",
        messages: { some: {} },
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        _count: {
          select: { assets: true, messages: true },
        },
      },
    });
  });

  it("maps a custom title, message count, and ISO updatedAt", async () => {
    const updatedAt = new Date("2026-03-01T12:00:00.000Z");
    mockFindMany.mockResolvedValue([
      {
        id: "chat-1",
        title: "Product analysis",
        updatedAt,
        _count: { assets: 0, messages: 3 },
      },
    ]);

    await expect(listTextChats("user-1")).resolves.toEqual([
      {
        id: "chat-1",
        title: "Product analysis",
        messageCount: 3,
        updatedAt: "2026-03-01T12:00:00.000Z",
      },
    ]);
  });

  it("returns null title for the default chat title", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "chat-2",
        title: DEFAULT_CHAT_TITLE,
        updatedAt: new Date("2026-03-01T00:00:00.000Z"),
        _count: { assets: 0, messages: 1 },
      },
    ]);

    const [session] = await listTextChats("user-1");

    expect(session?.title).toBeNull();
  });

  it("excludes studio sessions that leak into the query", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "text-chat",
        title: "Daily standup",
        updatedAt: new Date("2026-03-02T00:00:00.000Z"),
        _count: { assets: 0, messages: 2 },
      },
      {
        id: "studio-chat",
        title: "My renamed studio",
        updatedAt: new Date("2026-03-03T00:00:00.000Z"),
        _count: { assets: 1, messages: 2 },
      },
    ]);

    const sessions = await listTextChats("user-1");

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.id).toBe("text-chat");
  });
});

describe("getTextChatMeta", () => {
  beforeEach(() => {
    mockFindFirst.mockReset();
  });

  it("returns meta for an owned text chat", async () => {
    mockFindFirst.mockResolvedValue({
      id: "chat-1",
      title: "Product analysis",
      _count: { assets: 0, messages: 4 },
    });

    await expect(getTextChatMeta("user-1", "chat-1")).resolves.toEqual({
      id: "chat-1",
      title: "Product analysis",
      assetCount: 0,
      messageCount: 4,
    });
  });

  it("returns null when the chat is not owned by the user", async () => {
    mockFindFirst.mockResolvedValue(null);

    await expect(getTextChatMeta("user-1", "missing")).resolves.toBeNull();
  });

  it("returns null for a studio session", async () => {
    mockFindFirst.mockResolvedValue({
      id: "studio-chat",
      title: STUDIO_TITLE,
      _count: { assets: 0, messages: 0 },
    });

    await expect(getTextChatMeta("user-1", "studio-chat")).resolves.toBeNull();
  });

  it("returns null for a chat with no messages", async () => {
    mockFindFirst.mockResolvedValue({
      id: "empty-chat",
      title: DEFAULT_CHAT_TITLE,
      _count: { assets: 0, messages: 0 },
    });

    await expect(getTextChatMeta("user-1", "empty-chat")).resolves.toBeNull();
  });
});

describe("updateTextChatTitle", () => {
  beforeEach(() => {
    mockFindFirst.mockReset();
    mockUpdateMany.mockReset();
    mockUpdateMany.mockResolvedValue({ count: 1 });
  });

  const textChatRow = {
    id: "chat-1",
    title: DEFAULT_CHAT_TITLE,
    _count: { assets: 0, messages: 2 },
  };

  it("renames an owned text chat with a normalized title", async () => {
    mockFindFirst.mockResolvedValue(textChatRow);

    await expect(
      updateTextChatTitle("user-1", "chat-1", "  Weekly   Review  ")
    ).resolves.toBe("Weekly Review");

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: "chat-1", userId: "user-1" },
      data: { title: "Weekly Review" },
    });
  });

  it("rejects an empty title without querying the database", async () => {
    await expect(updateTextChatTitle("user-1", "chat-1", "   ")).resolves.toBeNull();

    expect(mockFindFirst).not.toHaveBeenCalled();
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("returns null when the chat is not owned by the user", async () => {
    mockFindFirst.mockResolvedValue(null);

    await expect(
      updateTextChatTitle("user-1", "missing", "New Name")
    ).resolves.toBeNull();

    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("returns null for a studio session", async () => {
    mockFindFirst.mockResolvedValue({
      id: "studio-chat",
      title: STUDIO_TITLE,
      _count: { assets: 0, messages: 0 },
    });

    await expect(
      updateTextChatTitle("user-1", "studio-chat", "New Name")
    ).resolves.toBeNull();

    expect(mockUpdateMany).not.toHaveBeenCalled();
  });
});

describe("deleteTextChat", () => {
  beforeEach(() => {
    mockFindFirst.mockReset();
    mockDeleteMany.mockReset();
  });

  it("returns true when an owned text chat is deleted", async () => {
    mockFindFirst.mockResolvedValue({
      id: "chat-1",
      title: "Product analysis",
      _count: { assets: 0, messages: 3 },
    });
    mockDeleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteTextChat("user-1", "chat-1")).resolves.toBe(true);
    expect(mockDeleteMany).toHaveBeenCalledWith({
      where: { id: "chat-1", userId: "user-1" },
    });
  });

  it("returns false for a studio session without deleting", async () => {
    mockFindFirst.mockResolvedValue({
      id: "studio-chat",
      title: STUDIO_TITLE,
      _count: { assets: 0, messages: 0 },
    });

    await expect(deleteTextChat("user-1", "studio-chat")).resolves.toBe(false);
    expect(mockDeleteMany).not.toHaveBeenCalled();
  });

  it("returns false when the chat is not owned by the user", async () => {
    mockFindFirst.mockResolvedValue(null);

    await expect(deleteTextChat("user-1", "missing")).resolves.toBe(false);
    expect(mockDeleteMany).not.toHaveBeenCalled();
  });
});
