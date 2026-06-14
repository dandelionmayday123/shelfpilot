import { JOB_TITLE_MAX } from "./job-limits";
import {
  readBulletCharacterCount,
  readTitleCharacterCount,
} from "./workflow-context";
import type { CreateJobInput, JobDTO } from "./job-types";

const RETRY_SUFFIX = "重试";

/**
 * Build a retry clone title: append 「重试」, or 「2」 when the title already
 * ends with 「重试」. Truncates to {@link JOB_TITLE_MAX}.
 */
export function buildRetryTitle(title: string): string {
  const trimmed = title.trimEnd();
  const candidate = trimmed.endsWith(RETRY_SUFFIX)
    ? `${trimmed}2`
    : `${trimmed}${RETRY_SUFFIX}`;

  if (candidate.length <= JOB_TITLE_MAX) {
    return candidate;
  }
  return candidate.slice(0, JOB_TITLE_MAX);
}

/**
 * Map a source job into {@link CreateJobInput} for a fresh draft clone.
 * Copies authoring fields only — no listing, search terms, or pipeline artifacts.
 */
export function buildCreateJobInputFromJob(
  source: JobDTO,
  title: string
): CreateJobInput {
  const stage = source.stageData;
  const titleCharacterCount = readTitleCharacterCount(stage);
  const bulletCharacterCount = readBulletCharacterCount(stage);

  return {
    title,
    marketplace: source.marketplace,
    productInfo: source.productInfo,
    keywords: source.keywords,
    ...(stage.outputLanguage ? { outputLanguage: stage.outputLanguage } : {}),
    ...(stage.competitorRefs?.length
      ? { competitorRefs: stage.competitorRefs }
      : {}),
    ...(titleCharacterCount !== undefined ? { titleCharacterCount } : {}),
    ...(bulletCharacterCount !== undefined ? { bulletCharacterCount } : {}),
    ...(stage.bulletCount !== undefined
      ? { bulletCount: stage.bulletCount }
      : {}),
    ...(stage.keywordSource ? { keywordSource: stage.keywordSource } : {}),
    ...(stage.generationConstraints
      ? { generationConstraints: stage.generationConstraints }
      : {}),
    ...(stage.brand ? { brand: stage.brand } : {}),
  };
}
