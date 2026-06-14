import "server-only";

import type { ListingJob as ListingJobRow } from "@prisma/client";
import { isValidState } from "./job-states";
import type { JobDTO, JobListItemDTO, JobState, StageData } from "./job-types";
import { coerceGenerationConstraints } from "./job-types";

function parseState(raw: string): JobState {
  return isValidState(raw) ? raw : "draft";
}

function parseStageData(raw: unknown): StageData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const stage = raw as StageData;
  const { generationConstraints: rawConstraints, ...rest } = stage;
  const generationConstraints = rawConstraints
    ? coerceGenerationConstraints(rawConstraints)
    : undefined;
  return {
    ...rest,
    ...(generationConstraints ? { generationConstraints } : {}),
  };
}

export function mapJobListItem(row: ListingJobRow): JobListItemDTO {
  const stageData = parseStageData(row.stageData);
  return {
    id: row.id,
    title: row.title,
    marketplace: row.marketplace,
    state: parseState(row.state),
    hasKeywords: Boolean(stageData.keywords),
    hasListing: Boolean(stageData.listing),
    hasSearchTerms: Boolean(stageData.searchTerms),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapJobDTO(row: ListingJobRow): JobDTO {
  return {
    id: row.id,
    title: row.title,
    marketplace: row.marketplace,
    productInfo: row.productInfo,
    keywords: row.keywords,
    state: parseState(row.state),
    stageData: parseStageData(row.stageData),
    reviewNotes: row.reviewNotes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
