import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { upsertMock, findFirstMock } = vi.hoisted(() => ({
  upsertMock: vi.fn(),
  findFirstMock: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    entityDictionary: {
      upsert: upsertMock,
      findFirst: findFirstMock,
    },
  },
}));

import {
  findEntityByNormalizedTerm,
  upsertEntity,
} from "@/lib/compliance/entity-dictionary-repository";
import { normalizeEntityTerm } from "@/lib/compliance/normalize-entity-term";

describe("normalizeEntityTerm", () => {
  it("trims, lowercases, and collapses spaces", () => {
    expect(normalizeEntityTerm("  Stanley  Cup  ")).toBe("stanley cup");
  });
});

describe("upsertEntity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("inserts a new entity on first upsert", async () => {
    const created = {
      id: "ent_1",
      term: "Stanley",
      normalizedTerm: "stanley",
      entityType: "brand" as const,
      confidence: 0.95,
      seenCount: 1,
      firstSeenAt: new Date("2026-06-01T00:00:00.000Z"),
      lastSeenAt: new Date("2026-06-01T00:00:00.000Z"),
      source: "search_terms",
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      updatedAt: new Date("2026-06-01T00:00:00.000Z"),
    };
    upsertMock.mockResolvedValueOnce(created);

    const result = await upsertEntity({
      term: "Stanley",
      entityType: "brand",
      confidence: 0.95,
    });

    expect(result).toEqual(created);
    expect(upsertMock).toHaveBeenCalledTimes(1);
    const call = upsertMock.mock.calls[0]?.[0];
    expect(call.where).toEqual({
      normalizedTerm_entityType: {
        normalizedTerm: "stanley",
        entityType: "brand",
      },
    });
    expect(call.create).toMatchObject({
      term: "Stanley",
      normalizedTerm: "stanley",
      entityType: "brand",
      confidence: 0.95,
      seenCount: 1,
      source: "search_terms",
    });
    expect(call.update).toEqual({
      seenCount: { increment: 1 },
      lastSeenAt: expect.any(Date),
    });
  });

  it("increments seenCount on second upsert", async () => {
    upsertMock.mockResolvedValueOnce({
      id: "ent_1",
      term: "Stanley",
      normalizedTerm: "stanley",
      entityType: "brand",
      confidence: 0.95,
      seenCount: 2,
      firstSeenAt: new Date("2026-06-01T00:00:00.000Z"),
      lastSeenAt: new Date("2026-06-02T00:00:00.000Z"),
      source: "search_terms",
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      updatedAt: new Date("2026-06-02T00:00:00.000Z"),
    });

    const result = await upsertEntity({
      term: "Stanley",
      entityType: "brand",
      confidence: 0.95,
    });

    expect(result.seenCount).toBe(2);
    const call = upsertMock.mock.calls[0]?.[0];
    expect(call.update).toEqual({
      seenCount: { increment: 1 },
      lastSeenAt: expect.any(Date),
    });
  });
});

describe("findEntityByNormalizedTerm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("looks up by normalized term", async () => {
    const row = {
      id: "ent_1",
      term: "Pokemon",
      normalizedTerm: "pokemon",
      entityType: "ip" as const,
      confidence: 0.99,
      seenCount: 3,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
      source: "search_terms",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    findFirstMock.mockResolvedValueOnce(row);

    const result = await findEntityByNormalizedTerm("  POKEMON  ");

    expect(result).toEqual(row);
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { normalizedTerm: "pokemon" },
      orderBy: { confidence: "desc" },
    });
  });
});
