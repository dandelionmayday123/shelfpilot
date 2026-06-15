import { NextResponse } from "next/server";
import { jobApiErrorResponse } from "@/lib/queue/job-api-errors";
import { mapJobDTO, mapJobListItem } from "@/lib/queue/job-mapper";
import {
  coerceGenerationConstraints,
  type JobState,
  type KeywordImportStats,
  type KeywordSourceStage,
  type RawKeywordPromptRow,
} from "@/lib/queue/job-types";
import {
  JOB_KEYWORDS_MAX,
  JOB_PRODUCT_INFO_MAX,
  JOB_TITLE_MAX,
} from "@/lib/queue/job-limits";
import {
  createJob,
  getJobByIdForUser,
  listJobsByUser,
} from "@/lib/queue/job-repository";
import { requireSessionUserId } from "@/lib/queue/job-service";
import { productExistsForUser } from "@/lib/catalog/product-repository";
import { isValidState } from "@/lib/queue/job-states";
import {
  normalizeCompetitorRefs,
  parseBrandConfig,
  parseBulletCharacterCount,
  parseBulletCount,
  parseOutputLanguage,
  parseTitleCharacterCount,
} from "@/lib/queue/workflow-context";
import { parseMarketplace } from "@/lib/queue/marketplaces";

export async function GET(request: Request) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const stateParam = url.searchParams.get("state");
    const stateFilter: JobState | undefined =
      stateParam && isValidState(stateParam) ? stateParam : undefined;

    const rows = await listJobsByUser(authd.userId, stateFilter);
    return NextResponse.json({
      jobs: rows.map(mapJobListItem),
    });
  } catch (error) {
    const { error: message, status } = jobApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim() : "";
  const marketplace = parseMarketplace(b.marketplace);
  const productInfo =
    typeof b.productInfo === "string" ? b.productInfo : "";
  const keywords = typeof b.keywords === "string" ? b.keywords : "";

  if (!title) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }
  if (!productInfo.trim()) {
    return NextResponse.json(
      { error: "productInfo is required" },
      { status: 400 }
    );
  }
  if (title.length > JOB_TITLE_MAX) {
    return NextResponse.json({ error: "title too long" }, { status: 400 });
  }
  if (productInfo.length > JOB_PRODUCT_INFO_MAX) {
    return NextResponse.json({ error: "productInfo too long" }, { status: 400 });
  }
  if (keywords.length > JOB_KEYWORDS_MAX) {
    return NextResponse.json({ error: "keywords too long" }, { status: 400 });
  }

  const keywordSource = parseKeywordSourcePayload(b);
  const outputLanguage = parseOutputLanguage(b.outputLanguage);
  const competitorRefs = normalizeCompetitorRefs(b.competitorRefs) ?? [];
  const titleCharacterCount = parseTitleCharacterCount(
    b.titleCharacterCount ?? b.titleWordCount
  );
  const bulletCharacterCount = parseBulletCharacterCount(
    b.bulletCharacterCount ?? b.bulletWordCount
  );
  const bulletCount = parseBulletCount(b.bulletCount);
  const generationConstraints =
    coerceGenerationConstraints(b.generationConstraints) ?? null;
  const brand = parseBrandConfig(b.brand);

  let productId: string | undefined;
  if (typeof b.productId === "string" && b.productId.trim()) {
    const candidate = b.productId.trim();
    if (await productExistsForUser(authd.userId, candidate)) {
      productId = candidate;
    }
  }

  try {
    const created = await createJob(authd.userId, {
      title,
      marketplace,
      productInfo,
      keywords,
      outputLanguage,
      competitorRefs,
      titleCharacterCount,
      bulletCharacterCount,
      bulletCount,
      ...(keywordSource ? { keywordSource } : {}),
      ...(generationConstraints ? { generationConstraints } : {}),
      ...(brand ? { brand } : {}),
      ...(productId ? { productId } : {}),
    });

    const fresh = await getJobByIdForUser(authd.userId, created.id);
    if (!fresh) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ job: mapJobDTO(fresh) }, { status: 201 });
  } catch (error) {
    const { error: message, status } = jobApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}

function parseKeywordSourcePayload(
  b: Record<string, unknown>
): KeywordSourceStage | null {
  const promptRows = parsePromptRowsPayload(b.promptRows);
  const selectedHeaders = parseSelectedHeadersPayload(b.selectedHeaders);
  const statsRaw = b.importStats;

  if (!promptRows || promptRows.length === 0) {
    return null;
  }

  let importStats: KeywordImportStats = {
    importedRowCount: promptRows.length,
    parsedKeywordCount: promptRows.length,
    skippedRowCount: 0,
  };
  if (statsRaw && typeof statsRaw === "object") {
    const s = statsRaw as Record<string, unknown>;
    importStats = {
      importedRowCount:
        typeof s.importedRowCount === "number"
          ? s.importedRowCount
          : promptRows.length,
      parsedKeywordCount:
        typeof s.parsedKeywordCount === "number"
          ? s.parsedKeywordCount
          : promptRows.length,
      skippedRowCount:
        typeof s.skippedRowCount === "number" ? s.skippedRowCount : 0,
      fileName: typeof s.fileName === "string" ? s.fileName : undefined,
    };
  }

  return {
    importStats,
    promptRows,
    selectedHeaders: selectedHeaders ?? inferHeadersFromPromptRows(promptRows),
  };
}

function inferHeadersFromPromptRows(rows: RawKeywordPromptRow[]): string[] {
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

function parsePromptRowsPayload(raw: unknown): RawKeywordPromptRow[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const out: RawKeywordPromptRow[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }
    const row: RawKeywordPromptRow = {};
    for (const [key, value] of Object.entries(entry as Record<string, unknown>)) {
      if (typeof value !== "string") {
        continue;
      }
      const trimmed = value.trim();
      if (trimmed) {
        row[key] = trimmed;
      }
    }
    if (Object.keys(row).length > 0) {
      out.push(row);
    }
  }
  return out.length > 0 ? out : undefined;
}

function parseSelectedHeadersPayload(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== "string") {
      continue;
    }
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out.length > 0 ? out : undefined;
}
