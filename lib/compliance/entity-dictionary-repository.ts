import "server-only";

import type { EntityDictionary, EntityType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeEntityTerm } from "./normalize-entity-term";

export type UpsertEntityInput = {
  term: string;
  entityType: EntityType;
  confidence: number;
  source?: string;
};

export async function upsertEntity(input: UpsertEntityInput): Promise<EntityDictionary> {
  const term = input.term.trim();
  const normalizedTerm = normalizeEntityTerm(term);
  const source = input.source?.trim() || "search_terms";
  const now = new Date();

  return prisma.entityDictionary.upsert({
    where: {
      normalizedTerm_entityType: {
        normalizedTerm,
        entityType: input.entityType,
      },
    },
    create: {
      term,
      normalizedTerm,
      entityType: input.entityType,
      confidence: input.confidence,
      seenCount: 1,
      firstSeenAt: now,
      lastSeenAt: now,
      source,
    },
    update: {
      seenCount: { increment: 1 },
      lastSeenAt: now,
    },
  });
}

export async function findEntityByNormalizedTerm(
  normalizedTerm: string
): Promise<EntityDictionary | null> {
  const key = normalizeEntityTerm(normalizedTerm);
  if (!key) {
    return null;
  }

  return prisma.entityDictionary.findFirst({
    where: { normalizedTerm: key },
    orderBy: { confidence: "desc" },
  });
}
