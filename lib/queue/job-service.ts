import "server-only";

import { auth } from "@/app/(auth)/auth";
import { buildListingGenerationConstraints } from "@/lib/listing-queue/generation-constraints";
import { logKeywordPlanning } from "@/lib/listing-queue/import/pipeline-log";
import { buildKeywordUniverse } from "@/lib/listing-queue/keyword-universe";
import { runSelfEval } from "@/lib/listing-queue/self-eval";
import { runBrandIpDetection } from "@/lib/listing-queue/search-term-builder";
import {
  optimizeSearchTerms,
  removeBrandIpFromUniverse,
} from "@/lib/listing-queue/search-term-optimizer";
import { runRelevanceDetection } from "@/lib/listing-queue/search-term-relevance-builder";
import {
  buildRelevanceAuditReport,
  isRelevanceAuditReportEnabled,
  persistRelevanceAuditReport,
} from "@/lib/listing-queue/search-term-relevance-audit";
import {
  DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION,
  getSearchTermsRelevancePromptPath,
} from "@/lib/prompts/prompt-version";
import type { DetectedEntity } from "@/lib/listing-queue/search-term-types";
import {
  emitInfo,
  emitWarning,
  logKeywordRowCounts,
} from "@/lib/listing-queue/semantic-debug";
import { runSemanticListing } from "@/lib/listing-queue/semantic-listing-service";
import {
  DEFAULT_KEYWORD_HEADER_LABEL,
  parseKeywordsFromText,
} from "@/src/services/keyword-signal-service";
import { mapJobDTO } from "./job-mapper";
import {
  createJob,
  getJobByIdForUser,
  persistTransition,
} from "./job-repository";
import {
  buildCreateJobInputFromJob,
  buildRetryTitle,
} from "./retry-job";
import {
  INTERNAL_STATE_ALIASES,
  isRunning,
  isValidEvent,
  nextState,
} from "./job-states";
import type {
  GenerationConstraints,
  GenerationTargets,
  JobDTO,
  JobEvent,
  JobState,
  KeywordSourceStage,
  ListingStage,
  RawKeywordPromptRow,
  SearchTermsStage,
  SemanticArtifacts,
  StageData,
} from "./job-types";
import {
  DEFAULT_GENERATION_TARGETS,
  emptyGenerationConstraints,
} from "./job-types";
import {
  loadSemanticArtifacts,
  saveSemanticArtifacts,
} from "./semantic-artifacts-utils";
import {
  readBulletCharacterCount,
  readTitleCharacterCount,
} from "./workflow-context";

export type TransitionError =
  | { code: "UNAUTHENTICATED" }
  | { code: "NOT_FOUND" }
  | { code: "INVALID_EVENT" }
  | { code: "INVALID_TRANSITION"; from: string; event: string };

export type TransitionResult =
  | { ok: true; job: JobDTO }
  | { ok: false; error: TransitionError };

export type RetryJobError =
  | { code: "NOT_FOUND" }
  | { code: "NOT_RETRYABLE"; state: JobState };

export type RetryJobResult =
  | { ok: true; job: JobDTO }
  | { ok: false; error: RetryJobError };

export async function requireSessionUserId(): Promise<
  { ok: true; userId: string; actor: string } | { ok: false }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false };
  }
  return {
    ok: true,
    userId: session.user.id,
    actor: session.user.email ?? session.user.id,
  };
}

export async function applyTransition(
  userId: string,
  _actor: string,
  jobId: string,
  rawEvent: string,
  generationTargets: GenerationTargets = DEFAULT_GENERATION_TARGETS
): Promise<TransitionResult> {
  if (!isValidEvent(rawEvent)) {
    return { ok: false, error: { code: "INVALID_EVENT" } };
  }
  const event = rawEvent as JobEvent;

  const row = await getJobByIdForUser(userId, jobId);
  if (!row) {
    return { ok: false, error: { code: "NOT_FOUND" } };
  }

  const dto = mapJobDTO(row);
  const target = nextState(dto.state, event);
  if (!target) {
    return {
      ok: false,
      error: {
        code: "INVALID_TRANSITION",
        from: dto.state,
        event,
      },
    };
  }

  const stageData: StageData = applyStageEffects(dto.stageData, event);

  await persistTransition(userId, jobId, {
    state: target,
    stageData,
  });

  if (isRunning(target)) {
    // The single user-triggered event auto-chains through legacy
    // intermediate states until landing on a review/terminal state.
    await runStep(userId, jobId, "system", generationTargets);
  }

  const fresh = await getJobByIdForUser(userId, jobId);
  if (!fresh) {
    return { ok: false, error: { code: "NOT_FOUND" } };
  }
  return { ok: true, job: mapJobDTO(fresh) };
}

/**
 * Clone a running job into a new draft for editing before generation.
 * The source job is left unchanged.
 */
export async function retryJobAsNew(
  userId: string,
  _actor: string,
  sourceJobId: string
): Promise<RetryJobResult> {
  const row = await getJobByIdForUser(userId, sourceJobId);
  if (!row) {
    return { ok: false, error: { code: "NOT_FOUND" } };
  }

  const source = mapJobDTO(row);
  if (!isRunning(source.state)) {
    return {
      ok: false,
      error: { code: "NOT_RETRYABLE", state: source.state },
    };
  }

  const created = await createJob(
    userId,
    buildCreateJobInputFromJob(source, buildRetryTitle(source.title))
  );

  const fresh = await getJobByIdForUser(userId, created.id);
  if (!fresh) {
    return { ok: false, error: { code: "NOT_FOUND" } };
  }

  return { ok: true, job: mapJobDTO(fresh) };
}

function applyStageEffects(stageData: StageData, event: JobEvent): StageData {
  if (event === "request_revision" || event === "cancel") {
    return {
      outputLanguage: stageData.outputLanguage,
      competitorRefs: stageData.competitorRefs,
      keywordSource: stageData.keywordSource,
      titleCharacterCount: stageData.titleCharacterCount,
      bulletCharacterCount: stageData.bulletCharacterCount,
      bulletCount: stageData.bulletCount,
      ...(stageData.brand ? { brand: stageData.brand } : {}),
      ...(stageData.generationConstraints
        ? { generationConstraints: stageData.generationConstraints }
        : {}),
    };
  }
  return stageData;
}

/**
 * Internal log alias for the legacy `processing_keywords` state. New code
 * refers to this stage as `processing_signals` to avoid keyword-centric
 * mental models — see `INTERNAL_STATE_ALIASES`.
 */
const PROCESSING_SIGNALS = INTERNAL_STATE_ALIASES.processing_keywords;

export async function runStep(
  userId: string,
  jobId: string,
  actor: string,
  generationTargets: GenerationTargets = DEFAULT_GENERATION_TARGETS
): Promise<TransitionResult> {
  const row = await getJobByIdForUser(userId, jobId);
  if (!row) {
    return { ok: false, error: { code: "NOT_FOUND" } };
  }
  const dto = mapJobDTO(row);

  // queued / waiting_for_review / approved are pass-through states in the
  // new UX. The user only ever clicks "Generate listing"; the service
  // chains through these legacy intermediates without an LLM call.
  if (dto.state === "queued") {
    return advance(
      userId,
      jobId,
      dto,
      "pick_up",
      dto.stageData,
      actor,
      generationTargets
    );
  }

  if (dto.state === "processing_keywords") {
    const updated = prepareSemanticInputs(dto);
    return advance(
      userId,
      jobId,
      dto,
      "keywords_done",
      updated,
      actor,
      generationTargets
    );
  }

  if (dto.state === "waiting_for_review") {
    return advance(
      userId,
      jobId,
      dto,
      "approve",
      dto.stageData,
      actor,
      generationTargets
    );
  }

  if (dto.state === "approved") {
    return advance(
      userId,
      jobId,
      dto,
      "start_generation",
      dto.stageData,
      actor,
      generationTargets
    );
  }

  if (dto.state === "generating") {
    const updated = await buildGenerationOutputs(dto, generationTargets);
    return advance(
      userId,
      jobId,
      dto,
      "generation_done",
      updated,
      actor,
      generationTargets
    );
  }

  return { ok: true, job: dto };
}

function prepareSemanticInputs(dto: JobDTO): StageData {
  const source = resolveKeywordSource(dto);
  const { promptRows, selectedHeaders } = resolvePromptCsvData(dto, source);

  logKeywordRowCounts({
    beforeFilter: source.importStats?.importedRowCount,
    afterFilter: promptRows.length,
  });

  emitInfo("pipeline", `${PROCESSING_SIGNALS}_prompt_rows`, {
    promptRows: promptRows.length,
    selectedHeaders: selectedHeaders.length,
  });

  logKeywordPlanning(
    `[${PROCESSING_SIGNALS}] prepared ${promptRows.length} CSV prompt rows (${selectedHeaders.length} columns)`
  );

  const existing = loadSemanticArtifacts(dto.stageData);
  const artifacts: SemanticArtifacts = {
    ...(existing ?? {}),
    generatedAt: new Date().toISOString(),
    promptRows,
    selectedHeaders,
    ...(source.importStats ? { importStats: source.importStats } : {}),
  };

  return saveSemanticArtifacts(dto.stageData, artifacts);
}

async function advance(
  userId: string,
  jobId: string,
  dto: JobDTO,
  event: JobEvent,
  stageData: StageData,
  actor: string,
  generationTargets: GenerationTargets = DEFAULT_GENERATION_TARGETS
): Promise<TransitionResult> {
  await writeStageAndAdvance(userId, jobId, dto, event, stageData);
  const fresh = await getJobByIdForUser(userId, jobId);
  if (!fresh) {
    return { ok: false, error: { code: "NOT_FOUND" } };
  }
  const next = mapJobDTO(fresh);
  if (isRunning(next.state)) {
    return runStep(userId, jobId, actor, generationTargets);
  }
  return { ok: true, job: next };
}

async function buildGenerationOutputs(
  dto: JobDTO,
  targets: GenerationTargets
): Promise<StageData> {
  const [listingStageData, searchTermsStage] = await Promise.all([
    targets.listing ? buildListingFromSemanticPipeline(dto) : Promise.resolve(null),
    targets.searchTerms ? buildSearchTermsStage(dto) : Promise.resolve(null),
  ]);

  if (listingStageData && searchTermsStage) {
    return { ...listingStageData, searchTerms: searchTermsStage };
  }
  if (listingStageData) {
    return listingStageData;
  }
  if (searchTermsStage) {
    return { ...dto.stageData, searchTerms: searchTermsStage };
  }
  return dto.stageData;
}

/** Brand/IP detection → relevance detection → deterministic removal → pack. */
async function buildSearchTermsStage(dto: JobDTO): Promise<SearchTermsStage> {
  const constraints =
    dto.stageData.generationConstraints ?? emptyGenerationConstraints();

  const existing = loadSemanticArtifacts(dto.stageData);
  const promptRows =
    existing?.promptRows ??
    dto.stageData.keywordSource?.promptRows ??
    [];
  const selectedHeaders =
    existing?.selectedHeaders ??
    dto.stageData.keywordSource?.selectedHeaders ??
    [];

  const universe = buildKeywordUniverse(promptRows, selectedHeaders);

  const brandIpResult = await runBrandIpDetection({
    productInfo: dto.productInfo,
    marketplace: dto.marketplace,
    promptRows,
    selectedHeaders,
    constraints,
    ...(dto.stageData.brand ? { brand: dto.stageData.brand } : {}),
    snapshotJobId: dto.id,
  });

  for (const w of brandIpResult.warnings) {
    emitWarning(w);
  }

  const { candidates } = removeBrandIpFromUniverse(
    universe,
    brandIpResult.detection
  );

  const relevanceResult = await runRelevanceDetection({
    productInfo: dto.productInfo,
    marketplace: dto.marketplace,
    candidates,
  });

  for (const w of relevanceResult.warnings) {
    emitWarning(w);
  }

  if (isRelevanceAuditReportEnabled()) {
    const relevanceAuditReport = buildRelevanceAuditReport(
      candidates,
      relevanceResult.detection.irrelevantKeywords
    );
    const generatedAt = new Date().toISOString();
    const persisted = persistRelevanceAuditReport({
      report: relevanceAuditReport,
      prefix: `job-${dto.id}-relevance-audit`,
      meta: {
        generatedAt,
        marketplace: dto.marketplace,
        productInfo: dto.productInfo,
      },
      rawResponse: relevanceResult.rawResponse,
      extraJson: {
        jobId: dto.id,
        promptVersion: DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION,
        promptPath: getSearchTermsRelevancePromptPath(
          DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION
        ),
        detectionWarnings: relevanceResult.detection.warnings ?? [],
        pipelineWarnings: relevanceResult.warnings.map((w) => ({
          source: w.source,
          code: w.code,
          detail: w.detail,
        })),
      },
    });
    console.log(
      `[relevance-audit] job=${dto.id} wrote ${persisted.mdPath} and ${persisted.jsonPath}`
    );
  }

  const optimization = optimizeSearchTerms(
    universe,
    brandIpResult.detection,
    relevanceResult.detection
  );
  const { packResult } = optimization;

  const warnings = mergeSearchTermsStageWarnings([
    brandIpResult.detection.warnings ?? [],
    relevanceResult.detection.warnings ?? [],
    brandIpResult.warnings,
    relevanceResult.warnings,
  ]);

  return {
    selectedKeywords: optimization.filteredKeywords,
    packed: packResult.packed,
    byteCount: packResult.byteCount,
    includedCount: packResult.includedCount,
    excludedCount: packResult.excludedCount,
    includedKeywords: packResult.includedKeywords,
    excludedKeywords: packResult.excludedKeywords,
    detectedBrands: keywordsToDetectedEntities(
      brandIpResult.detection.detectedBrands
    ),
    detectedIPTerms: keywordsToDetectedEntities(
      brandIpResult.detection.detectedIPTerms
    ),
    excludedTerms: [
      ...optimization.excludedByBrand.map((term) => ({
        term,
        reason: "brand" as const,
      })),
      ...optimization.excludedByIp.map((term) => ({
        term,
        reason: "ip" as const,
      })),
      ...optimization.excludedByRelevance.map((term) => ({
        term,
        reason: "irrelevant" as const,
      })),
    ],
    ...(warnings.length > 0 ? { warnings } : {}),
    generatedAt: new Date().toISOString(),
  };
}

function mergeSearchTermsStageWarnings(
  sources: Array<string[] | { code: string }[]>
): string[] {
  const merged: string[] = [];

  for (const source of sources) {
    for (const entry of source) {
      const code = typeof entry === "string" ? entry : entry.code;
      if (!merged.includes(code)) {
        merged.push(code);
      }
    }
  }

  return merged;
}

function keywordsToDetectedEntities(keywords: string[]): DetectedEntity[] {
  return keywords.map((term) => ({ term, confidence: 1 }));
}

/**
 * Drive the unified semantic listing call and persist its outputs.
 *
 * Resilience priority:
 *   1. Always ship a listing — pad if needed.
 *   2. Run self-eval (informational); trigger ONE revision pass on hard failure.
 */
async function buildListingFromSemanticPipeline(
  dto: JobDTO
): Promise<StageData> {
  const constraints =
    dto.stageData.generationConstraints ?? emptyGenerationConstraints();

  const existing = loadSemanticArtifacts(dto.stageData);
  const promptRows =
    existing?.promptRows ?? dto.stageData.keywordSource?.promptRows ?? [];
  const selectedHeaders =
    existing?.selectedHeaders ??
    dto.stageData.keywordSource?.selectedHeaders ??
    [];

  const operational = buildListingGenerationConstraints({
    titleCharacterCount: readTitleCharacterCount(dto.stageData),
    bulletCharacterCount: readBulletCharacterCount(dto.stageData),
    bulletCount: dto.stageData.bulletCount,
  });

  const baseInput = {
    productInfo: dto.productInfo,
    marketplace: dto.marketplace,
    outputLanguage: dto.stageData.outputLanguage ?? "en",
    constraints,
    promptRows,
    selectedHeaders,
    ...(dto.stageData.competitorRefs
      ? { competitorRefs: dto.stageData.competitorRefs }
      : {}),
    ...(dto.stageData.brand ? { brand: dto.stageData.brand } : {}),
    operational: {
      titleTargetCharacters: operational.titleTargetCharacters,
      bulletTargetCharacters: operational.bulletTargetCharacters,
      bulletCount: operational.bulletCount,
    },
  };

  let result = await runSemanticListing({
    ...baseInput,
    snapshotJobId: dto.id,
  });
  for (const w of result.warnings) {
    emitWarning(w);
  }

  let selfEval = runSelfEval({
    listing: result.listing,
    constraints,
    brand: dto.stageData.brand,
    expectedBulletCount: operational.bulletCount,
    titleTargetCharacters: operational.titleTargetCharacters,
    bulletTargetCharacters: operational.bulletTargetCharacters,
  });

  // One revision pass when listing-side hard failure is detected.
  if (!selfEval.passed && selfEval.revisionAdvice) {
    emitWarning({
      source: "pipeline",
      code: "revision_triggered",
      detail: { advice: selfEval.revisionAdvice },
    });
    result = await runSemanticListing({
      ...baseInput,
      revisionAdvice: selfEval.revisionAdvice,
      snapshotJobId: dto.id,
    });
    for (const w of result.warnings) {
      emitWarning(w);
    }
    selfEval = runSelfEval({
      listing: result.listing,
      constraints,
      brand: dto.stageData.brand,
      expectedBulletCount: operational.bulletCount,
      titleTargetCharacters: operational.titleTargetCharacters,
      bulletTargetCharacters: operational.bulletTargetCharacters,
    });
  }

  const artifacts: SemanticArtifacts = {
    ...(existing ?? {}),
    generatedAt: new Date().toISOString(),
    promptRows,
    selectedHeaders,
    ...(existing?.importStats ? { importStats: existing.importStats } : {}),
  };

  const listing: ListingStage = {
    title: result.listing.title,
    bullets: result.listing.bullets,
    ...(result.listing.titleZh ? { titleZh: result.listing.titleZh } : {}),
    ...(result.listing.bulletsZh?.length
      ? { bulletsZh: result.listing.bulletsZh }
      : {}),
    description: result.listing.description ?? "",
    generatedAt: new Date().toISOString(),
  };

  const withArtifacts = saveSemanticArtifacts(dto.stageData, artifacts);
  return {
    ...withArtifacts,
    listing,
    selfEval,
  };
}

function resolvePromptCsvData(
  _dto: JobDTO,
  source: KeywordSourceStage
): { promptRows: RawKeywordPromptRow[]; selectedHeaders: string[] } {
  if (source.promptRows?.length) {
    return {
      promptRows: source.promptRows,
      selectedHeaders:
        source.selectedHeaders ?? inferHeadersFromRows(source.promptRows),
    };
  }

  const header = DEFAULT_KEYWORD_HEADER_LABEL;
  const promptRows = (source.items ?? [])
    .map((item) => {
      const keyword = item.keyword?.trim();
      if (!keyword) {
        return null;
      }
      const row: RawKeywordPromptRow = { [header]: keyword };
      if (item.rawExtras) {
        for (const [key, value] of Object.entries(item.rawExtras)) {
          if (value.trim()) {
            row[key] = value.trim();
          }
        }
      }
      return row;
    })
    .filter((row): row is RawKeywordPromptRow => row !== null);

  return {
    promptRows,
    selectedHeaders: inferHeadersFromRows(promptRows),
  };
}

function inferHeadersFromRows(rows: RawKeywordPromptRow[]): string[] {
  const seen = new Set<string>();
  const headers: string[] = [];
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }
  return headers;
}

function resolveKeywordSource(dto: JobDTO): KeywordSourceStage {
  const existing = dto.stageData.keywordSource;
  if (existing?.promptRows?.length) {
    return existing;
  }
  if (existing?.items?.length) {
    const { promptRows, selectedHeaders } = resolvePromptCsvData(dto, existing);
    return {
      ...existing,
      promptRows,
      selectedHeaders,
    };
  }

  const parsed = parseKeywordsFromText(dto.keywords);
  const header = DEFAULT_KEYWORD_HEADER_LABEL;
  const promptRows: RawKeywordPromptRow[] = parsed.map((keyword) => ({
    [header]: keyword,
  }));
  return {
    importStats: {
      importedRowCount: parsed.length,
      parsedKeywordCount: parsed.length,
      skippedRowCount: 0,
    },
    promptRows,
    selectedHeaders: [header],
  };
}

async function writeStageAndAdvance(
  userId: string,
  jobId: string,
  dto: JobDTO,
  event: JobEvent,
  stageData: StageData
) {
  const target: JobState | null = nextState(dto.state, event);
  if (!target) {
    return;
  }
  await persistTransition(userId, jobId, {
    state: target,
    stageData,
  });
}
