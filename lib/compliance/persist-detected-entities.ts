import "server-only";

import type { EntityType as PrismaEntityType } from "@prisma/client";
import type { DetectedEntity } from "@/lib/listing-queue/search-term-types";
import { upsertEntity } from "./entity-dictionary-repository";

export type PersistDetectedEntitiesResult = {
  upserted: number;
  warnings: string[];
};

export async function persistDetectedEntities(
  input: {
    detectedBrands: DetectedEntity[];
    detectedIPTerms: DetectedEntity[];
  },
  options?: { source?: string }
): Promise<PersistDetectedEntitiesResult> {
  const warnings: string[] = [];
  let upserted = 0;

  const batches: Array<{ entities: DetectedEntity[]; entityType: PrismaEntityType }> =
    [
      { entities: input.detectedBrands, entityType: "brand" },
      { entities: input.detectedIPTerms, entityType: "ip" },
    ];

  for (const batch of batches) {
    for (const entity of batch.entities) {
      const term = entity.term.trim();
      if (!term || entity.confidence <= 0) {
        continue;
      }
      try {
        await upsertEntity({
          term,
          entityType: batch.entityType,
          confidence: entity.confidence,
          source: options?.source,
        });
        upserted++;
      } catch (error) {
        warnings.push("entity_persist_failed");
        console.warn(
          `[persistDetectedEntities] entity_persist_failed ${JSON.stringify({
            term,
            entityType: batch.entityType,
            message: error instanceof Error ? error.message : String(error),
          })}`
        );
      }
    }
  }

  return { upserted, warnings };
}
